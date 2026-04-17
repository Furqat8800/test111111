'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { switchApi } from '../../../services/api';
import type { Switch, SwitchMetric, SwitchPort } from '../../../types';
import { ArrowLeft, Play, Cpu, Thermometer, MemoryStick, Activity, ArrowUp, ArrowDown } from 'lucide-react';
import Link from 'next/link';
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from 'recharts';

export default function SwitchDetailPage() {
  const { id } = useParams();
  const [sw, setSw] = useState<Switch | null>(null);
  const [metrics, setMetrics] = useState<SwitchMetric[]>([]);
  const [ports, setPorts] = useState<SwitchPort[]>([]);
  const [tab, setTab] = useState<'overview' | 'ports' | 'metrics'>('overview');

  useEffect(() => {
    if (!id) return;
    // Demo data for preview
    setSw({
      id: Number(id), name: 'SW-CORE-01', ip: '10.10.10.1',
      status: 'online', location: 'Server xonasi', group_name: 'Core',
      community: 'public', snmp_version: '2c', snmp_port: 161,
      last_poll_at: new Date().toISOString(), description: 'Asosiy yadro kommutatori',
      enabled: true, cpu_threshold: 80, ram_threshold: 85, temp_threshold: 70, traffic_threshold: 90,
      created_at: '', updated_at: '',
    });
    const now = Date.now();
    setMetrics(Array.from({ length: 20 }, (_, i) => ({
      id: i, switch_id: Number(id),
      collected_at: new Date(now - (19 - i) * 60000).toISOString(),
      cpu_usage: 20 + Math.random() * 30,
      ram_usage: 45 + Math.random() * 20,
      temperature: 38 + Math.random() * 10,
      fan_status: 'ok', psu_status: 'ok', uptime: 3600 * 24 * 5,
    })));
    setPorts([
      { id: 1, switch_id: Number(id), port_index: 1, port_name: 'Gi0/0/1', description: 'Uplink-to-Router', status: 'up', speed: 1000000000, in_errors: 0, out_errors: 0, crc_errors: 0, in_drops: 0, out_drops: 0, in_traffic: 12500000, out_traffic: 8400000, updated_at: '' },
      { id: 2, switch_id: Number(id), port_index: 2, port_name: 'Gi0/0/2', description: 'Server-1', status: 'up', speed: 1000000000, in_errors: 2, out_errors: 0, crc_errors: 0, in_drops: 0, out_drops: 0, in_traffic: 5200000, out_traffic: 3100000, updated_at: '' },
      { id: 3, switch_id: Number(id), port_index: 3, port_name: 'Gi0/0/3', description: '', status: 'down', speed: 1000000000, in_errors: 0, out_errors: 0, crc_errors: 0, in_drops: 0, out_drops: 0, in_traffic: 0, out_traffic: 0, updated_at: '' },
      { id: 4, switch_id: Number(id), port_index: 4, port_name: 'Gi0/0/4', description: 'SW-ACCESS-01', status: 'up', speed: 1000000000, in_errors: 0, out_errors: 5, crc_errors: 3, in_drops: 1, out_drops: 0, in_traffic: 2100000, out_traffic: 1800000, updated_at: '' },
    ]);
  }, [id]);

  if (!sw) return <div style={{ padding: 40, color: 'var(--text-muted)' }}>Yuklanmoqda...</div>;

  const latest = metrics[metrics.length - 1];
  const chartData = metrics.map(m => ({
    t: new Date(m.collected_at).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }),
    cpu: +m.cpu_usage.toFixed(1),
    ram: +m.ram_usage.toFixed(1),
    temp: +m.temperature.toFixed(1),
  }));

  return (
    <div style={{ padding: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <Link href="/switches" className="btn btn-ghost" style={{ padding: '6px 10px' }}>
          <ArrowLeft size={16} />
        </Link>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>{sw.name}</h1>
            <span className={`badge ${sw.status === 'online' ? 'badge-success' : sw.status === 'offline' ? 'badge-critical' : 'badge-neutral'}`}>
              {sw.status}
            </span>
            {sw.group_name && <span className="badge badge-neutral">{sw.group_name}</span>}
          </div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent-cyan)', marginTop: 4 }}>
            {sw.ip} · {sw.location}
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => switchApi.poll(sw.id)}>
          <Play size={14} />
          Poll qilish
        </button>
      </div>

      {/* Metric cards */}
      {latest && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 20 }}>
          <MetricCard label="CPU" value={latest.cpu_usage} unit="%" threshold={sw.cpu_threshold} icon={<Cpu size={16} />} color="var(--accent-blue)" />
          <MetricCard label="RAM" value={latest.ram_usage} unit="%" threshold={sw.ram_threshold} icon={<MemoryStick size={16} />} color="var(--accent-cyan)" />
          <MetricCard label="Harorat" value={latest.temperature} unit="°C" threshold={sw.temp_threshold} icon={<Thermometer size={16} />} color="var(--accent-orange)" />
          <div className="card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Fan / PSU</span>
              <Activity size={16} color="var(--accent-green)" />
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <span className={`badge ${latest.fan_status === 'ok' ? 'badge-success' : 'badge-critical'}`}>FAN: {latest.fan_status}</span>
              <span className={`badge ${latest.psu_status === 'ok' ? 'badge-success' : 'badge-critical'}`}>PSU: {latest.psu_status}</span>
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>
              Uptime: {Math.floor(latest.uptime / 86400)}d {Math.floor((latest.uptime % 86400) / 3600)}h
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 16, borderBottom: '1px solid var(--border)', paddingBottom: 0 }}>
        {([['overview', 'Umumiy'], ['ports', 'Portlar'], ['metrics', 'Metrikalar']] as const).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            style={{
              padding: '8px 16px', background: 'none', border: 'none',
              borderBottom: tab === k ? '2px solid var(--accent-blue)' : '2px solid transparent',
              color: tab === k ? 'var(--accent-blue)' : 'var(--text-secondary)',
              cursor: 'pointer', fontSize: 13, fontWeight: 500, marginBottom: -1,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 600 }}>CPU / RAM / Harorat (so'nggi 20 ta o'lchov)</h3>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="t" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
              <Tooltip
                contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 6, fontSize: 12 }}
                labelStyle={{ color: 'var(--text-muted)' }}
              />
              <Line type="monotone" dataKey="cpu" stroke="var(--accent-blue)" dot={false} strokeWidth={2} name="CPU %" />
              <Line type="monotone" dataKey="ram" stroke="var(--accent-cyan)" dot={false} strokeWidth={2} name="RAM %" />
              <Line type="monotone" dataKey="temp" stroke="var(--accent-orange)" dot={false} strokeWidth={2} name="Harorat °C" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {tab === 'ports' && (
        <div className="card" style={{ overflow: 'hidden' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Port</th>
                <th>Tavsif</th>
                <th>Holat</th>
                <th>Tezlik</th>
                <th>Traffic kirish</th>
                <th>Traffic chiqish</th>
                <th>Xatolar</th>
              </tr>
            </thead>
            <tbody>
              {ports.map(p => (
                <tr key={p.id}>
                  <td>
                    <code style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{p.port_name}</code>
                  </td>
                  <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{p.description || '—'}</td>
                  <td>
                    <span className={`badge ${p.status === 'up' ? 'badge-success' : 'badge-critical'}`}>
                      {p.status}
                    </span>
                  </td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>
                    {p.speed ? `${(p.speed / 1e9).toFixed(0)} Gbps` : '—'}
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                      <ArrowDown size={10} color="var(--accent-green)" />
                      {formatBytes(p.in_traffic)}/s
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                      <ArrowUp size={10} color="var(--accent-blue)" />
                      {formatBytes(p.out_traffic)}/s
                    </div>
                  </td>
                  <td>
                    {(p.in_errors + p.out_errors + p.crc_errors) > 0 ? (
                      <span className="badge badge-warning">
                        {p.in_errors + p.out_errors + p.crc_errors} xato
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'metrics' && (
        <div className="card" style={{ padding: 20 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Vaqt</th>
                <th>CPU %</th>
                <th>RAM %</th>
                <th>Harorat °C</th>
                <th>Fan</th>
                <th>PSU</th>
              </tr>
            </thead>
            <tbody>
              {[...metrics].reverse().slice(0, 50).map(m => (
                <tr key={m.id}>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>
                    {new Date(m.collected_at).toLocaleString('uz-UZ')}
                  </td>
                  <td><GaugeCell value={m.cpu_usage} threshold={sw.cpu_threshold} /></td>
                  <td><GaugeCell value={m.ram_usage} threshold={sw.ram_threshold} /></td>
                  <td><GaugeCell value={m.temperature} threshold={sw.temp_threshold} unit="°C" /></td>
                  <td><span className={`badge ${m.fan_status === 'ok' ? 'badge-success' : 'badge-critical'}`}>{m.fan_status}</span></td>
                  <td><span className={`badge ${m.psu_status === 'ok' ? 'badge-success' : 'badge-critical'}`}>{m.psu_status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function MetricCard({ label, value, unit, threshold, icon, color }: any) {
  const pct = Math.min((value / threshold) * 100, 100);
  const isHigh = value > threshold;
  return (
    <div className="card" style={{ padding: 16, borderColor: isHigh ? 'rgba(239,68,68,0.3)' : undefined }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{label}</span>
        <div style={{ color: isHigh ? 'var(--accent-red)' : color }}>{icon}</div>
      </div>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 700, color: isHigh ? 'var(--accent-red)' : 'var(--text-primary)' }}>
        {value.toFixed(1)}<span style={{ fontSize: 14, fontWeight: 400, marginLeft: 2 }}>{unit}</span>
      </div>
      <div style={{ marginTop: 10, height: 4, borderRadius: 2, background: 'var(--border)', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: isHigh ? 'var(--accent-red)' : color, transition: 'width 0.5s' }} />
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Chegara: {threshold}{unit}</div>
    </div>
  );
}

function GaugeCell({ value, threshold, unit = '%' }: any) {
  const isHigh = value > threshold;
  return (
    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: isHigh ? 'var(--accent-red)' : 'var(--text-primary)' }}>
      {value.toFixed(1)}{unit}
    </span>
  );
}

function formatBytes(b: number): string {
  if (b > 1e9) return `${(b / 1e9).toFixed(1)} GB`;
  if (b > 1e6) return `${(b / 1e6).toFixed(1)} MB`;
  if (b > 1e3) return `${(b / 1e3).toFixed(1)} KB`;
  return `${b} B`;
}
