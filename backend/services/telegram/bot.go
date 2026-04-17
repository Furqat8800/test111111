package telegram

import (
	"fmt"
	"log"
	"strings"

	"eltex-monitor/config"
	"eltex-monitor/models"

	"gorm.io/gorm"
	tele "gopkg.in/telebot.v3"
)

type Bot struct {
	cfg *config.Config
	db  *gorm.DB
	bot *tele.Bot
}

func NewBot(cfg *config.Config, db *gorm.DB) *Bot {
	return &Bot{cfg: cfg, db: db}
}

func (b *Bot) Start() {
	if b.cfg.Telegram.Token == "" {
		return
	}

	bot, err := tele.NewBot(tele.Settings{
		Token:  b.cfg.Telegram.Token,
		Poller: &tele.LongPoller{Timeout: 10},
	})
	if err != nil {
		log.Printf("Telegram bot init error: %v", err)
		return
	}
	b.bot = bot

	// Commands
	bot.Handle("/start", b.handleStart)
	bot.Handle("/status", b.handleStatus)
	bot.Handle("/alerts", b.handleAlerts)
	bot.Handle("/help", b.handleHelp)

	log.Println("Telegram bot started")
	bot.Start()
}

func (b *Bot) handleStart(c tele.Context) error {
	chatID := c.Chat().ID
	title := c.Chat().Title
	if title == "" {
		title = fmt.Sprintf("%s %s", c.Chat().FirstName, c.Chat().LastName)
	}

	// Register chat
	chat := models.TelegramChat{
		ChatID: chatID,
		Title:  strings.TrimSpace(title),
		Type:   string(c.Chat().Type),
		Active: true,
	}
	b.db.Where("chat_id = ?", chatID).Assign(chat).FirstOrCreate(&chat)

	return c.Send(fmt.Sprintf(
		"✅ *Eltex Monitor* botiga ulandingiz!\n\nChat ID: `%d`\n\nKomandalar:\n/status — barcha kommutatorlar holati\n/alerts — oxirgi alertlar\n/help — yordam",
		chatID,
	), &tele.SendOptions{ParseMode: tele.ModeMarkdown})
}

func (b *Bot) handleStatus(c tele.Context) error {
	var switches []models.Switch
	b.db.Where("enabled = ?", true).Find(&switches)

	if len(switches) == 0 {
		return c.Send("Kommutatorlar topilmadi.")
	}

	var sb strings.Builder
	sb.WriteString("*📊 Kommutatorlar holati:*\n\n")

	online, offline, unknown := 0, 0, 0
	for _, sw := range switches {
		emoji := "❓"
		switch sw.Status {
		case "online":
			emoji = "🟢"
			online++
		case "offline":
			emoji = "🔴"
			offline++
		default:
			unknown++
		}
		sb.WriteString(fmt.Sprintf("%s *%s* (`%s`)\n", emoji, sw.Name, sw.IP))
	}

	sb.WriteString(fmt.Sprintf("\n🟢 Online: %d | 🔴 Offline: %d | ❓ Noma'lum: %d", online, offline, unknown))
	return c.Send(sb.String(), &tele.SendOptions{ParseMode: tele.ModeMarkdown})
}

func (b *Bot) handleAlerts(c tele.Context) error {
	var alerts []models.Alert
	b.db.Where("status = ?", models.AlertStatusOpen).
		Preload("Switch").
		Order("created_at desc").
		Limit(10).
		Find(&alerts)

	if len(alerts) == 0 {
		return c.Send("✅ Hozircha ochiq alertlar yo'q.")
	}

	var sb strings.Builder
	sb.WriteString("*🚨 Oxirgi alertlar:*\n\n")
	for _, a := range alerts {
		emoji := severityEmoji(a.Severity)
		swName := "N/A"
		if a.Switch != nil {
			swName = a.Switch.Name
		}
		sb.WriteString(fmt.Sprintf("%s *%s* — %s\n_%s_\n\n", emoji, swName, a.Title, a.Description))
	}
	return c.Send(sb.String(), &tele.SendOptions{ParseMode: tele.ModeMarkdown})
}

func (b *Bot) handleHelp(c tele.Context) error {
	return c.Send(`*Eltex Monitor Bot — Komandalar:*

/start — Botga ulanish va chat ID olish
/status — Barcha kommutatorlar holati  
/alerts — Ochiq alertlar ro'yxati
/help — Ushbu yordam

*Sozlamalar uchun* veb-panel orqali kiring va
Telegram chatni sozlang.`, &tele.SendOptions{ParseMode: tele.ModeMarkdown})
}

// Notify sends an alert notification to all subscribed chats.
func (b *Bot) Notify(alert *models.Alert, sw *models.Switch) {
	if b.bot == nil {
		return
	}

	var chats []models.TelegramChat
	b.db.Where("active = ?", true).Find(&chats)

	for _, chat := range chats {
		if !b.shouldSend(chat, alert) {
			continue
		}

		msg := b.formatAlert(alert, sw)
		recipient := &tele.Chat{ID: chat.ChatID}
		if _, err := b.bot.Send(recipient, msg, &tele.SendOptions{
			ParseMode: tele.ModeMarkdown,
		}); err != nil {
			log.Printf("Telegram send error (chat %d): %v", chat.ChatID, err)
		}
	}
}

func (b *Bot) shouldSend(chat models.TelegramChat, alert *models.Alert) bool {
	if chat.SendCriticalOnly && alert.Severity != models.SeverityCritical {
		return false
	}
	if !chat.SendAllAlerts {
		switch alert.Type {
		case models.AlertTypePortDown, models.AlertTypePortUp:
			return chat.SendPortEvents
		case models.AlertTypeDeviceOffline, models.AlertTypeDeviceOnline:
			return chat.SendDeviceEvents
		case models.AlertTypeCPUHigh, models.AlertTypeRAMHigh,
			models.AlertTypeTempHigh, models.AlertTypeFanFault, models.AlertTypePSUFault:
			return chat.SendResourceAlerts
		case models.AlertTypeInterfaceErr:
			return chat.SendInterfaceErrors
		case models.AlertTypeHighTraffic:
			return chat.SendHighTraffic
		}
	}
	return true
}

func (b *Bot) formatAlert(alert *models.Alert, sw *models.Switch) string {
	emoji := severityEmoji(alert.Severity)
	swInfo := "N/A"
	if sw != nil {
		swInfo = fmt.Sprintf("*%s* (`%s`)", sw.Name, sw.IP)
	}

	msg := fmt.Sprintf(`%s *%s*

🖥 Kommutator: %s
📋 Tavsif: %s`,
		emoji, strings.ToUpper(string(alert.Severity)),
		swInfo,
		alert.Description,
	)

	if alert.Value != "" {
		msg += fmt.Sprintf("\n📊 Qiymat: `%s`", alert.Value)
	}
	if alert.Threshold != "" {
		msg += fmt.Sprintf("\n⚠️ Chegara: `%s`", alert.Threshold)
	}
	if alert.PortName != "" {
		msg += fmt.Sprintf("\n🔌 Port: `%s`", alert.PortName)
	}

	return msg
}

func severityEmoji(s models.AlertSeverity) string {
	switch s {
	case models.SeverityCritical:
		return "🔴"
	case models.SeverityWarning:
		return "🟡"
	case models.SeverityError:
		return "🟠"
	default:
		return "🔵"
	}
}
