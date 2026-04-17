'use client';

import { useEffect, useState } from 'react';
import { switchApi } from '../../services/api';
import type { Switch } from '../../types';
import { Plus, Search, RefreshCw, Server, Wifi, WifiOff, HelpCircle, ChevronRight, Edit2, Trash2, Play } from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';
import SwitchModal from './SwitchModal';

export default function SwitchesPage() {
  const [switches, setSwitches] = useState<Switch[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Switch | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (statusFilter) params.status = statusFilter;
      const data = await switchApi.list(params);
      setSwitches(data);
    } catch {
      // Demo data
      setSwitches([
        { id: 1, name: 'SW-CORE-01', ip: '10.10.10.1', status: 'online', location: 'Server xonasi', group_name: 'Core', cpu_threshold: 80, ram_threshold: 85, temp_threshold: 70, traffic_threshold: 90, enabled: true, community: 'public', snmp_version: '2c', snmp_port: 161, last_poll_at: new Date().toISOString(), description: 'Asosiy kommutator', created_at: '', updated_at: '' },
        { id: 2, name: 'SW-ACCESS-01', ip: '10.10.10.2', status: 'online', location: 'Qavat 1', group_name: 'Access', cpu_threshold: 80, ram_threshold: 85, temp_threshold: 70, traffic_threshold: 90, enabled: true, community: 'public', snmp_version: '2c', snmp_port: 161, last_poll_at: new Date().toISOString(), description: 'Kirish kommutatori', created_at: '', updated_at: '' },
        { id: 3, name: 'SW-ACCESS-02', ip: '10.10.10.3', status: 'offline', location: 'Qavat 2', group_name: 'Access', cpu_threshold: 80, ram_threshold: 85, temp_threshold: 70, traffic_threshold: 90, enabled: true, community: 'public', snmp_version: '2c', snmp_port: 161, last_poll_at: null, description: '', created_at: '', updated_at: '' },
        { id: 4, name: 'SW-DIST-01', ip: '10.10.10.4', status: 'online', location: 'Markaz', group_name: 'Distribution', cpu_threshold: 80, ram_threshold: 85, temp_threshold: 70, traffic_threshold: 90, enabled: true, community: 'public', snmp_version: '2c', snmp_port: 161, last_poll_at: new Date().toISOString(), description: 'Tarqatish kommutatori', created_at: '', updated_at: '' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [statusFilter]);

  const handleDelete = async (id: number) => {
    if (!confirm('Haqiqatan ham o\'chirmoqchimisiz?')) return;
    await switchApi.delete(id);
    toast.success('Kommutator o\'chirildi');
    load();
  };

  const handlePoll = async (id: number) => {
    await switchApi.poll(id);
    toast.success('Polling boshlandi');
  };

  const filtered = switches.filter(sw =>
    sw.name.toLowerCase().includes(search.toLowerCase()) ||
    sw.ip.includes(search) ||
    sw.location?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ padding: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>Kommutatorlar</h1>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            {filtered.length} ta qurilma
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost" onClick={load}>
            <RefreshCw size={14} />
          </button>
          <button className="btn btn-primary" onClick={() => { setEditing(null); setShowModal(true); }}>
            <Plus size={14} />
            Qo'shish
          </button>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        <div style={{ position: 'relative', flex: 1, maxWidth: 320 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            className="input"
            style={{ paddingLeft: 32 }}
            placeholder="Nom, IP yoki lokatsiya..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        {['', 'online', 'offline', 'unknown'].map(s => (
          <button
            key={s}
            className={`btn ${statusFilter === s ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setStatusFilter(s)}
          >
            {s === '' ? 'Barchasi' : s === 'online' ? '🟢 Online' : s === 'offline' ? '🔴 Offline' : '❓ Noma\'lum'}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="card" style={{ overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Yuklanmoqda...</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Holat</th>
                <th>Nom</th>
                <th>IP Manzil</th>
                <th>Lokatsiya</th>
                <th>Guruh</th>
                <th>SNMP</th>
                <th>Oxirgi polling</th>
                <th>Amallar</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(sw => (
                <tr key={sw.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <StatusIcon status={sw.status} />
                    </div>
                  </td>
                  <td>
                    <Link href={`/switches/${sw.id}`} style={{ color: 'var(--text-primary)', textDecoration: 'none', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Server size={13} color="var(--text-muted)" />
                      {sw.name}
                    </Link>
                  </td>
                  <td>
                    <code style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent-cyan)' }}>
                      {sw.ip}
                    </code>
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>{sw.location || '—'}</td>
                  <td>
                    {sw.group_name ? (
                      <span className="badge badge-neutral">{sw.group_name}</span>
                    ) : '—'}
                  </td>
                  <td>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>
                      v{sw.snmp_version} :{sw.snmp_port}
                    </span>
                  </td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>
                    {sw.last_poll_at ? new Date(sw.last_poll_at).toLocaleTimeString('uz-UZ') : '—'}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-ghost" style={{ padding: '4px 8px' }} title="Polling" onClick={() => handlePoll(sw.id)}>
                        <Play size={12} />
                      </button>
                      <button className="btn btn-ghost" style={{ padding: '4px 8px' }} title="Tahrirlash" onClick={() => { setEditing(sw); setShowModal(true); }}>
                        <Edit2 size={12} />
                      </button>
                      <button className="btn btn-danger" style={{ padding: '4px 8px' }} title="O'chirish" onClick={() => handleDelete(sw.id)}>
                        <Trash2 size={12} />
                      </button>
                      <Link href={`/switches/${sw.id}`} className="btn btn-ghost" style={{ padding: '4px 8px' }}>
                        <ChevronRight size={12} />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
                    Kommutatorlar topilmadi
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <SwitchModal
          data={editing}
          onClose={() => setShowModal(false)}
          onSaved={() => { setShowModal(false); load(); }}
        />
      )}
    </div>
  );
}

function StatusIcon({ status }: { status: string }) {
  if (status === 'online') return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span className="status-dot status-online" />
      <span style={{ fontSize: 12, color: 'var(--accent-green)' }}>Online</span>
    </div>
  );
  if (status === 'offline') return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span className="status-dot status-offline" />
      <span style={{ fontSize: 12, color: 'var(--accent-red)' }}>Offline</span>
    </div>
  );
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span className="status-dot status-unknown" />
      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Noma'lum</span>
    </div>
  );
}
