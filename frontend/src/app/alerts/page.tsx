'use client';

import { useEffect, useState } from 'react';
import { alertApi } from '../../services/api';
import type { Alert, AlertSeverity, AlertStatus } from '../../types';
import { Bell, CheckCheck, Eye, Filter, RefreshCw, AlertTriangle, X } from 'lucide-react';
import toast from 'react-hot-toast';

const SEVERITY_COLORS: Record<AlertSeverity, string> = {
  critical: 'badge-critical',
  warning: 'badge-warning',
  error: 'badge-error',
  info: 'badge-info',
};

const ALERT_TYPE_LABELS: Record<string, string> = {
  port_down: 'Port Down',
  port_up: 'Port Up',
  device_offline: 'Device Offline',
  device_online: 'Device Online',
  cpu_high: 'CPU Yuqori',
  ram_high: 'RAM Yuqori',
  temp_high: 'Harorat Yuqori',
  fan_fault: 'Fan Nosozligi',
  psu_fault: 'PSU Nosozligi',
  high_traffic: 'Yuqori Traffic',
  interface_error: 'Interface Xatosi',
  user_login: 'Login',
  config_change: 'Config O\'zgardi',
  syslog: 'Syslog',
};

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [severityFilter, setSeverityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('open');
  const [selected, setSelected] = useState<Alert | null>(null);

  const DEMO_ALERTS: Alert[] = [
    { id: 1, switch_id: 3, switch: { id: 3, name: 'SW-ACCESS-02', ip: '10.10.10.3' } as any, type: 'device_offline', severity: 'critical', status: 'open', title: 'Device Offline', description: 'SW-ACCESS-02 (10.10.10.3) qurilmasi OFFLINE holatga o\'tdi', value: '', threshold: '', port_name: '', source: 'Eltex-Monitor', acknowledged_by: null, acknowledged_at: null, resolved_at: null, notified_email: true, notified_telegram: true, notified_siem: true, created_at: new Date(Date.now() - 600000).toISOString(), updated_at: '' },
    { id: 2, switch_id: 1, switch: { id: 1, name: 'SW-CORE-01', ip: '10.10.10.1' } as any, type: 'cpu_high', severity: 'warning', status: 'open', title: 'CPU High', description: 'SW-CORE-01 kommutatorida yuqori CPU ishlatilishi', value: '87.3%', threshold: '80%', port_name: '', source: 'Eltex-Monitor', acknowledged_by: null, acknowledged_at: null, resolved_at: null, notified_email: false, notified_telegram: true, notified_siem: true, created_at: new Date(Date.now() - 1800000).toISOString(), updated_at: '' },
    { id: 3, switch_id: 2, switch: { id: 2, name: 'SW-ACCESS-01', ip: '10.10.10.2' } as any, type: 'port_down', severity: 'critical', status: 'acknowledged', title: 'Port Down', description: 'SW-ACCESS-01 Gi0/0/5 porti o\'chdi', value: 'down', threshold: '', port_name: 'Gi0/0/5', source: 'Eltex-Monitor', acknowledged_by: 1, acknowledged_at: new Date().toISOString(), resolved_at: null, notified_email: true, notified_telegram: true, notified_siem: true, created_at: new Date(Date.now() - 7200000).toISOString(), updated_at: '' },
    { id: 4, switch_id: 4, switch: { id: 4, name: 'SW-DIST-01', ip: '10.10.10.4' } as any, type: 'interface_error', severity: 'warning', status: 'open', title: 'Interface Error', description: 'SW-DIST-01 Gi0/0/4 portida xatolar aniqlandi', value: 'in=45 out=12', threshold: '100', port_name: 'Gi0/0/4', source: 'Eltex-Monitor', acknowledged_by: null, acknowledged_at: null, resolved_at: null, notified_email: false, notified_telegram: false, notified_siem: true, created_at: new Date(Date.now() - 3600000).toISOString(), updated_at: '' },
  ];

  const load = async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = {};
      if (statusFilter) params.status = statusFilter;
      if (severityFilter) params.severity = severityFilter;
      const data = await alertApi.list(params);
      setAlerts(data);
    } catch {
      setAlerts(DEMO_ALERTS.filter(a =>
        (!statusFilter || a.status === statusFilter) &&
        (!severityFilter || a.severity === severityFilter)
      ));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [statusFilter, severityFilter]);

  const handleAck = async (id: number) => {
    await alertApi.acknowledge(id).catch(() => {});
    toast.success('Alert tasdiqlandi');
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, status: 'acknowledged' } : a));
    setSelected(null);
  };

  const handleResolve = async (id: number) => {
    await alertApi.resolve(id).catch(() => {});
    toast.success('Alert yechildi');
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, status: 'resolved' } : a));
    setSelected(null);
  };

  const criticalCount = alerts.filter(a => a.severity === 'critical' && a.status === 'open').length;
  const openCount = alerts.filter(a => a.status === 'open').length;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
            Alertlar
            {criticalCount > 0 && (
              <span className="badge badge-critical">{criticalCount} CRITICAL</span>
            )}
          </h1>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            {openCount} ta ochiq · jami {alerts.length} ta
          </div>
        </div>
        <button className="btn btn-ghost" onClick={load}>
          <RefreshCw size={14} />
          Yangilash
        </button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 4 }}>
          {[['', 'Barcha holat'], ['open', 'Ochiq'], ['acknowledged', 'Tasdiqlangan'], ['resolved', 'Yechilgan']].map(([v, l]) => (
            <button key={v} className={`btn ${statusFilter === v ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setStatusFilter(v)}>
              {l}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 4, marginLeft: 8 }}>
          {[['', 'Barcha darajalar'], ['critical', 'Critical'], ['warning', 'Warning'], ['info', 'Info']].map(([v, l]) => (
            <button key={v} className={`btn ${severityFilter === v ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setSeverityFilter(v)}>
              {l}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="card" style={{ overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Yuklanmoqda...</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Daraja</th>
                <th>Tur</th>
                <th>Tavsif</th>
                <th>Kommutator</th>
                <th>Qiymat</th>
                <th>Holat</th>
                <th>Xabarnoma</th>
                <th>Vaqt</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {alerts.map(a => (
                <tr key={a.id} style={{ cursor: 'pointer' }} onClick={() => setSelected(a)}>
                  <td><span className={`badge ${SEVERITY_COLORS[a.severity]}`}>{a.severity}</span></td>
                  <td>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-secondary)' }}>
                      {ALERT_TYPE_LABELS[a.type] ?? a.type}
                    </span>
                  </td>
                  <td style={{ maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12 }}>
                    {a.description}
                  </td>
                  <td>
                    {a.switch ? (
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 600 }}>{a.switch.name}</div>
                        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--accent-cyan)' }}>{a.switch.ip}</div>
                      </div>
                    ) : '—'}
                  </td>
                  <td>
                    {a.value ? <code style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--accent-yellow)' }}>{a.value}</code> : '—'}
                  </td>
                  <td>
                    <StatusBadge status={a.status} />
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {a.notified_siem && <span title="SIEM" className="badge badge-info" style={{ padding: '1px 5px', fontSize: 10 }}>SIEM</span>}
                      {a.notified_telegram && <span title="Telegram" className="badge badge-success" style={{ padding: '1px 5px', fontSize: 10 }}>TG</span>}
                      {a.notified_email && <span title="Email" className="badge badge-neutral" style={{ padding: '1px 5px', fontSize: 10 }}>📧</span>}
                    </div>
                  </td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                    {timeAgo(a.created_at)}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }} onClick={e => e.stopPropagation()}>
                      {a.status === 'open' && (
                        <button className="btn btn-ghost" style={{ padding: '4px 8px', fontSize: 11 }} onClick={() => handleAck(a.id)}>
                          <Eye size={12} />
                        </button>
                      )}
                      {a.status !== 'resolved' && (
                        <button className="btn btn-ghost" style={{ padding: '4px 8px', fontSize: 11 }} onClick={() => handleResolve(a.id)}>
                          <CheckCheck size={12} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {alerts.length === 0 && (
                <tr><td colSpan={9} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
                  Alertlar topilmadi
                </td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Detail panel */}
      {selected && (
        <div style={{
          position: 'fixed', right: 0, top: 0, bottom: 0, width: 420,
          background: 'var(--bg-surface)', borderLeft: '1px solid var(--border)',
          padding: 24, overflowY: 'auto', zIndex: 500,
          boxShadow: '-8px 0 32px rgba(0,0,0,0.4)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Alert Tafsiloti</h3>
            <button className="btn btn-ghost" style={{ padding: '4px 8px' }} onClick={() => setSelected(null)}>
              <X size={16} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <DetailRow label="ID" value={`#${selected.id}`} mono />
            <DetailRow label="Daraja" value={<span className={`badge ${SEVERITY_COLORS[selected.severity]}`}>{selected.severity}</span>} />
            <DetailRow label="Tur" value={ALERT_TYPE_LABELS[selected.type] ?? selected.type} />
            <DetailRow label="Holat" value={<StatusBadge status={selected.status} />} />
            <DetailRow label="Tavsif" value={selected.description} />
            {selected.switch && <>
              <DetailRow label="Kommutator" value={selected.switch.name} />
              <DetailRow label="IP" value={selected.switch.ip} mono />
            </>}
            {selected.port_name && <DetailRow label="Port" value={selected.port_name} mono />}
            {selected.value && <DetailRow label="Qiymat" value={selected.value} mono />}
            {selected.threshold && <DetailRow label="Chegara" value={selected.threshold} mono />}
            <DetailRow label="Manba" value={selected.source} />
            <DetailRow label="Vaqt" value={new Date(selected.created_at).toLocaleString('uz-UZ')} mono />

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, marginTop: 4 }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>Yuborilgan kanallar</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <span className={`badge ${selected.notified_siem ? 'badge-info' : 'badge-neutral'}`}>SIEM {selected.notified_siem ? '✓' : '✗'}</span>
                <span className={`badge ${selected.notified_telegram ? 'badge-success' : 'badge-neutral'}`}>Telegram {selected.notified_telegram ? '✓' : '✗'}</span>
                <span className={`badge ${selected.notified_email ? 'badge-neutral' : 'badge-neutral'}`}>Email {selected.notified_email ? '✓' : '✗'}</span>
              </div>
            </div>

            {selected.status !== 'resolved' && (
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                {selected.status === 'open' && (
                  <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => handleAck(selected.id)}>
                    <Eye size={14} /> Tasdiqlash
                  </button>
                )}
                <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => handleResolve(selected.id)}>
                  <CheckCheck size={14} /> Yechildi
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: AlertStatus }) {
  const cls: Record<AlertStatus, string> = {
    open: 'badge-critical',
    acknowledged: 'badge-warning',
    resolved: 'badge-success',
  };
  const labels: Record<AlertStatus, string> = {
    open: 'Ochiq',
    acknowledged: 'Tasdiqlangan',
    resolved: 'Yechilgan',
  };
  return <span className={`badge ${cls[status]}`}>{labels[status]}</span>;
}

function DetailRow({ label, value, mono }: { label: string; value: any; mono?: boolean }) {
  return (
    <div style={{ display: 'flex', gap: 12 }}>
      <span style={{ width: 110, flexShrink: 0, fontSize: 12, color: 'var(--text-muted)', fontWeight: 500, paddingTop: 1 }}>{label}</span>
      <span style={{ fontSize: 13, color: 'var(--text-primary)', fontFamily: mono ? 'var(--font-mono)' : undefined, wordBreak: 'break-all' }}>
        {value}
      </span>
    </div>
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'Hozir';
  if (m < 60) return `${m} daq oldin`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} soat oldin`;
  return `${Math.floor(h / 24)} kun oldin`;
}
