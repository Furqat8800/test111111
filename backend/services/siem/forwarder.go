package siem

import (
	"context"
	"encoding/json"
	"fmt"
	"net"
	"strings"
	"sync"
	"time"

	"eltex-monitor/models"

	"github.com/redis/go-redis/v9"
	"gorm.io/gorm"
)

const (
	redisQueueKey = "siem:queue"
	redisRetryKey = "siem:retry"
)

// LogEntry is the normalized internal event structure.
type LogEntry struct {
	ID           uint                  `json:"id"`
	Timestamp    time.Time             `json:"timestamp"`
	SwitchIP     string                `json:"switch_ip"`
	SwitchName   string                `json:"switch_name"`
	EventType    models.AlertType      `json:"event_type"`
	Severity     models.AlertSeverity  `json:"severity"`
	Description  string                `json:"description"`
	Value        string                `json:"value"`
	Threshold    string                `json:"threshold"`
	PortName     string                `json:"port_name"`
	Source       string                `json:"source"`
	AlertID      *uint                 `json:"alert_id,omitempty"`
	SIEMServerID uint                  `json:"siem_server_id"`
	RetryCount   int                   `json:"retry_count"`
}

// FlappingState tracks event frequency per switch+event to prevent spam.
type FlappingState struct {
	Count     int
	WindowStart time.Time
}

// Forwarder sends log entries to configured SIEM servers asynchronously.
type Forwarder struct {
	db       *gorm.DB
	redis    *redis.Client
	queue    chan LogEntry
	stopCh   chan struct{}
	wg       sync.WaitGroup
	flapping map[string]*FlappingState
	flapMu   sync.Mutex
}

func NewForwarder(db *gorm.DB, rdb *redis.Client) *Forwarder {
	return &Forwarder{
		db:       db,
		redis:    rdb,
		queue:    make(chan LogEntry, 10000),
		stopCh:   make(chan struct{}),
		flapping: make(map[string]*FlappingState),
	}
}

// Enqueue adds an alert to all matching SIEM server queues.
func (f *Forwarder) Enqueue(alert *models.Alert, sw *models.Switch) {
	var servers []models.SIEMServer
	f.db.Where("enabled = ?", true).Find(&servers)

	for _, srv := range servers {
		if !f.shouldForward(srv, alert) {
			continue
		}

		switchIP := ""
		switchName := ""
		if sw != nil {
			switchIP = sw.IP
			switchName = sw.Name
		}

		entry := LogEntry{
			Timestamp:    time.Now().UTC(),
			SwitchIP:     switchIP,
			SwitchName:   switchName,
			EventType:    alert.Type,
			Severity:     alert.Severity,
			Description:  alert.Description,
			Value:        alert.Value,
			Threshold:    alert.Threshold,
			PortName:     alert.PortName,
			Source:       "Eltex-Monitor",
			AlertID:      &alert.ID,
			SIEMServerID: srv.ID,
		}

		if f.isFlapping(entry) {
			continue
		}

		// Push to queue
		select {
		case f.queue <- entry:
		default:
			// Queue full — log to DB as failed
			f.saveLog(entry, "failed", "", "queue full")
		}
	}
}

// shouldForward checks server filter settings against alert type.
func (f *Forwarder) shouldForward(srv models.SIEMServer, alert *models.Alert) bool {
	if srv.SendAllAlerts && !srv.SendCriticalOnly {
		return true
	}
	if srv.SendCriticalOnly && alert.Severity != models.SeverityCritical {
		return false
	}

	switch alert.Type {
	case models.AlertTypePortDown, models.AlertTypePortUp:
		return srv.SendPortEvents
	case models.AlertTypeDeviceOffline, models.AlertTypeDeviceOnline:
		return srv.SendDeviceEvents
	case models.AlertTypeCPUHigh, models.AlertTypeRAMHigh,
		models.AlertTypeTempHigh, models.AlertTypeFanFault, models.AlertTypePSUFault:
		return srv.SendResourceAlerts
	case models.AlertTypeInterfaceErr:
		return srv.SendInterfaceErrors
	case models.AlertTypeHighTraffic:
		return srv.SendHighTraffic
	case models.AlertTypeLogin, models.AlertTypeConfigChange:
		return srv.SendAuditLogs
	case models.AlertTypeSyslog:
		return srv.SendSyslog
	}
	return true
}

// isFlapping returns true if this event has fired too many times in the window.
func (f *Forwarder) isFlapping(entry LogEntry) bool {
	key := fmt.Sprintf("%s:%s:%d", entry.SwitchIP, string(entry.EventType), entry.SIEMServerID)
	windowSec := 60
	maxCount := 5

	f.flapMu.Lock()
	defer f.flapMu.Unlock()

	state, ok := f.flapping[key]
	now := time.Now()

	if !ok || now.Sub(state.WindowStart) > time.Duration(windowSec)*time.Second {
		f.flapping[key] = &FlappingState{Count: 1, WindowStart: now}
		return false
	}

	state.Count++
	return state.Count > maxCount
}

// StartWorker processes the queue in background goroutines.
func (f *Forwarder) StartWorker() {
	f.wg.Add(1)
	defer f.wg.Done()

	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-f.stopCh:
			return
		case entry := <-f.queue:
			f.processEntry(entry)
		case <-ticker.C:
			f.processRetryQueue()
		}
	}
}

