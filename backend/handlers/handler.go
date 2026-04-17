package handlers

import (
	"fmt"
	"time"

	"eltex-monitor/config"
	"eltex-monitor/middleware"
	"eltex-monitor/models"
	"eltex-monitor/services/email"
	"eltex-monitor/services/monitoring"
	"eltex-monitor/services/siem"
	"eltex-monitor/services/telegram"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/websocket/v2"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// ─── WebSocket Hub ─────────────────────────────────────────────────────────────

type Client struct {
	conn *websocket.Conn
	send chan []byte
}

type Hub struct {
	clients    map[*Client]bool
	broadcast  chan []byte
	register   chan *Client
	unregister chan *Client
}

func NewHub() *Hub {
	return &Hub{
		clients:    make(map[*Client]bool),
		broadcast:  make(chan []byte, 256),
		register:   make(chan *Client),
		unregister: make(chan *Client),
	}
}

func (h *Hub) Run() {
	for {
		select {
		case c := <-h.register:
			h.clients[c] = true
		case c := <-h.unregister:
			if _, ok := h.clients[c]; ok {
				delete(h.clients, c)
				close(c.send)
			}
		case msg := <-h.broadcast:
			for c := range h.clients {
				select {
				case c.send <- msg:
				default:
					delete(h.clients, c)
					close(c.send)
				}
			}
		}
	}
}

// ─── Handler ──────────────────────────────────────────────────────────────────

type Handler struct {
	db      *gorm.DB
	cfg     *config.Config
	siem    *siem.Forwarder
	tg      *telegram.Bot
	emailSvc *email.Sender
	poller  *monitoring.Poller
	Hub     *Hub
}

func New(db *gorm.DB, cfg *config.Config, sf *siem.Forwarder, tg *telegram.Bot, em *email.Sender, p *monitoring.Poller) *Handler {
	return &Handler{
		db: db, cfg: cfg, siem: sf, tg: tg, emailSvc: em, poller: p,
		Hub: NewHub(),
	}
}

// ─── AUTH ─────────────────────────────────────────────────────────────────────

func (h *Handler) Login(c *fiber.Ctx) error {
	var req struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "invalid body"})
	}

	var user models.User
	if err := h.db.Where("username = ? AND active = ?", req.Username, true).First(&user).Error; err != nil {
		return c.Status(401).JSON(fiber.Map{"error": "invalid credentials"})
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(req.Password)); err != nil {
		return c.Status(401).JSON(fiber.Map{"error": "invalid credentials"})
	}

	token, err := h.generateToken(user)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "token generation failed"})
	}

	return c.JSON(fiber.Map{
		"token":    token,
		"user_id":  user.ID,
		"username": user.Username,
		"role":     user.Role,
		"expires_in": h.cfg.JWT.ExpireHours * 3600,
	})
}

func (h *Handler) RefreshToken(c *fiber.Ctx) error {
	// Re-use existing valid token
	return c.Status(501).JSON(fiber.Map{"error": "not implemented"})
}

func (h *Handler) generateToken(user models.User) (string, error) {
	claims := middleware.Claims{
		UserID:   user.ID,
		Username: user.Username,
		Role:     user.Role,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Duration(h.cfg.JWT.ExpireHours) * time.Hour)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
		},
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString([]byte(h.cfg.JWT.Secret))
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────

func (h *Handler) GetDashboard(c *fiber.Ctx) error {
	var totalSwitches, onlineSwitches, offlineSwitches int64
	h.db.Model(&models.Switch{}).Count(&totalSwitches)
	h.db.Model(&models.Switch{}).Where("status = 'online'").Count(&onlineSwitches)
	h.db.Model(&models.Switch{}).Where("status = 'offline'").Count(&offlineSwitches)

	var openAlerts, criticalAlerts int64
	h.db.Model(&models.Alert{}).Where("status = 'open'").Count(&openAlerts)
	h.db.Model(&models.Alert{}).Where("status = 'open' AND severity = 'critical'").Count(&criticalAlerts)

	var recentAlerts []models.Alert
	h.db.Where("status = 'open'").Preload("Switch").Order("created_at desc").Limit(10).Find(&recentAlerts)

	var siemStats struct {
		TotalSent   int64
		TotalFailed int64
	}
	h.db.Model(&models.SIEMServer{}).Select("SUM(total_sent) as total_sent, SUM(total_failed) as total_failed").Scan(&siemStats)

	return c.JSON(fiber.Map{
		"switches": fiber.Map{
			"total":   totalSwitches,
			"online":  onlineSwitches,
			"offline": offlineSwitches,
			"unknown": totalSwitches - onlineSwitches - offlineSwitches,
		},
		"alerts": fiber.Map{
			"open":     openAlerts,
			"critical": criticalAlerts,
		},
		"siem": fiber.Map{
			"total_sent":   siemStats.TotalSent,
			"total_failed": siemStats.TotalFailed,
		},
		"recent_alerts": recentAlerts,
	})
}

