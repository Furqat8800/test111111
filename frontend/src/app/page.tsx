'use client';

import { useEffect, useState } from 'react';
import { dashboardApi } from '../services/api';
import type { DashboardStats, Alert } from '../types';
import { Server, Bell, Shield, TrendingUp, AlertTriangle, CheckCircle, Activity, RefreshCw } from 'lucide-react';
import Link from 'next/link';

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());

  const load = async () => {
    try {
      const data = await dashboardApi.get();
      setStats(data);
      setLastUpdate(new Date());
    } catch {
      // Demo data if backend not connected
      setStats({
        switches: { total: 12, online: 9, offline: 2, unknown: 1 },
        alerts: { open: 5, critical: 2 },
        siem: { total_sent: 1248, total_failed: 3 },
        recent_alerts: [],
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, []);

  return (
    <div style={{ padding: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
            Dashboard
          </h1>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            ELTEX KOMMUTATORLAR MONITORING TIZIMI
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>
            Yangilandi: {lastUpdate.toLocaleTimeString('uz-UZ')}
          </span>
          <button className="btn btn-ghost" onClick={load} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Yangilash
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 24 }}>
        <StatCard
          title="Jami Kommutatorlar"
          value={stats?.switches.total ?? '—'}
          icon={<Server size={18} />}
          color="var(--accent-blue)"
          sub={`${stats?.switches.online ?? 0} online`}
        />
        <StatCard
          title="Offline"
          value={stats?.switches.offline ?? '—'}
          icon={<AlertTriangle size={18} />}
          color="var(--accent-red)"
          sub="Bog'lanish uzilgan"
          alert={Boolean(stats?.switches.offline)}
        />
        <StatCard
          title="Ochiq Alertlar"
          value={stats?.alerts.open ?? '—'}
          icon={<Bell size={18} />}
          color="var(--accent-yellow)"
          sub={`${stats?.alerts.critical ?? 0} critical`}
          alert={Boolean(stats?.alerts.critical)}
        />
        <StatCard
          title="SIEM Yuborildi"
          value={stats?.siem.total_sent ?? '—'}
          icon={<Shield size={18} />}
          color="var(--accent-cyan)"
          sub={`${stats?.siem.total_failed ?? 0} xatolik`}
        />
      </div>

      {/* Two columns */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Switch status overview */}
        <div className="card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Kommutatorlar holati</h3>
            <Link href="/switches" style={{ fontSize: 12, color: 'var(--accent-blue)', textDecoration: 'none' }}>
              Barchasi →
            </Link>
          </div>
          <SwitchStatusBar
            online={stats?.switches.online ?? 0}
            offline={stats?.switches.offline ?? 0}
            unknown={stats?.switches.unknown ?? 0}
            total={stats?.switches.total ?? 1}
          />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 16 }}>
            <StatusItem label="Online" value={stats?.switches.online ?? 0} color="var(--accent-green)" />
            <StatusItem label="Offline" value={stats?.switches.offline ?? 0} color="var(--accent-red)" />
            <StatusItem label="Noma'lum" value={stats?.switches.unknown ?? 0} color="var(--text-muted)" />
          </div>
        </div>

        {/* Recent alerts */}
        <div className="card" style={{ padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Oxirgi alertlar</h3>
            <Link href="/alerts" style={{ fontSize: 12, color: 'var(--accent-blue)', textDecoration: 'none' }}>
              Barchasi →
            </Link>
          </div>
          {(stats?.recent_alerts?.length ?? 0) === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 24, color: 'var(--text-muted)' }}>
              <CheckCircle size={24} style={{ marginBottom: 8, color: 'var(--accent-green)' }} />
              <span style={{ fontSize: 13 }}>Ochiq alertlar yo'q</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {stats?.recent_alerts.slice(0, 6).map((a) => (
                <AlertRow key={a.id} alert={a} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* SIEM + Notification channels */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 16 }}>
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Shield size={14} color="var(--accent-cyan)" />
            SIEM Statistikasi
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <MetricBox label="Yuborildi" value={stats?.siem.total_sent ?? 0} color="var(--accent-cyan)" />
            <MetricBox label="Xatolik" value={stats?.siem.total_failed ?? 0} color="var(--accent-red)" />
          </div>
        </div>

        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={14} color="var(--accent-green)" />
            Tizim holati
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <ChannelStatus label="SNMP Monitoring" active={true} />
            <ChannelStatus label="SIEM Forwarding" active={true} />
            <ChannelStatus label="Telegram Bot" active={false} />
            <ChannelStatus label="Email Xabarnomalar" active={false} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({ title, value, icon, color, sub, alert }: any) {
  return (
    <div className="card" style={{
      padding: 20,
      borderColor: alert ? `${color}40` : undefined,
      background: alert ? `${color}08` : undefined,
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
        <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 500 }}>{title}</span>
        <div style={{ color, opacity: 0.8 }}>{icon}</div>
      </div>
      <div style={{ fontSize: 32, fontWeight: 700, fontFamily: 'var(--font-mono)', color: alert ? color : 'var(--text-primary)', lineHeight: 1 }}>
        {value}
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>{sub}</div>
    </div>
  );
}

function SwitchStatusBar({ online, offline, unknown, total }: any) {
  const pct = (n: number) => `${Math.round((n / total) * 100)}%`;
  return (
    <div style={{ height: 8, borderRadius: 4, background: 'var(--border)', overflow: 'hidden', display: 'flex' }}>
      <div style={{ width: pct(online), background: 'var(--accent-green)', transition: 'width 0.5s' }} />
      <div style={{ width: pct(offline), background: 'var(--accent-red)', transition: 'width 0.5s' }} />
      <div style={{ width: pct(unknown), background: 'var(--text-muted)', transition: 'width 0.5s' }} />
    </div>
  );
}

function StatusItem({ label, value, color }: any) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 22, fontWeight: 700, fontFamily: 'var(--font-mono)', color }}>{value}</div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{label}</div>
    </div>
  );
}

function MetricBox({ label, value, color }: any) {
  return (
    <div style={{ background: 'var(--bg-surface)', borderRadius: 6, padding: '12px 16px', border: '1px solid var(--border)' }}>
      <div style={{ fontSize: 24, fontWeight: 700, fontFamily: 'var(--font-mono)', color }}>{value.toLocaleString()}</div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{label}</div>
    </div>
  );
}

function ChannelStatus({ label, active }: { label: string; active: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{label}</span>
      <span className={`badge ${active ? 'badge-success' : 'badge-neutral'}`}>
        {active ? '● FAOL' : '○ NOFAOL'}
      </span>
    </div>
  );
}

function AlertRow({ alert }: { alert: Alert }) {
  const severityColor: Record<string, string> = {
    critical: 'var(--accent-red)',
    warning: 'var(--accent-yellow)',
    error: 'var(--accent-orange)',
    info: 'var(--accent-blue)',
  };
  const color = severityColor[alert.severity] ?? 'var(--text-muted)';

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px',
      borderRadius: 6, background: 'var(--bg-surface)',
    }}>
      <div style={{ width: 6, height: 6, borderRadius: '50%', background: color, flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {alert.description}
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
          {alert.switch?.name ?? 'Unknown'} · {new Date(alert.created_at).toLocaleTimeString('uz-UZ')}
        </div>
      </div>
      <span className={`badge badge-${alert.severity}`}>{alert.severity}</span>
    </div>
  );
}
