package models

import (
	"time"

	"gorm.io/gorm"
)

// ─── User ────────────────────────────────────────────────────────────────────

type User struct {
	gorm.Model
	Username string `gorm:"uniqueIndex;not null" json:"username"`
	Password string `gorm:"not null"            json:"-"`
	Role     string `gorm:"default:'operator'" json:"role"` // admin | operator | viewer
	Email    string `json:"email"`
	Active   bool   `gorm:"default:true" json:"active"`
}

// ─── Switch ───────────────────────────────────────────────────────────────────

type Switch struct {
	gorm.Model
	Name        string     `gorm:"not null"        json:"name"`
	IP          string     `gorm:"uniqueIndex;not null" json:"ip"`
	Location    string     `json:"location"`
	GroupName   string     `json:"group_name"`
	Community   string     `gorm:"default:'public'" json:"community"`
	SNMPVersion string     `gorm:"default:'2c'"    json:"snmp_version"`
	SNMPPort    int        `gorm:"default:161"     json:"snmp_port"`
	Status      string     `gorm:"default:'unknown'" json:"status"` // online | offline | unknown
	LastPollAt  *time.Time `json:"last_poll_at"`
	Description string     `json:"description"`
	Enabled     bool       `gorm:"default:true" json:"enabled"`

	// Thresholds
	CPUThreshold   int `gorm:"default:80"  json:"cpu_threshold"`
	RAMThreshold   int `gorm:"default:85"  json:"ram_threshold"`
	TempThreshold  int `gorm:"default:70"  json:"temp_threshold"`
	TrafficThresh  int `gorm:"default:90"  json:"traffic_threshold"`

	Metrics []SwitchMetric `gorm:"foreignKey:SwitchID" json:"metrics,omitempty"`
	Ports   []SwitchPort   `gorm:"foreignKey:SwitchID" json:"ports,omitempty"`
}

type SwitchMetric struct {
	gorm.Model
	SwitchID    uint      `gorm:"index" json:"switch_id"`
	CollectedAt time.Time `json:"collected_at"`
	CPUUsage    float64   `json:"cpu_usage"`
	RAMUsage    float64   `json:"ram_usage"`
	Temperature float64   `json:"temperature"`
	FanStatus   string    `json:"fan_status"` // ok | warning | critical
	PSUStatus   string    `json:"psu_status"` // ok | warning | critical
	Uptime      int64     `json:"uptime"`
}

type SwitchPort struct {
	gorm.Model
	SwitchID    uint   `gorm:"index" json:"switch_id"`
	PortIndex   int    `json:"port_index"`
	PortName    string `json:"port_name"`
	Description string `json:"description"`
	Status      string `json:"status"` // up | down | testing
	Speed       int64  `json:"speed"`
	InErrors    int64  `json:"in_errors"`
	OutErrors   int64  `json:"out_errors"`
	CRCErrors   int64  `json:"crc_errors"`
	InDrops     int64  `json:"in_drops"`
	OutDrops    int64  `json:"out_drops"`
	InTraffic   int64  `json:"in_traffic"`  // bytes/s
	OutTraffic  int64  `json:"out_traffic"` // bytes/s
	UpdatedAt   time.Time `json:"updated_at"`
}

// ─── Alert ────────────────────────────────────────────────────────────────────

type AlertSeverity string
type AlertStatus string
type AlertType string

const (
	SeverityInfo     AlertSeverity = "info"
	SeverityWarning  AlertSeverity = "warning"
	SeverityCritical AlertSeverity = "critical"
	SeverityError    AlertSeverity = "error"

	AlertStatusOpen         AlertStatus = "open"
	AlertStatusAcknowledged AlertStatus = "acknowledged"
	AlertStatusResolved     AlertStatus = "resolved"

	AlertTypePortDown      AlertType = "port_down"
	AlertTypePortUp        AlertType = "port_up"
	AlertTypeDeviceOffline AlertType = "device_offline"
	AlertTypeDeviceOnline  AlertType = "device_online"
	AlertTypeCPUHigh       AlertType = "cpu_high"
	AlertTypeRAMHigh       AlertType = "ram_high"
	AlertTypeTempHigh      AlertType = "temp_high"
	AlertTypeFanFault      AlertType = "fan_fault"
	AlertTypePSUFault      AlertType = "psu_fault"
	AlertTypeHighTraffic   AlertType = "high_traffic"
	AlertTypeInterfaceErr  AlertType = "interface_error"
	AlertTypeLogin         AlertType = "user_login"
	AlertTypeConfigChange  AlertType = "config_change"
	AlertTypeSyslog        AlertType = "syslog"
)

type Alert struct {
	gorm.Model
	SwitchID    *uint         `gorm:"index"   json:"switch_id"`
	Switch      *Switch       `gorm:"foreignKey:SwitchID" json:"switch,omitempty"`
	Type        AlertType     `gorm:"index"   json:"type"`
	Severity    AlertSeverity `gorm:"index"   json:"severity"`
	Status      AlertStatus   `gorm:"index;default:'open'" json:"status"`
	Title       string        `json:"title"`
	Description string        `json:"description"`
	Value       string        `json:"value"`
	Threshold   string        `json:"threshold"`
	PortName    string        `json:"port_name"`
	Source      string        `gorm:"default:'Eltex-Monitor'" json:"source"`
	AcknowledgedBy *uint      `json:"acknowledged_by"`
	AcknowledgedAt *time.Time `json:"acknowledged_at"`
	ResolvedAt     *time.Time `json:"resolved_at"`
	NotifiedEmail    bool     `gorm:"default:false" json:"notified_email"`
	NotifiedTelegram bool     `gorm:"default:false" json:"notified_telegram"`
	NotifiedSIEM     bool     `gorm:"default:false" json:"notified_siem"`
}

