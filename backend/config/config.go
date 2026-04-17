package config

import (
	"log"
	"os"
	"strconv"

	"github.com/joho/godotenv"
)

type Config struct {
	Server     ServerConfig
	Database   DatabaseConfig
	Redis      RedisConfig
	JWT        JWTConfig
	Admin      AdminConfig
	Telegram   TelegramConfig
	Email      EmailConfig
	Monitoring MonitoringConfig
	SIEM       SIEMConfig
}

type ServerConfig struct {
	Port        string
	CORSOrigins string
}

type DatabaseConfig struct {
	Host     string
	Port     string
	User     string
	Password string
	Name     string
	SSLMode  string
}

type RedisConfig struct {
	Addr     string
	Password string
	DB       int
}

type JWTConfig struct {
	Secret      string
	ExpireHours int
}

type AdminConfig struct {
	Username string
	Password string
}

type TelegramConfig struct {
	Token   string
	Enabled bool
}

type EmailConfig struct {
	Host     string
	Port     int
	User     string
	Password string
	From     string
	Enabled  bool
}

type MonitoringConfig struct {
	PollIntervalSeconds int
	SNMPCommunity       string
	SNMPVersion         string
	SNMPTimeoutSeconds  int
	SNMPRetries         int
}

type SIEMConfig struct {
	QueueSize              int
	RetryMax               int
	RetryDelaySeconds      int
	FlappingWindowSeconds  int
	FlappingMaxCount       int
}

func Load() *Config {
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found, using environment variables")
	}

	return &Config{
		Server: ServerConfig{
			Port:        getEnv("SERVER_PORT", "8080"),
			CORSOrigins: getEnv("SERVER_CORS_ORIGINS", "http://localhost:3000"),
		},
		Database: DatabaseConfig{
			Host:     getEnv("DB_HOST", "localhost"),
			Port:     getEnv("DB_PORT", "5432"),
			User:     getEnv("DB_USER", "eltex"),
			Password: getEnv("DB_PASSWORD", "secret"),
			Name:     getEnv("DB_NAME", "eltex_monitor"),
			SSLMode:  getEnv("DB_SSLMODE", "disable"),
		},
		Redis: RedisConfig{
			Addr:     getEnv("REDIS_ADDR", "localhost:6379"),
			Password: getEnv("REDIS_PASSWORD", ""),
			DB:       getEnvInt("REDIS_DB", 0),
		},
		JWT: JWTConfig{
			Secret:      getEnv("JWT_SECRET", "changeme-please"),
			ExpireHours: getEnvInt("JWT_EXPIRE_HOURS", 24),
		},
		Admin: AdminConfig{
			Username: getEnv("ADMIN_USERNAME", "admin"),
			Password: getEnv("ADMIN_PASSWORD", "admin123"),
		},
		Telegram: TelegramConfig{
			Token:   getEnv("TELEGRAM_TOKEN", ""),
			Enabled: getEnvBool("TELEGRAM_ENABLED", false),
		},
		Email: EmailConfig{
			Host:     getEnv("SMTP_HOST", "smtp.gmail.com"),
			Port:     getEnvInt("SMTP_PORT", 587),
			User:     getEnv("SMTP_USER", ""),
			Password: getEnv("SMTP_PASSWORD", ""),
			From:     getEnv("SMTP_FROM", "Eltex Monitor <monitor@example.com>"),
			Enabled:  getEnvBool("SMTP_ENABLED", false),
		},
		Monitoring: MonitoringConfig{
			PollIntervalSeconds: getEnvInt("POLL_INTERVAL_SECONDS", 60),
			SNMPCommunity:       getEnv("SNMP_COMMUNITY", "public"),
			SNMPVersion:         getEnv("SNMP_VERSION", "2c"),
			SNMPTimeoutSeconds:  getEnvInt("SNMP_TIMEOUT_SECONDS", 5),
			SNMPRetries:         getEnvInt("SNMP_RETRIES", 2),
		},
		SIEM: SIEMConfig{
			QueueSize:             getEnvInt("SIEM_QUEUE_SIZE", 10000),
			RetryMax:              getEnvInt("SIEM_RETRY_MAX", 3),
			RetryDelaySeconds:     getEnvInt("SIEM_RETRY_DELAY_SECONDS", 5),
			FlappingWindowSeconds: getEnvInt("SIEM_FLAPPING_WINDOW_SECONDS", 60),
			FlappingMaxCount:      getEnvInt("SIEM_FLAPPING_MAX_COUNT", 5),
		},
	}
}

func getEnv(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

func getEnvInt(key string, def int) int {
	if v := os.Getenv(key); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			return n
		}
	}
	return def
}

func getEnvBool(key string, def bool) bool {
	if v := os.Getenv(key); v != "" {
		if b, err := strconv.ParseBool(v); err == nil {
			return b
		}
	}
	return def
}
