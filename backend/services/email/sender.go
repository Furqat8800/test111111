package email

import (
	"bytes"
	"crypto/tls"
	"fmt"
	"html/template"
	"log"
	"strings"
	"time"

	"eltex-monitor/models"

	"gopkg.in/gomail.v2"
	"gorm.io/gorm"
)

type Sender struct {
	db *gorm.DB
}

func NewSender(db *gorm.DB) *Sender {
	return &Sender{db: db}
}

// Notify sends an alert email to all configured recipients.
func (s *Sender) Notify(alert *models.Alert, sw *models.Switch) {
	var cfg models.EmailConfig
	if err := s.db.First(&cfg).Error; err != nil || !cfg.Enabled {
		return
	}

	if cfg.SendCriticalOnly && alert.Severity != models.SeverityCritical {
		return
	}

	recipients := strings.Split(cfg.ToAddresses, ",")
	if len(recipients) == 0 {
		return
	}

	subject := fmt.Sprintf("[%s] %s — %s", strings.ToUpper(string(alert.Severity)), string(alert.Type), func() string {
		if sw != nil {
			return sw.Name
		}
		return "Unknown"
	}())

	body, err := renderTemplate(alert, sw)
	if err != nil {
		log.Printf("Email template render error: %v", err)
		return
	}

	d := gomail.NewDialer(cfg.SMTPHost, cfg.SMTPPort, cfg.SMTPUser, cfg.SMTPPassword)
	d.TLSConfig = &tls.Config{InsecureSkipVerify: true}

	m := gomail.NewMessage()
	m.SetHeader("From", cfg.FromAddress)
	m.SetHeader("To", recipients...)
	m.SetHeader("Subject", subject)
	m.SetBody("text/html", body)

	if err := d.DialAndSend(m); err != nil {
		log.Printf("Email send error: %v", err)
		return
	}

	s.db.Model(alert).Update("notified_email", true)
}

// SendTest sends a test email to verify configuration.
func (s *Sender) SendTest(cfg models.EmailConfig, to string) error {
	d := gomail.NewDialer(cfg.SMTPHost, cfg.SMTPPort, cfg.SMTPUser, cfg.SMTPPassword)
	d.TLSConfig = &tls.Config{InsecureSkipVerify: true}

	m := gomail.NewMessage()
	m.SetHeader("From", cfg.FromAddress)
	m.SetHeader("To", to)
	m.SetHeader("Subject", "[Eltex Monitor] Test xabar")
	m.SetBody("text/html", "<h2>✅ Email konfiguratsiyasi muvaffaqiyatli!</h2><p>Ushbu test xabar Eltex Monitor tizimidan yuborildi.</p>")

	return d.DialAndSend(m)
}

const alertEmailTemplate = `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
  .card { background: white; border-radius: 8px; padding: 24px; max-width: 600px; margin: 0 auto; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
  .header { display: flex; align-items: center; margin-bottom: 20px; padding-bottom: 16px; border-bottom: 1px solid #e5e7eb; }
  .badge { padding: 4px 12px; border-radius: 9999px; font-weight: 600; font-size: 12px; text-transform: uppercase; }
  .critical { background: #fee2e2; color: #dc2626; }
  .warning { background: #fef3c7; color: #d97706; }
  .info { background: #dbeafe; color: #2563eb; }
  .error { background: #ffedd5; color: #ea580c; }
  .field { display: flex; padding: 8px 0; border-bottom: 1px solid #f3f4f6; }
  .label { font-weight: 600; color: #6b7280; width: 140px; flex-shrink: 0; }
  .value { color: #111827; }
  .footer { margin-top: 20px; font-size: 12px; color: #9ca3af; text-align: center; }
</style>
</head>
<body>
<div class="card">
  <div class="header">
    <h2 style="margin: 0; color: #111827; font-size: 20px;">🖥 Eltex Monitor Alert</h2>
    <span class="badge {{.Severity}}" style="margin-left: auto;">{{.Severity}}</span>
  </div>
  
  <div class="field"><span class="label">Tur:</span><span class="value">{{.Type}}</span></div>
  <div class="field"><span class="label">Tavsif:</span><span class="value">{{.Description}}</span></div>
  {{if .SwitchName}}<div class="field"><span class="label">Kommutator:</span><span class="value">{{.SwitchName}} ({{.SwitchIP}})</span></div>{{end}}
  {{if .PortName}}<div class="field"><span class="label">Port:</span><span class="value">{{.PortName}}</span></div>{{end}}
  {{if .Value}}<div class="field"><span class="label">Qiymat:</span><span class="value">{{.Value}}</span></div>{{end}}
  {{if .Threshold}}<div class="field"><span class="label">Chegara:</span><span class="value">{{.Threshold}}</span></div>{{end}}
  <div class="field"><span class="label">Vaqt:</span><span class="value">{{.Time}}</span></div>
  
  <div class="footer">Eltex Monitor v1.2 — Avtomatik xabarnoma tizimi</div>
</div>
</body>
</html>
`

func renderTemplate(alert *models.Alert, sw *models.Switch) (string, error) {
	tmpl, err := template.New("alert").Parse(alertEmailTemplate)
	if err != nil {
		return "", err
	}

	data := struct {
		Severity    string
		Type        string
		Description string
		SwitchName  string
		SwitchIP    string
		PortName    string
		Value       string
		Threshold   string
		Time        string
	}{
		Severity:    string(alert.Severity),
		Type:        string(alert.Type),
		Description: alert.Description,
		PortName:    alert.PortName,
		Value:       alert.Value,
		Threshold:   alert.Threshold,
		Time:        time.Now().Format("2006-01-02 15:04:05 UTC"),
	}
	if sw != nil {
		data.SwitchName = sw.Name
		data.SwitchIP = sw.IP
	}

	var buf bytes.Buffer
	if err := tmpl.Execute(&buf, data); err != nil {
		return "", err
	}
	return buf.String(), nil
}