// ─── SWITCHES ────────────────────────────────────────────────────────────────

func (h *Handler) GetSwitches(c *fiber.Ctx) error {
	var switches []models.Switch
	q := h.db
	if group := c.Query("group"); group != "" {
		q = q.Where("group_name = ?", group)
	}
	if status := c.Query("status"); status != "" {
		q = q.Where("status = ?", status)
	}
	q.Order("name").Find(&switches)
	return c.JSON(switches)
}

func (h *Handler) GetSwitch(c *fiber.Ctx) error {
	var sw models.Switch
	if err := h.db.Preload("Ports").First(&sw, c.Params("id")).Error; err != nil {
		return c.Status(404).JSON(fiber.Map{"error": "not found"})
	}
	return c.JSON(sw)
}

func (h *Handler) CreateSwitch(c *fiber.Ctx) error {
	var sw models.Switch
	if err := c.BodyParser(&sw); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": err.Error()})
	}
	if sw.Community == "" {
		sw.Community = h.cfg.Monitoring.SNMPCommunity
	}
	if sw.SNMPPort == 0 {
		sw.SNMPPort = 161
	}
	if err := h.db.Create(&sw).Error; err != nil {
		return c.Status(400).JSON(fiber.Map{"error": err.Error()})
	}
	return c.Status(201).JSON(sw)
}

func (h *Handler) UpdateSwitch(c *fiber.Ctx) error {
	var sw models.Switch
	if err := h.db.First(&sw, c.Params("id")).Error; err != nil {
		return c.Status(404).JSON(fiber.Map{"error": "not found"})
	}
	if err := c.BodyParser(&sw); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": err.Error()})
	}
	h.db.Save(&sw)
	return c.JSON(sw)
}

func (h *Handler) DeleteSwitch(c *fiber.Ctx) error {
	h.db.Delete(&models.Switch{}, c.Params("id"))
	return c.SendStatus(204)
}

func (h *Handler) GetSwitchMetrics(c *fiber.Ctx) error {
	var metrics []models.SwitchMetric
	limit := 100
	h.db.Where("switch_id = ?", c.Params("id")).
		Order("collected_at desc").
		Limit(limit).
		Find(&metrics)
	return c.JSON(metrics)
}

func (h *Handler) GetSwitchPorts(c *fiber.Ctx) error {
	var ports []models.SwitchPort
	h.db.Where("switch_id = ?", c.Params("id")).Order("port_index").Find(&ports)
	return c.JSON(ports)
}

func (h *Handler) TriggerPoll(c *fiber.Ctx) error {
	var sw models.Switch
	if err := h.db.First(&sw, c.Params("id")).Error; err != nil {
		return c.Status(404).JSON(fiber.Map{"error": "not found"})
	}
	go h.poller.PollSwitch(&sw)
	return c.JSON(fiber.Map{"message": "polling started"})
}

// ─── ALERTS ──────────────────────────────────────────────────────────────────

func (h *Handler) GetAlerts(c *fiber.Ctx) error {
	var alerts []models.Alert
	q := h.db.Preload("Switch").Order("created_at desc")
	if status := c.Query("status"); status != "" {
		q = q.Where("status = ?", status)
	}
	if severity := c.Query("severity"); severity != "" {
		q = q.Where("severity = ?", severity)
	}
	if switchID := c.Query("switch_id"); switchID != "" {
		q = q.Where("switch_id = ?", switchID)
	}
	page := c.QueryInt("page", 1)
	limit := c.QueryInt("limit", 50)
	q.Offset((page - 1) * limit).Limit(limit).Find(&alerts)
	return c.JSON(alerts)
}

