// ─── Switch ───────────────────────────────────────────────────────────────────

export interface Switch {
  id: number;
  name: string;
  ip: string;
  location: string;
  group_name: string;
  community: string;
  snmp_version: string;
  snmp_port: number;
  status: 'online' | 'offline' | 'unknown';
  last_poll_at: string | null;
  description: string;
  enabled: boolean;
  cpu_threshold: number;
  ram_threshold: number;
  temp_threshold: number;
  traffic_threshold: number;
  created_at: string;
  updated_at: string;
}

export interface SwitchMetric {
  id: number;
  switch_id: number;
  collected_at: string;
  cpu_usage: number;
  ram_usage: number;
  temperature: number;
  fan_status: string;
  psu_status: string;
  uptime: number;
}

export interface SwitchPort {
  id: number;
  switch_id: number;
  port_index: number;
  port_name: string;
  description: string;
  status: 'up' | 'down' | 'testing';
  speed: number;
  in_errors: number;
  out_errors: number;
  crc_errors: number;
  in_drops: number;
  out_drops: number;
  in_traffic: number;
  out_traffic: number;
  updated_at: string;
}

// ─── Alert ───────────────────────────────────────────────────────────────────

export type AlertSeverity = 'info' | 'warning' | 'critical' | 'error';
export type AlertStatus = 'open' | 'acknowledged' | 'resolved';
export type AlertType =
  | 'port_down' | 'port_up'
  | 'device_offline' | 'device_online'
  | 'cpu_high' | 'ram_high' | 'temp_high'
  | 'fan_fault' | 'psu_fault'
  | 'high_traffic' | 'interface_error'
  | 'user_login' | 'config_change' | 'syslog';

export interface Alert {
  id: number;
  switch_id: number | null;
  switch?: Switch;
  type: AlertType;
  severity: AlertSeverity;
  status: AlertStatus;
  title: string;
  description: string;
  value: string;
  threshold: string;
  port_name: string;
  source: string;
  acknowledged_by: number | null;
  acknowledged_at: string | null;
  resolved_at: string | null;
  notified_email: boolean;
  notified_telegram: boolean;
  notified_siem: boolean;
  created_at: string;
  updated_at: string;
}

// ─── SIEM ─────────────────────────────────────────────────────────────────────

export type SIEMProtocol = 'udp' | 'tcp';
export type SIEMFormat = 'syslog' | 'cef' | 'json' | 'syslog_ng';

export interface SIEMServer {
  id: number;
  name: string;
  host: string;
  port: number;
  protocol: SIEMProtocol;
  format: SIEMFormat;
  enabled: boolean;
  description: string;
  is_primary: boolean;
  send_all_alerts: boolean;
  send_critical_only: boolean;
  send_port_events: boolean;
  send_device_events: boolean;
  send_resource_alerts: boolean;
  send_interface_errors: boolean;
  send_high_traffic: boolean;
  send_audit_logs: boolean;
  send_syslog: boolean;
  total_sent: number;
  total_failed: number;
  last_sent_at: string | null;
  created_at: string;
}

export interface SIEMLog {
  id: number;
  siem_server_id: number;
  alert_id: number | null;
  switch_ip: string;
  switch_name: string;
  event_type: AlertType;
  severity: AlertSeverity;
  message: string;
  raw_payload: string;
  status: 'sent' | 'failed' | 'queued';
  retry_count: number;
  sent_at: string | null;
  error: string;
  created_at: string;
}

// ─── Telegram ─────────────────────────────────────────────────────────────────

export interface TelegramChat {
  id: number;
  chat_id: number;
  title: string;
  type: string;
  active: boolean;
  send_all_alerts: boolean;
  send_critical_only: boolean;
  send_port_events: boolean;
  send_device_events: boolean;
  send_resource_alerts: boolean;
  send_interface_errors: boolean;
  send_high_traffic: boolean;
}

// ─── Dashboard ────────────────────────────────────────────────────────────────

export interface DashboardStats {
  switches: {
    total: number;
    online: number;
    offline: number;
    unknown: number;
  };
  alerts: {
    open: number;
    critical: number;
  };
  siem: {
    total_sent: number;
    total_failed: number;
  };
  recent_alerts: Alert[];
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export interface LoginResponse {
  token: string;
  user_id: number;
  username: string;
  role: string;
  expires_in: number;
}
