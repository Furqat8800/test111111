package database

import (
	"context"
	"fmt"
	"log"

	"eltex-monitor/config"
	"eltex-monitor/models"

	"github.com/redis/go-redis/v9"
	"gorm.io/driver/postgres"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func Connect(cfg *config.Config) (*gorm.DB, error) {
	var dialector gorm.Dialector

	if cfg.Database.Host == "" || cfg.Database.Host == "sqlite" {
		// Fallback to SQLite for development
		dialector = sqlite.Open("eltex_monitor.db")
		log.Println("Using SQLite database")
	} else {
		dsn := fmt.Sprintf(
			"host=%s port=%s user=%s password=%s dbname=%s sslmode=%s TimeZone=UTC",
			cfg.Database.Host,
			cfg.Database.Port,
			cfg.Database.User,
			cfg.Database.Password,
			cfg.Database.Name,
			cfg.Database.SSLMode,
		)
		dialector = postgres.Open(dsn)
		log.Printf("Connecting to PostgreSQL at %s:%s", cfg.Database.Host, cfg.Database.Port)
	}

	db, err := gorm.Open(dialector, &gorm.Config{
		Logger: logger.Default.LogMode(logger.Warn),
	})
	if err != nil {
		return nil, fmt.Errorf("failed to connect to database: %w", err)
	}

	sqlDB, err := db.DB()
	if err != nil {
		return nil, err
	}
	sqlDB.SetMaxOpenConns(25)
	sqlDB.SetMaxIdleConns(10)

	return db, nil
}

func AutoMigrate(db *gorm.DB) error {
	return db.AutoMigrate(
		&models.User{},
		&models.Switch{},
		&models.SwitchMetric{},
		&models.SwitchPort{},
		&models.Alert{},
		&models.SIEMServer{},
		&models.SIEMLog{},
		&models.TelegramConfig{},
		&models.TelegramChat{},
		&models.EmailConfig{},
		&models.SystemSettings{},
	)
}

func ConnectRedis(cfg *config.Config) *redis.Client {
	rdb := redis.NewClient(&redis.Options{
		Addr:     cfg.Redis.Addr,
		Password: cfg.Redis.Password,
		DB:       cfg.Redis.DB,
	})

	ctx := context.Background()
	if _, err := rdb.Ping(ctx).Result(); err != nil {
		log.Printf("WARNING: Redis not available (%v) — using in-memory queue fallback", err)
		return nil
	}

	log.Println("Redis connected:", cfg.Redis.Addr)
	return rdb
}

// SeedDefaults creates initial admin user and default settings if they don't exist.
func SeedDefaults(db *gorm.DB, cfg *config.Config) error {
	// Default admin user
	var count int64
	db.Model(&models.User{}).Count(&count)
	if count == 0 {
		// Hash password inline (service layer normally does this)
		admin := models.User{
			Username: cfg.Admin.Username,
			Password: cfg.Admin.Password, // will be hashed in handler
			Role:     "admin",
		}
		if err := db.Create(&admin).Error; err != nil {
			return err
		}
		log.Printf("Default admin user created: %s", cfg.Admin.Username)
	}

	// Default system settings
	var settings models.SystemSettings
	if err := db.First(&settings).Error; err != nil {
		db.Create(&models.SystemSettings{
			PollIntervalSeconds: cfg.Monitoring.PollIntervalSeconds,
			RetentionDays:       30,
			TimeZone:            "UTC",
			AlertDeduplicateMin: 5,
		})
	}

	return nil
}