// ─── SIEM ─────────────────────────────────────────────────────────────────────

type SIEMProtocol string
type SIEMFormat string

const (
	ProtocolUDP SIEMProtocol = "udp"
	ProtocolTCP SIEMProtocol = "tcp"

	FormatSyslog  SIEMFormat = "syslog"
	FormatCEF     SIEMFormat = "cef"
	FormatJSON    SIEMFormat = "json"
	FormatSyslogNG SIEMFormat = "syslog_ng"
)

type SIEMServer struct {
	gorm.Model
	Name        string       `gorm:"not null" json:"name"`
	Host        string       `gorm:"not null" json:"host"`
	Port        int          `gorm:"default:514" json:"port"`
	Protocol    SIEMProtocol `gorm:"default:'udp'" json:"protocol"`
	Format      SIEMFormat   `gorm:"default:'cef'" json:"format"`
	Enabled     bool         `gorm:"default:true" json:"enabled"`
	Description string       `json:"description"`
	IsPrimary   bool         `gorm:"default:false" json:"is_primary"`

	// Filters
	SendAllAlerts       bool `gorm:"default:true"  json:"send_all_alerts"`
	SendCriticalOnly    bool `gorm:"default:false" json:"send_critical_only"`
	SendPortEvents      bool `gorm:"default:true"  json:"send_port_events"`
	SendDeviceEvents    bool `gorm:"default:true"  json:"send_device_events"`
	SendResourceAlerts  bool `gorm:"default:true"  json:"send_resource_alerts"`
	SendInterfaceErrors bool `gorm:"default:true"  json:"send_interface_errors"`
	SendHighTraffic     bool `gorm:"default:true"  json:"send_high_traffic"`
	SendAuditLogs       bool `gorm:"default:false" json:"send_audit_logs"`
	SendSyslog          bool `gorm:"default:false" json:"send_syslog"`

	// Stats
	TotalSent   int64      `gorm:"default:0" json:"total_sent"`
	TotalFailed int64      `gorm:"default:0" json:"total_failed"`
	LastSentAt  *time.Time `json:"last_sent_at"`
}

type SIEMLog struct {
	gorm.Model
	SIEMServerID uint          `gorm:"index" json:"siem_server_id"`
	AlertID      *uint         `json:"alert_id"`
	SwitchIP     string        `json:"switch_ip"`
	SwitchName   string        `json:"switch_name"`
	EventType    AlertType     `json:"event_type"`
	Severity     AlertSeverity `json:"severity"`
	Message      string        `json:"message"`
	RawPayload   string        `json:"raw_payload"`
	Status       string        `json:"status"` // sent | failed | queued
	RetryCount   int           `gorm:"default:0" json:"retry_count"`
	SentAt       *time.Time    `json:"sent_at"`
	Error        string        `json:"error"`
}

// ─── Telegram ─────────────────────────────────────────────────────────────────

type TelegramConfig struct {
	gorm.Model
	Token   string `json:"token"`
	Enabled bool   `gorm:"default:false" json:"enabled"`
}

type TelegramChat struct {
	gorm.Model
	ChatID   int64  `gorm:"uniqueIndex" json:"chat_id"`
	Title    string `json:"title"`
	Type     string `json:"type"` // private | group | channel
	Active   bool   `gorm:"default:true" json:"active"`

	// Filters (same as SIEM)
	SendAllAlerts       bool `gorm:"default:true"  json:"send_all_alerts"`
	SendCriticalOnly    bool `gorm:"default:false" json:"send_critical_only"`
	SendPortEvents      bool `gorm:"default:true"  json:"send_port_events"`
	SendDeviceEvents    bool `gorm:"default:true"  json:"send_device_events"`
	SendResourceAlerts  bool `gorm:"default:true"  json:"send_resource_alerts"`
	SendInterfaceErrors bool `gorm:"default:false" json:"send_interface_errors"`
	SendHighTraffic     bool `gorm:"default:false" json:"send_high_traffic"`
}

// ─── Email Config ─────────────────────────────────────────────────────────────

type EmailConfig struct {
	gorm.Model
	SMTPHost     string `json:"smtp_host"`
	SMTPPort     int    `json:"smtp_port"`
	SMTPUser     string `json:"smtp_user"`
	SMTPPassword string `json:"-"`
	FromAddress  string `json:"from_address"`
	ToAddresses  string `json:"to_addresses"` // comma-separated
	Enabled      bool   `gorm:"default:false" json:"enabled"`

	SendAllAlerts    bool `gorm:"default:true"  json:"send_all_alerts"`
	SendCriticalOnly bool `gorm:"default:false" json:"send_critical_only"`
}

// ─── System Settings ──────────────────────────────────────────────────────────

type SystemSettings struct {
	gorm.Model
	PollIntervalSeconds int    `gorm:"default:60" json:"poll_interval_seconds"`
	RetentionDays       int    `gorm:"default:30" json:"retention_days"`
	TimeZone            string `gorm:"default:'UTC'" json:"timezone"`
	AlertDeduplicateMin int    `gorm:"default:5" json:"alert_deduplicate_min"`
}
