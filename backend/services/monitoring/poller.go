package monitoring

import (
	"fmt"
	"log"
	"sync"
	"time"

	"eltex-monitor/config"
	"eltex-monitor/models"
	"eltex-monitor/services/siem"

	"github.com/gosnmp/gosnmp"
	"gorm.io/gorm"
)

// Standard SNMP OIDs
const (
	OIDSysName    = "1.3.6.1.2.1.1.5.0"
	OIDSysUptime  = "1.3.6.1.2.1.1.3.0"
	OIDIfTable    = "1.3.6.1.2.1.2.2"
	OIDIfDescr    = "1.3.6.1.2.1.2.2.1.2"
	OIDIfOperStatus = "1.3.6.1.2.1.2.2.1.8"
	OIDIfSpeed    = "1.3.6.1.2.1.2.2.1.5"
	OIDIfInErrors  = "1.3.6.1.2.1.2.2.1.14"
	OIDIfOutErrors = "1.3.6.1.2.1.2.2.1.20"
	OIDIfInOctets  = "1.3.6.1.2.1.2.2.1.10"
	OIDIfOutOctets = "1.3.6.1.2.1.2.2.1.16"

	// Eltex-specific OIDs (enterprise)
	OIDEltexCPU   = "1.3.6.1.4.1.35265.1.23.1.8.1.2.1"
	OIDEltexRAM   = "1.3.6.1.4.1.35265.1.23.1.8.1.4.1"
	OIDEltexTemp  = "1.3.6.1.4.1.35265.1.23.1.7.1.1.5.1"
)

// NotifyFunc is called when a new alert needs to be dispatched.
type NotifyFunc func(alert *models.Alert, sw *models.Switch)

// Poller polls all enabled switches on a schedule.
type Poller struct {
	db       *gorm.DB
	cfg      *config.Config
	siem     *siem.Forwarder
	notifiers []NotifyFunc
	ticker   *time.Ticker
	stopCh   chan struct{}
	wg       sync.WaitGroup
	// Track previous port states for change detection
	prevPortStatus map[string]string // key: "switchID:portIndex"
	prevMu         sync.Mutex
}

func NewPoller(db *gorm.DB, cfg *config.Config, siemFwd *siem.Forwarder, notifiers ...NotifyFunc) *Poller {
	return &Poller{
		db:             db,
		cfg:            cfg,
		siem:           siemFwd,
		notifiers:      notifiers,
		stopCh:         make(chan struct{}),
		prevPortStatus: make(map[string]string),
	}
}

func (p *Poller) Start() {
	interval := time.Duration(p.cfg.Monitoring.PollIntervalSeconds) * time.Second
	p.ticker = time.NewTicker(interval)
	p.wg.Add(1)
	defer p.wg.Done()

	log.Printf("Monitoring poller started (interval: %v)", interval)

	// Run immediately on start
	p.pollAll()

	for {
		select {
		case <-p.stopCh:
			p.ticker.Stop()
			return
		case <-p.ticker.C:
			p.pollAll()
		}
	}
}

func (p *Poller) Stop() {
	close(p.stopCh)
	p.wg.Wait()
}

func (p *Poller) PollSwitch(sw *models.Switch) {
	p.pollSwitch(sw)
}

func (p *Poller) pollAll() {
	var switches []models.Switch
	p.db.Where("enabled = ?", true).Find(&switches)

	var wg sync.WaitGroup
	sem := make(chan struct{}, 20) // max 20 concurrent SNMP polls

	for i := range switches {
		wg.Add(1)
		sem <- struct{}{}
		go func(sw models.Switch) {
			defer wg.Done()
			defer func() { <-sem }()
			p.pollSwitch(&sw)
		}(switches[i])
	}
	wg.Wait()
}