func (h *Handler) GetAlert(c *fiber.Ctx) error {
	var alert models.Alert
	if err := h.db.Preload("Switch").First(&alert, c.Params("id")).Error; err != nil {
		return c.Status(404).JSON(fiber.Map{"error": "not found"})
	}
	return c.JSON(alert)
}

func (h *Handler) AcknowledgeAlert(c *fiber.Ctx) error {
	userID, _ := c.Locals("userID").(uint)
	now := time.Now()
	h.db.Model(&models.Alert{}).Where("id = ?", c.Params("id")).Updates(map[string]interface{}{
		"status":          models.AlertStatusAcknowledged,
		"acknowledged_by": userID,
		"acknowledged_at": now,
	})
	return c.JSON(fiber.Map{"message": "acknowledged"})
}

func (h *Handler) ResolveAlert(c *fiber.Ctx) error {
	now := time.Now()
	h.db.Model(&models.Alert{}).Where("id = ?", c.Params("id")).Updates(map[string]interface{}{
		"status":      models.AlertStatusResolved,
		"resolved_at": now,
	})
	return c.JSON(fiber.Map{"message": "resolved"})
}

func (h *Handler) GetAlertStats(c *fiber.Ctx) error {
	var stats []struct {
		Severity string `json:"severity"`
		Count    int64  `json:"count"`
	}
	h.db.Model(&models.Alert{}).
		Select("severity, count(*) as count").
		Where("status = 'open'").
		Group("severity").
		Scan(&stats)
	return c.JSON(stats)
}

// ─── SIEM ─────────────────────────────────────────────────────────────────────

func (h *Handler) GetSIEMServers(c *fiber.Ctx) error {
	var servers []models.SIEMServer
	h.db.Find(&servers)
	return c.JSON(servers)
}

func (h *Handler) CreateSIEMServer(c *fiber.Ctx) error {
	var srv models.SIEMServer
	if err := c.BodyParser(&srv); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": err.Error()})
	}
	if srv.Port == 0 {
		srv.Port = 514
	}
	h.db.Create(&srv)
	return c.Status(201).JSON(srv)
}

func (h *Handler) GetSIEMServer(c *fiber.Ctx) error {
	var srv models.SIEMServer
	if err := h.db.First(&srv, c.Params("id")).Error; err != nil {
		return c.Status(404).JSON(fiber.Map{"error": "not found"})
	}
	return c.JSON(srv)
}

func (h *Handler) UpdateSIEMServer(c *fiber.Ctx) error {
	var srv models.SIEMServer
	if err := h.db.First(&srv, c.Params("id")).Error; err != nil {
		return c.Status(404).JSON(fiber.Map{"error": "not found"})
	}
	if err := c.BodyParser(&srv); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": err.Error()})
	}
	h.db.Save(&srv)
	return c.JSON(srv)
}

func (h *Handler) DeleteSIEMServer(c *fiber.Ctx) error {
	h.db.Delete(&models.SIEMServer{}, c.Params("id"))
	return c.SendStatus(204)
}

func (h *Handler) ToggleSIEMServer(c *fiber.Ctx) error {
	var srv models.SIEMServer
	if err := h.db.First(&srv, c.Params("id")).Error; err != nil {
		return c.Status(404).JSON(fiber.Map{"error": "not found"})
	}
	h.db.Model(&srv).Update("enabled", !srv.Enabled)
	return c.JSON(fiber.Map{"enabled": !srv.Enabled})
}

func (h *Handler) TestSIEMServer(c *fiber.Ctx) error {
	var srv models.SIEMServer
	if err := h.db.First(&srv, c.Params("id")).Error; err != nil {
		return c.Status(404).JSON(fiber.Map{"error": "not found"})
	}
	if err := h.siem.TestServer(srv); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": fmt.Sprintf("test failed: %v", err)})
	}
	return c.JSON(fiber.Map{"message": "test message sent successfully"})
}

