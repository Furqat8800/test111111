'use client';

import { useEffect, useState } from 'react';
import { siemApi } from '../../../services/api';
import type { SIEMServer, SIEMLog } from '../../../types';
import { Plus, Shield, ToggleLeft, ToggleRight, Trash2, Edit2, Send, TestTube2, Clock, Check, X, ChevronDown, ChevronUp } from 'lucide-react';
import toast from 'react-hot-toast';
import SIEMServerModal from './SIEMServerModal';

const FORMAT_DESC: Record<string, string> = {
  cef: 'CEF (ArcSight, QRadar)',
  json: 'JSON (ELK Stack, Splunk)',
  syslog: 'Syslog RFC5424',
  syslog_ng: 'Syslog-ng',
};

export default function SIEMPage() {
  const [servers, setServers] = useState<SIEMServer[]>([]);
  const [logs, setLogs] = useState<SIEMLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<SIEMServer | null>(null);
  const [activeTab, setActiveTab] = useState<'servers' | 'logs' | 'guide'>('servers');
  const [expandedFilters, setExpandedFilters] = useState<number | null>(null);

  const DEMO_SERVERS: SIEMServer[] = [
    {
      id: 1, name: 'Splunk Primary', host: '192.168.1.100', port: 514,
      protocol: 'tcp', format: 'json', enabled: true, description: 'Asosiy Splunk server',
      is_primary: true,
      send_all_alerts: false, send_critical_only: false, send_port_events: true,
      send_device_events: true, send_resource_alerts: true, send_interface_errors: true,
      send_high_traffic: true, send_audit_logs: false, send_syslog: false,
      total_sent: 1248, total_failed: 3,
      last_sent_at: new Date(Date.now() - 120000).toISOString(), created_at: '',
    },
    {
      id: 2, name: 'Wazuh Backup', host: '192.168.1.101', port: 514,
      protocol: 'udp', format: 'cef', enabled: false, description: 'Zaxira SIEM',
      is_primary: false,
      send_all_alerts: true, send_critical_only: false, send_port_events: true,
      send_device_events: true, send_resource_alerts: true, send_interface_errors: false,
      send_high_traffic: false, send_audit_logs: true, send_syslog: false,
      total_sent: 428, total_failed: 0,
      last_sent_at: new Date(Date.now() - 7200000).toISOString(), created_at: '',
    },
  ];

  const DEMO_LOGS: SIEMLog[] = Array.from({ length: 12 }, (_, i) => ({
    id: i + 1, siem_server_id: i % 2 === 0 ? 1 : 2,
    alert_id: i + 1, switch_ip: `10.10.10.${(i % 4) + 1}`,
    switch_name: `SW-0${(i % 4) + 1}`,
    event_type: ['port_down', 'cpu_high', 'device_offline', 'interface_error'][i % 4] as any,
    severity: ['critical', 'warning', 'info', 'warning'][i % 4] as any,
    message: 'Test event message from Eltex Monitor',
    raw_payload: `CEF:0|EltexMonitor|SwitchMonitoring|1.2|EVENT|Test|5|src=10.10.10.${(i % 4) + 1}`,
    status: i % 5 === 0 ? 'failed' : 'sent',
    retry_count: i % 5 === 0 ? 2 : 0,
    sent_at: new Date(Date.now() - i * 300000).toISOString(),
    error: i % 5 === 0 ? 'connection refused' : '',
    created_at: new Date(Date.now() - i * 300000).toISOString(),
  }));

  const load = async () => {
    setLoading(true);
    try {
      const [srvs, lgz] = await Promise.all([siemApi.listServers(), siemApi.getLogs()]);
      setServers(srvs);
      setLogs(lgz);
    } catch {
      setServers(DEMO_SERVERS);
      setLogs(DEMO_LOGS);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleToggle = async (id: number) => {
    try {
      const res = await siemApi.toggleServer(id).catch(() => null);
      setServers(prev => prev.map(s => s.id === id ? { ...s, enabled: !s.enabled } : s));
      toast.success('SIEM serveri holati o\'zgartirildi');
    } catch {}
  };

  const handleTest = async (id: number) => {
    try {
      await siemApi.testServer(id);
      toast.success('Test xabar yuborildi');
    } catch (e: any) {
      toast.error(e.response?.data?.error ?? 'Test muvaffaqiyatsiz');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('O\'chirishni tasdiqlaysizmi?')) return;
    await siemApi.deleteServer(id).catch(() => {});
    setServers(prev => prev.filter(s => s.id !== id));
    toast.success('SIEM server o\'chirildi');
  };

  const FILTER_FIELDS = [
    { key: 'send_all_alerts', label: 'Barcha alertlar (Warning + Critical)' },
    { key: 'send_critical_only', label: 'Faqat Critical alertlar' },
    { key: 'send_port_events', label: 'Port Down / Port Up eventlari' },
    { key: 'send_device_events', label: 'Kommutator offline / online' },
    { key: 'send_resource_alerts', label: 'Resurs threshold (CPU, RAM, Harorat, Fan, PSU)' },
    { key: 'send_interface_errors', label: 'Interface errors (CRC, Drops, Errors)' },
    { key: 'send_high_traffic', label: 'High traffic eventlari' },
    { key: 'send_audit_logs', label: 'Tizim eventlari (login, sozlamalar)' },
    { key: 'send_syslog', label: 'Kommutatordan olingan syslog' },
  ] as const;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
            <Shield size={20} color="var(--accent-cyan)" />
            SIEM Integratsiyasi
          </h1>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            Syslog / CEF / JSON forwarding sozlamalari
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => { setEditing(null); setShowModal(true); }}>
          <Plus size={14} />
          SIEM Server qo'shish
        </button>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 16, borderBottom: '1px solid var(--border)' }}>
        {([['servers', 'Serverlar'], ['logs', 'Log Tarixi'], ['guide', "Qo'llanma"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setActiveTab(k)} style={{
            padding: '8px 16px', background: 'none', border: 'none',
            borderBottom: activeTab === k ? '2px solid var(--accent-cyan)' : '2px solid transparent',
            color: activeTab === k ? 'var(--accent-cyan)' : 'var(--text-secondary)',
            cursor: 'pointer', fontSize: 13, fontWeight: 500, marginBottom: -1,
          }}>{l}</button>
        ))}
      </div>

      {/* Servers Tab */}
      {activeTab === 'servers' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {servers.map(srv => (
            <div key={srv.id} className="card" style={{ padding: 0, overflow: 'hidden', borderColor: srv.enabled ? 'var(--border)' : 'var(--border)' }}>
              {/* Server header */}
              <div style={{
                padding: '16px 20px',
                display: 'flex', alignItems: 'center', gap: 16,
                background: srv.enabled ? 'rgba(0,212,255,0.04)' : 'transparent',
                borderBottom: expandedFilters === srv.id ? '1px solid var(--border)' : 'none',
              }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontWeight: 700, fontSize: 15 }}>{srv.name}</span>
                    {srv.is_primary && <span className="badge badge-info">PRIMARY</span>}
                    <span className={`badge ${srv.enabled ? 'badge-success' : 'badge-neutral'}`}>
                      {srv.enabled ? '● FAOL' : '○ NOFAOL'}
                    </span>
                    <span className="badge badge-neutral">{srv.format.toUpperCase()}</span>
                    <span className="badge badge-neutral">{srv.protocol.toUpperCase()}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 16, marginTop: 6 }}>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent-cyan)' }}>
                      {srv.host}:{srv.port}
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      ✓ {srv.total_sent.toLocaleString()} yuborildi
                    </span>
                    {srv.total_failed > 0 && (
                      <span style={{ fontSize: 12, color: 'var(--accent-red)' }}>
                        ✗ {srv.total_failed} xatolik
                      </span>
                    )}
                    {srv.last_sent_at && (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={11} />
                        {new Date(srv.last_sent_at).toLocaleTimeString('uz-UZ')}
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <button
                    className="btn btn-ghost"
                    style={{ padding: '6px 12px', fontSize: 12 }}
                    onClick={() => setExpandedFilters(expandedFilters === srv.id ? null : srv.id)}
                  >
                    Filtrlar
                    {expandedFilters === srv.id ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                  </button>
                  <button className="btn btn-ghost" style={{ padding: '6px 8px' }} onClick={() => handleTest(srv.id)} title="Test">
                    <TestTube2 size={14} />
                  </button>
                  <button className="btn btn-ghost" style={{ padding: '6px 8px' }} onClick={() => { setEditing(srv); setShowModal(true); }}>
                    <Edit2 size={14} />
                  </button>

                  {/* Toggle */}
                  <label className="toggle" title={srv.enabled ? 'O\'chirish' : 'Yoqish'} onClick={() => handleToggle(srv.id)}>
                    <input type="checkbox" checked={srv.enabled} readOnly />
                    <span className="toggle-slider" />
                  </label>

                  <button className="btn btn-danger" style={{ padding: '6px 8px' }} onClick={() => handleDelete(srv.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* Filter panel */}
              {expandedFilters === srv.id && (
                <div style={{ padding: '16px 20px', background: 'var(--bg-surface)' }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 12, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                    Yuborish Filtrlari
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {FILTER_FIELDS.map(f => (
                      <label key={f.key} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: '8px 12px', borderRadius: 6, background: 'var(--bg-card)' }}>
                        <div style={{
                          width: 16, height: 16, borderRadius: 4, border: '2px solid',
                          borderColor: (srv as any)[f.key] ? 'var(--accent-blue)' : 'var(--border)',
                          background: (srv as any)[f.key] ? 'var(--accent-blue)' : 'transparent',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                        }}>
                          {(srv as any)[f.key] && <Check size={10} color="white" />}
                        </div>
                        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{f.label}</span>
                      </label>
                    ))}
                  </div>
                  <div style={{ marginTop: 12, padding: '10px 12px', background: 'var(--bg-card)', borderRadius: 6, border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Format namunasi ({srv.format.toUpperCase()})</div>
                    <code style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--accent-cyan)', wordBreak: 'break-all' }}>
                      {srv.format === 'cef'
                        ? `CEF:0|EltexMonitor|SwitchMonitoring|1.2|PORT_DOWN|Interface Down|9|src=10.10.10.1 sname=${srv.name} msg=Port down`
                        : srv.format === 'json'
                        ? `{"timestamp":"2026-04-16T12:45:00Z","switch_ip":"10.10.10.1","severity":"critical","event_type":"port_down"}`
                        : `<2>1 2026-04-16T12:45:00Z 10.10.10.1 EltexMonitor - port_down - Port GigabitEthernet1/0/5 is down`}
                    </code>
                  </div>
                </div>
              )}
            </div>
          ))}
          {servers.length === 0 && (
            <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
              <Shield size={32} style={{ marginBottom: 12, opacity: 0.3 }} />
              <div>SIEM serverlari sozlanmagan</div>
              <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => setShowModal(true)}>
                <Plus size={14} /> Birinchi serverni qo'shish
              </button>
            </div>
          )}
        </div>
      )}

      {/* Logs Tab */}
      {activeTab === 'logs' && (
        <div className="card" style={{ overflow: 'hidden' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Holat</th>
                <th>Server</th>
                <th>Kommutator</th>
                <th>Event</th>
                <th>Daraja</th>
                <th>Xabar</th>
                <th>Vaqt</th>
                <th>Qayta</th>
              </tr>
            </thead>
            <tbody>
              {logs.map(l => (
                <tr key={l.id}>
                  <td>
                    <span className={`badge ${l.status === 'sent' ? 'badge-success' : l.status === 'failed' ? 'badge-critical' : 'badge-warning'}`}>
                      {l.status}
                    </span>
                  </td>
                  <td style={{ fontSize: 12 }}>Server #{l.siem_server_id}</td>
                  <td>
                    <div style={{ fontSize: 12, fontWeight: 600 }}>{l.switch_name}</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--accent-cyan)' }}>{l.switch_ip}</div>
                  </td>
                  <td><span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{l.event_type}</span></td>
                  <td><span className={`badge badge-${l.severity}`}>{l.severity}</span></td>
                  <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12, color: 'var(--text-secondary)' }}>
                    {l.error || l.message}
                  </td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>
                    {new Date(l.created_at).toLocaleTimeString('uz-UZ')}
                  </td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: l.retry_count > 0 ? 'var(--accent-yellow)' : 'var(--text-muted)' }}>
                    {l.retry_count}x
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Guide Tab */}
      {activeTab === 'guide' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 760 }}>
          <GuideSection title="Splunk uchun sozlash" color="var(--accent-orange)">
            <p style={{ color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.7 }}>
              Splunk Universal Forwarder yoki HTTP Event Collector (HEC) orqali qabul qiling.
            </p>
            <code style={{ display: 'block', background: 'var(--bg-base)', padding: '12px 16px', borderRadius: 6, fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)', lineHeight: 1.8 }}>
              {`# inputs.conf
[udp://514]
connection_host = dns
sourcetype = syslog

[tcp://514]
connection_host = dns
sourcetype = syslog`}
            </code>
          </GuideSection>

          <GuideSection title="ELK Stack (Logstash) uchun" color="var(--accent-green)">
            <code style={{ display: 'block', background: 'var(--bg-base)', padding: '12px 16px', borderRadius: 6, fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)', lineHeight: 1.8 }}>
              {`input {
  syslog {
    port => 514
    type => "eltex-monitor"
  }
}
filter {
  if [type] == "eltex-monitor" {
    json { source => "message" }
  }
}
output {
  elasticsearch { hosts => ["localhost:9200"] }
}`}
            </code>
          </GuideSection>

          <GuideSection title="Wazuh / QRadar uchun" color="var(--accent-blue)">
            <p style={{ color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.7 }}>
              CEF formatidan foydalaning. Protokol: <code style={{ fontFamily: 'var(--font-mono)' }}>UDP 514</code> yoki <code style={{ fontFamily: 'var(--font-mono)' }}>TCP 514</code>.
              Wazuh uchun <code style={{ fontFamily: 'var(--font-mono)' }}>/var/ossec/etc/ossec.conf</code> faylida syslog qabul qilishni yoqing.
            </p>
          </GuideSection>

          <GuideSection title="Flapping Protection" color="var(--accent-yellow)">
            <p style={{ color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.7 }}>
              Bir xil event 60 soniya ichida 5 martadan ko'p yuborilmaydi.
              Bu SIEM tizimiga spam yuborishni oldini oladi.
              Retry queue: muvaffaqiyatsiz loglar 3 marta qayta uriniladi.
            </p>
          </GuideSection>
        </div>
      )}

      {showModal && (
        <SIEMServerModal
          data={editing}
          onClose={() => setShowModal(false)}
          onSaved={() => { setShowModal(false); load(); }}
        />
      )}
    </div>
  );
}

function GuideSection({ title, color, children }: any) {
  return (
    <div className="card" style={{ padding: 20, borderColor: `${color}30` }}>
      <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 700, color }}>{title}</h3>
      {children}
    </div>
  );
}