func (f *Forwarder) processEntry(entry LogEntry) {
	var srv models.SIEMServer
	if err := f.db.First(&srv, entry.SIEMServerID).Error; err != nil {
		return
	}

	payload := f.formatPayload(entry, srv.Format)
	err := f.sendSyslog(srv.Host, srv.Port, srv.Protocol, payload)

	if err != nil {
		entry.RetryCount++
		if entry.RetryCount <= 3 {
			// Push to retry queue (Redis or in-memory)
			f.pushRetry(entry)
		}
		f.saveLog(entry, "failed", payload, err.Error())
		f.db.Model(&srv).UpdateColumn("total_failed", gorm.Expr("total_failed + 1"))
	} else {
		now := time.Now()
		f.saveLog(entry, "sent", payload, "")
		f.db.Model(&srv).Updates(map[string]interface{}{
			"total_sent":   gorm.Expr("total_sent + 1"),
			"last_sent_at": now,
		})
	}
}

// formatPayload converts a LogEntry to the target format.
func (f *Forwarder) formatPayload(e LogEntry, format models.SIEMFormat) string {
	severity := syslogSeverity(e.Severity)
	ts := e.Timestamp.Format(time.RFC3339)

	switch format {
	case models.FormatCEF:
		return fmt.Sprintf(
			"CEF:0|EltexMonitor|SwitchMonitoring|1.2|%s|%s|%d|src=%s sname=%s dvc=%s msg=%s time=%s",
			string(e.EventType),
			e.Description,
			cefSeverity(e.Severity),
			e.SwitchIP,
			e.SwitchName,
			e.PortName,
			e.Description,
			ts,
		)

	case models.FormatJSON:
		data := map[string]interface{}{
			"timestamp":   ts,
			"source":      e.Source,
			"switch_ip":   e.SwitchIP,
			"switch_name": e.SwitchName,
			"event_type":  string(e.EventType),
			"severity":    string(e.Severity),
			"description": e.Description,
			"value":       e.Value,
			"threshold":   e.Threshold,
			"port_name":   e.PortName,
		}
		b, _ := json.Marshal(data)
		return string(b)

	case models.FormatSyslogNG:
		return fmt.Sprintf(
			`<%d>1 %s %s EltexMonitor - %s [meta switch_ip="%s" switch_name="%s" severity="%s" value="%s"] %s`,
			severity, ts, e.SwitchIP,
			string(e.EventType),
			e.SwitchIP, e.SwitchName,
			string(e.Severity), e.Value,
			e.Description,
		)

	default: // Syslog RFC5424
		return fmt.Sprintf(
			"<%d>1 %s %s EltexMonitor - - - [%s] switch=%s event=%s severity=%s msg=%s",
			severity, ts, e.SwitchIP,
			string(e.EventType),
			e.SwitchName,
			string(e.EventType),
			string(e.Severity),
			e.Description,
		)
	}
}

func (f *Forwarder) sendSyslog(host string, port int, proto models.SIEMProtocol, msg string) error {
	addr := fmt.Sprintf("%s:%d", host, port)
	network := string(proto)

	conn, err := net.DialTimeout(network, addr, 5*time.Second)
	if err != nil {
		return fmt.Errorf("connect %s: %w", addr, err)
	}
	defer conn.Close()

	conn.SetWriteDeadline(time.Now().Add(5 * time.Second))
	_, err = fmt.Fprintf(conn, "%s\n", msg)
	return err
}

func (f *Forwarder) saveLog(entry LogEntry, status, payload, errMsg string) {
	now := time.Now()
	log := models.SIEMLog{
		SIEMServerID: entry.SIEMServerID,
		AlertID:      entry.AlertID,
		SwitchIP:     entry.SwitchIP,
		SwitchName:   entry.SwitchName,
		EventType:    entry.EventType,
		Severity:     entry.Severity,
		Message:      entry.Description,
		RawPayload:   payload,
		Status:       status,
		RetryCount:   entry.RetryCount,
		Error:        errMsg,
	}
	if status == "sent" {
		log.SentAt = &now
	}
	f.db.Create(&log)
}

func (f *Forwarder) pushRetry(entry LogEntry) {
	if f.redis != nil {
		b, _ := json.Marshal(entry)
		f.redis.RPush(context.Background(), redisRetryKey, string(b))
	}
}

func (f *Forwarder) processRetryQueue() {
	if f.redis == nil {
		return
	}
	ctx := context.Background()
	for i := 0; i < 50; i++ {
		val, err := f.redis.LPop(ctx, redisRetryKey).Result()
		if err != nil {
			break
		}
		var entry LogEntry
		if json.Unmarshal([]byte(val), &entry) == nil {
			f.processEntry(entry)
		}
	}
}

func (f *Forwarder) Stop() {
	close(f.stopCh)
	f.wg.Wait()
}

// TestServer sends a test message to a SIEM server.
func (f *Forwarder) TestServer(srv models.SIEMServer) error {
	entry := LogEntry{
		Timestamp:   time.Now().UTC(),
		SwitchIP:    "10.0.0.1",
		SwitchName:  "TEST-SWITCH",
		EventType:   models.AlertTypeDeviceOnline,
		Severity:    models.SeverityInfo,
		Description: "Test message from Eltex Monitor",
		Source:      "Eltex-Monitor",
	}
	payload := f.formatPayload(entry, srv.Format)
	return f.sendSyslog(srv.Host, srv.Port, srv.Protocol, payload)
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

func syslogSeverity(s models.AlertSeverity) int {
	switch s {
	case models.SeverityCritical:
		return 2 // Critical
	case models.SeverityError:
		return 3 // Error
	case models.SeverityWarning:
		return 4 // Warning
	default:
		return 6 // Informational
	}
}

func cefSeverity(s models.AlertSeverity) int {
	switch s {
	case models.SeverityCritical:
		return 9
	case models.SeverityError:
		return 7
	case models.SeverityWarning:
		return 5
	default:
		return 2
	}
}

func _ (s string) string { return strings.TrimSpace(s) }