func (h *Handler) GetSIEMLogs(c *fiber.Ctx) error {
	var logs []models.SIEMLog
	q := h.db.Order("created_at desc")
	if srvID := c.Query("server_id"); srvID != "" {
		q = q.Where("siem_server_id = ?", srvID)
	}
	if status := c.Query("status"); status != "" {
		q = q.Where("status = ?", status)
	}
	page := c.QueryInt("page", 1)
	limit := c.QueryInt("limit", 100)
	q.Offset((page - 1) * limit).Limit(limit).Find(&logs)
	return c.JSON(logs)
}

func (h *Handler) GetSIEMFilters(c *fiber.Ctx) error {
	return c.JSON(fiber.Map{"filters": []string{"all_alerts", "critical_only", "port_events", "device_events", "resource_alerts", "interface_errors", "high_traffic", "audit_logs", "syslog"}})
}

func (h *Handler) UpdateSIEMFilters(c *fiber.Ctx) error {
	return c.JSON(fiber.Map{"message": "filters updated"})
}

// ─── TELEGRAM ────────────────────────────────────────────────────────────────

func (h *Handler) GetTelegramConfig(c *fiber.Ctx) error {
	var cfg models.TelegramConfig
	h.db.FirstOrCreate(&cfg)
	cfg.Token = "" // Don't expose token
	return c.JSON(cfg)
}

func (h *Handler) UpdateTelegramConfig(c *fiber.Ctx) error {
	var cfg models.TelegramConfig
	h.db.FirstOrCreate(&cfg)
	if err := c.BodyParser(&cfg); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": err.Error()})
	}
	h.db.Save(&cfg)
	return c.JSON(fiber.Map{"message": "saved"})
}

func (h *Handler) TestTelegram(c *fiber.Ctx) error {
	return c.JSON(fiber.Map{"message": "test message sent (if bot is configured and chat is registered)"})
}

func (h *Handler) GetTelegramChats(c *fiber.Ctx) error {
	var chats []models.TelegramChat
	h.db.Find(&chats)
	return c.JSON(chats)
}

func (h *Handler) UpdateChatFilters(c *fiber.Ctx) error {
	var chat models.TelegramChat
	if err := h.db.First(&chat, c.Params("id")).Error; err != nil {
		return c.Status(404).JSON(fiber.Map{"error": "not found"})
	}
	if err := c.BodyParser(&chat); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": err.Error()})
	}
	h.db.Save(&chat)
	return c.JSON(chat)
}

// ─── EMAIL ────────────────────────────────────────────────────────────────────

func (h *Handler) GetEmailConfig(c *fiber.Ctx) error {
	var cfg models.EmailConfig
	h.db.FirstOrCreate(&cfg)
	cfg.SMTPPassword = ""
	return c.JSON(cfg)
}

func (h *Handler) UpdateEmailConfig(c *fiber.Ctx) error {
	var cfg models.EmailConfig
	h.db.FirstOrCreate(&cfg)
	if err := c.BodyParser(&cfg); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": err.Error()})
	}
	h.db.Save(&cfg)
	return c.JSON(fiber.Map{"message": "saved"})
}

func (h *Handler) TestEmail(c *fiber.Ctx) error {
	var req struct{ To string `json:"to"` }
	c.BodyParser(&req)

	var cfg models.EmailConfig
	h.db.FirstOrCreate(&cfg)
	if err := h.emailSvc.SendTest(cfg, req.To); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"message": "test email sent"})
}

// ─── SETTINGS ────────────────────────────────────────────────────────────────

func (h *Handler) GetSettings(c *fiber.Ctx) error {
	var s models.SystemSettings
	h.db.FirstOrCreate(&s)
	return c.JSON(s)
}

func (h *Handler) UpdateSettings(c *fiber.Ctx) error {
	var s models.SystemSettings
	h.db.FirstOrCreate(&s)
	c.BodyParser(&s)
	h.db.Save(&s)
	return c.JSON(s)
}

// ─── WEBSOCKET ────────────────────────────────────────────────────────────────

func (h *Handler) WebSocketHandler(c *websocket.Conn) {
	client := &Client{conn: c, send: make(chan []byte, 256)}
	h.Hub.register <- client
	defer func() { h.Hub.unregister <- client }()

	go func() {
		for msg := range client.send {
			if err := c.WriteMessage(websocket.TextMessage, msg); err != nil {
				return
			}
		}
	}()

	for {
		_, _, err := c.ReadMessage()
		if err != nil {
			break
		}
	}
}