func (p *Poller) pollSwitch(sw *models.Switch) {
	client := &gosnmp.GoSNMP{
		Target:             sw.IP,
		Port:               uint16(sw.SNMPPort),
		Community:          sw.Community,
		Version:            gosnmp.Version2c,
		Timeout:            time.Duration(p.cfg.Monitoring.SNMPTimeoutSeconds) * time.Second,
		Retries:            p.cfg.Monitoring.SNMPRetries,
		ExponentialTimeout: true,
	}

	if err := client.Connect(); err != nil {
		p.handleOffline(sw)
		return
	}
	defer client.Conn.Close()

	prevStatus := sw.Status
	now := time.Now()
	sw.Status = "online"
	sw.LastPollAt = &now

	// Collect metrics
	metric := models.SwitchMetric{
		SwitchID:    sw.ID,
		CollectedAt: now,
	}

	// System info
	sysOIDs := []string{OIDSysUptime}
	if result, err := client.Get(sysOIDs); err == nil {
		for _, v := range result.Variables {
			if v.Name == "."+OIDSysUptime {
				metric.Uptime = int64(gosnmp.ToBigInt(v.Value).Int64())
			}
		}
	}

	// Eltex-specific metrics (CPU, RAM, Temp)
	eltexOIDs := []string{OIDEltexCPU, OIDEltexRAM, OIDEltexTemp}
	if result, err := client.Get(eltexOIDs); err == nil {
		for _, v := range result.Variables {
			val := float64(gosnmp.ToBigInt(v.Value).Int64())
			switch {
			case contains(v.Name, OIDEltexCPU):
				metric.CPUUsage = val
			case contains(v.Name, OIDEltexRAM):
				metric.RAMUsage = val
			case contains(v.Name, OIDEltexTemp):
				metric.Temperature = val
			}
		}
	}

	// Save metric
	p.db.Create(&metric)

	// Check thresholds
	p.checkThresholds(sw, &metric)

	// Collect port data via SNMP walk
	p.pollPorts(client, sw)

	// Update switch status
	p.db.Save(sw)

	// Notify if came back online
	if prevStatus == "offline" {
		p.createAlert(sw, models.AlertTypeDeviceOnline, models.SeverityInfo,
			fmt.Sprintf("Switch %s (%s) is back online", sw.Name, sw.IP), "", "", "")
	}
}

func (p *Poller) handleOffline(sw *models.Switch) {
	prevStatus := sw.Status
	sw.Status = "offline"
	now := time.Now()
	sw.LastPollAt = &now
	p.db.Save(sw)

	if prevStatus != "offline" {
		p.createAlert(sw, models.AlertTypeDeviceOffline, models.SeverityCritical,
			fmt.Sprintf("Switch %s (%s) is OFFLINE", sw.Name, sw.IP), "", "", "")
	}
}

func (p *Poller) checkThresholds(sw *models.Switch, m *models.SwitchMetric) {
	if m.CPUUsage > float64(sw.CPUThreshold) {
		p.createAlert(sw, models.AlertTypeCPUHigh, models.SeverityWarning,
			fmt.Sprintf("High CPU usage on %s", sw.Name),
			fmt.Sprintf("%.1f%%", m.CPUUsage),
			fmt.Sprintf("%d%%", sw.CPUThreshold), "")
	}
	if m.RAMUsage > float64(sw.RAMThreshold) {
		p.createAlert(sw, models.AlertTypeRAMHigh, models.SeverityWarning,
			fmt.Sprintf("High RAM usage on %s", sw.Name),
			fmt.Sprintf("%.1f%%", m.RAMUsage),
			fmt.Sprintf("%d%%", sw.RAMThreshold), "")
	}
	if m.Temperature > float64(sw.TempThreshold) {
		p.createAlert(sw, models.AlertTypeTempHigh, models.SeverityCritical,
			fmt.Sprintf("High temperature on %s: %.1f°C", sw.Name, m.Temperature),
			fmt.Sprintf("%.1f°C", m.Temperature),
			fmt.Sprintf("%d°C", sw.TempThreshold), "")
	}
}

