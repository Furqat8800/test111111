package main

import (
	"log"
	"os"
	"os/signal"
	"syscall"

	"eltex-monitor/config"
	"eltex-monitor/database"
	"eltex-monitor/handlers"
	"eltex-monitor/middleware"
	"eltex-monitor/models"
	"eltex-monitor/services/email"
	"eltex-monitor/services/monitoring"
	"eltex-monitor/services/siem"
	"eltex-monitor/services/telegram"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	fiberlog "github.com/gofiber/fiber/v2/middleware/logger"
	"github.com/gofiber/fiber/v2/middleware/recover"
	"github.com/gofiber/websocket/v2"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

func main() {
	cfg := config.Load()

	db, err := database.Connect(cfg)
	if err != nil {
		log.Fatal("DB:", err)
	}
	if err := database.AutoMigrate(db); err != nil {
		log.Fatal("Migrate:", err)
	}

	// Hash admin password and seed
	seedAdmin(db, cfg)
	database.SeedDefaults(db, cfg)

	rdb := database.ConnectRedis(cfg)

	// Services
	emailSvc := email.NewSender(db)
	siemFwd := siem.NewForwarder(db, rdb)
	tgBot := telegram.NewBot(cfg, db)
	poller := monitoring.NewPoller(db, cfg, siemFwd,
		func(a *models.Alert, sw *models.Switch) { tgBot.Notify(a, sw) },
		func(a *models.Alert, sw *models.Switch) { emailSvc.Notify(a, sw) },
	)

	go siemFwd.StartWorker()
	go poller.Start()
	if cfg.Telegram.Token != "" {
		go tgBot.Start()
	}

	app := fiber.New(fiber.Config{
		AppName: "Eltex Monitor API v1.2",
		ErrorHandler: func(c *fiber.Ctx, err error) error {
			code := fiber.StatusInternalServerError
			if e, ok := err.(*fiber.Error); ok {
				code = e.Code
			}
			return c.Status(code).JSON(fiber.Map{"error": err.Error()})
		},
	})

	app.Use(recover.New())
	app.Use(fiberlog.New(fiberlog.Config{
		Format: "${time} ${method} ${path} ${status} ${latency}\n",
	}))
	app.Use(cors.New(cors.Config{
		AllowOrigins: cfg.Server.CORSOrigins,
		AllowHeaders: "Origin, Content-Type, Accept, Authorization",
		AllowMethods: "GET,POST,PUT,DELETE,PATCH,OPTIONS",
	}))

	h := handlers.New(db, cfg, siemFwd, tgBot, emailSvc, poller)
	go h.Hub.Run()

	setupRoutes(app, h, cfg)

	go func() {
		log.Printf("🚀 Eltex Monitor starting on :%s", cfg.Server.Port)
		if err := app.Listen(":" + cfg.Server.Port); err != nil {
			log.Fatal(err)
		}
	}()

	sig := make(chan os.Signal, 1)
	signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
	<-sig

	log.Println("Shutting down...")
	poller.Stop()
	siemFwd.Stop()
	_ = app.Shutdown()
}

func seedAdmin(db *gorm.DB, cfg *config.Config) {
	var count int64
	db.Model(&models.User{}).Count(&count)
	if count > 0 {
		return
	}
	hash, _ := bcrypt.GenerateFromPassword([]byte(cfg.Admin.Password), 12)
	db.Create(&models.User{
		Username: cfg.Admin.Username,
		Password: string(hash),
		Role:     "admin",
	})
	log.Printf("Admin user created: %s", cfg.Admin.Username)
}

func setupRoutes(app *fiber.App, h *handlers.Handler, cfg *config.Config) {
	api := app.Group("/api/v1")

	// Public
	api.Post("/auth/login", h.Login)
	api.Post("/auth/refresh", h.RefreshToken)

	// Protected
	jwt := api.Use(middleware.JWTAuth(cfg.JWT.Secret))

	jwt.Get("/dashboard", h.GetDashboard)

	// Switches
	sw := jwt.Group("/switches")
	sw.Get("/", h.GetSwitches)
	sw.Post("/", h.CreateSwitch)
	sw.Get("/:id", h.GetSwitch)
	sw.Put("/:id", h.UpdateSwitch)
	sw.Delete("/:id", h.DeleteSwitch)
	sw.Get("/:id/metrics", h.GetSwitchMetrics)
	sw.Get("/:id/ports", h.GetSwitchPorts)
	sw.Post("/:id/poll", h.TriggerPoll)

	// Alerts
	al := jwt.Group("/alerts")
	al.Get("/", h.GetAlerts)
	al.Get("/stats", h.GetAlertStats)
	al.Get("/:id", h.GetAlert)
	al.Post("/:id/ack", h.AcknowledgeAlert)
	al.Post("/:id/resolve", h.ResolveAlert)

	// SIEM
	sm := jwt.Group("/siem")
	sm.Get("/servers", h.GetSIEMServers)
	sm.Post("/servers", h.CreateSIEMServer)
	sm.Get("/servers/:id", h.GetSIEMServer)
	sm.Put("/servers/:id", h.UpdateSIEMServer)
	sm.Delete("/servers/:id", h.DeleteSIEMServer)
	sm.Patch("/servers/:id/toggle", h.ToggleSIEMServer)
	sm.Post("/servers/:id/test", h.TestSIEMServer)
	sm.Get("/logs", h.GetSIEMLogs)
	sm.Get("/filters", h.GetSIEMFilters)
	sm.Put("/filters", h.UpdateSIEMFilters)

	// Telegram
	tg := jwt.Group("/telegram")
	tg.Get("/config", h.GetTelegramConfig)
	tg.Put("/config", h.UpdateTelegramConfig)
	tg.Post("/test", h.TestTelegram)
	tg.Get("/chats", h.GetTelegramChats)
	tg.Put("/chats/:id/filters", h.UpdateChatFilters)

	// Email
	em := jwt.Group("/email")
	em.Get("/config", h.GetEmailConfig)
	em.Put("/config", h.UpdateEmailConfig)
	em.Post("/test", h.TestEmail)

	// Settings
	jwt.Get("/settings", h.GetSettings)
	jwt.Put("/settings", h.UpdateSettings)

	// WebSocket
	app.Get("/ws", middleware.JWTAuthWS(cfg.JWT.Secret), websocket.New(h.WebSocketHandler))
}