func (p *Poller) pollPorts(client *gosnmp.GoSNMP, sw *models.Switch) {
	type portData struct {
		descr      string
		operStatus int
		speed      int64
		inErrors   int64
		outErrors  int64
		inOctets   int64
		outOctets  int64
	}
	ports := make(map[int]*portData)

	walkOIDs := []string{
		OIDIfDescr, OIDIfOperStatus, OIDIfSpeed,
		OIDIfInErrors, OIDIfOutErrors, OIDIfInOctets, OIDIfOutOctets,
	}

	for _, baseOID := range walkOIDs {
		client.Walk("."+baseOID, func(pdu gosnmp.SnmpPDU) error {
			idx := extractIndex(pdu.Name)
			if _, ok := ports[idx]; !ok {
				ports[idx] = &portData{}
			}
			pd := ports[idx]
			switch {
			case contains(pdu.Name, OIDIfDescr):
				pd.descr = string(pdu.Value.([]byte))
			case contains(pdu.Name, OIDIfOperStatus):
				pd.operStatus = int(gosnmp.ToBigInt(pdu.Value).Int64())
			case contains(pdu.Name, OIDIfSpeed):
				pd.speed = gosnmp.ToBigInt(pdu.Value).Int64()
			case contains(pdu.Name, OIDIfInErrors):
				pd.inErrors = gosnmp.ToBigInt(pdu.Value).Int64()
			case contains(pdu.Name, OIDIfOutErrors):
				pd.outErrors = gosnmp.ToBigInt(pdu.Value).Int64()
			case contains(pdu.Name, OIDIfInOctets):
				pd.inOctets = gosnmp.ToBigInt(pdu.Value).Int64()
			case contains(pdu.Name, OIDIfOutOctets):
				pd.outOctets = gosnmp.ToBigInt(pdu.Value).Int64()
			}
			return nil
		})
	}

	now := time.Now()
	for idx, pd := range ports {
		status := "up"
		if pd.operStatus == 2 {
			status = "down"
		}

		pkey := fmt.Sprintf("%d:%d", sw.ID, idx)
		p.prevMu.Lock()
		prev := p.prevPortStatus[pkey]
		p.prevPortStatus[pkey] = status
		p.prevMu.Unlock()

		// Port state change detection
		if prev != "" && prev != status {
			aType := models.AlertTypePortUp
			sev := models.SeverityInfo
			if status == "down" {
				aType = models.AlertTypePortDown
				sev = models.SeverityCritical
			}
			p.createAlert(sw, aType, sev,
				fmt.Sprintf("Port %s on %s is %s", pd.descr, sw.Name, status),
				status, "", pd.descr)
		}

		// Check interface errors
		if pd.inErrors+pd.outErrors > 100 {
			p.createAlert(sw, models.AlertTypeInterfaceErr, models.SeverityWarning,
				fmt.Sprintf("Interface errors on %s port %s", sw.Name, pd.descr),
				fmt.Sprintf("in=%d out=%d", pd.inErrors, pd.outErrors), "100", pd.descr)
		}

		// Upsert port record
		port := models.SwitchPort{
			SwitchID:   sw.ID,
			PortIndex:  idx,
			PortName:   pd.descr,
			Status:     status,
			Speed:      pd.speed,
			InErrors:   pd.inErrors,
			OutErrors:  pd.outErrors,
			InTraffic:  pd.inOctets,
			OutTraffic: pd.outOctets,
			UpdatedAt:  now,
		}
		p.db.Where("switch_id = ? AND port_index = ?", sw.ID, idx).
			Assign(port).FirstOrCreate(&port)
	}
}

func (p *Poller) createAlert(sw *models.Switch, aType models.AlertType, sev models.AlertSeverity,
	desc, value, threshold, port string) {

	// Deduplication: don't create if same open alert exists recently
	var existing models.Alert
	if p.db.Where("switch_id = ? AND type = ? AND status = 'open' AND created_at > ?",
		sw.ID, aType, time.Now().Add(-5*time.Minute)).First(&existing).Error == nil {
		return
	}

	alert := models.Alert{
		SwitchID:    &sw.ID,
		Type:        aType,
		Severity:    sev,
		Status:      models.AlertStatusOpen,
		Title:       string(aType),
		Description: desc,
		Value:       value,
		Threshold:   threshold,
		PortName:    port,
		Source:      "Eltex-Monitor",
	}
	p.db.Create(&alert)

	// Dispatch to SIEM
	if p.siem != nil {
		p.siem.Enqueue(&alert, sw)
	}

	// Dispatch to notifiers (Telegram, Email)
	for _, notify := range p.notifiers {
		if notify != nil {
			go notify(&alert, sw)
		}
	}
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

func contains(s, sub string) bool {
	return len(s) >= len(sub) && (s == sub || s[len(s)-len(sub)-1:] == "."+sub || s[:len(sub)] == sub)
}

func extractIndex(oid string) int {
	parts := splitOID(oid)
	if len(parts) == 0 {
		return 0
	}
	idx := 0
	fmt.Sscanf(parts[len(parts)-1], "%d", &idx)
	return idx
}

func splitOID(oid string) []string {
	result := []string{}
	cur := ""
	for _, ch := range oid {
		if ch == '.' {
			if cur != "" {
				result = append(result, cur)
			}
			cur = ""
		} else {
			cur += string(ch)
		}
	}
	if cur != "" {
		result = append(result, cur)
	}
	return result
}
