'use client';

import { useState } from 'react';
import { switchApi } from '../../services/api';
import type { Switch } from '../../types';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';

interface Props {
  data: Switch | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function SwitchModal({ data, onClose, onSaved }: Props) {
  const [form, setForm] = useState({
    name: data?.name ?? '',
    ip: data?.ip ?? '',
    location: data?.location ?? '',
    group_name: data?.group_name ?? '',
    community: data?.community ?? 'public',
    snmp_version: data?.snmp_version ?? '2c',
    snmp_port: data?.snmp_port ?? 161,
    description: data?.description ?? '',
    enabled: data?.enabled ?? true,
    cpu_threshold: data?.cpu_threshold ?? 80,
    ram_threshold: data?.ram_threshold ?? 85,
    temp_threshold: data?.temp_threshold ?? 70,
    traffic_threshold: data?.traffic_threshold ?? 90,
  });
  const [saving, setSaving] = useState(false);

  const set = (k: string, v: any) => setForm(p => ({ ...p, [k]: v }));

  const handleSave = async () => {
    if (!form.name || !form.ip) {
      toast.error('Nom va IP manzil majburiy');
      return;
    }
    setSaving(true);
    try {
      if (data) {
        await switchApi.update(data.id, form);
        toast.success('Kommutator yangilandi');
      } else {
        await switchApi.create(form);
        toast.success('Kommutator qo\'shildi');
      }
      onSaved();
    } catch (e: any) {
      toast.error(e.response?.data?.error ?? 'Xatolik');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: 'rgba(0,0,0,0.7)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1000,
    }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="card" style={{ width: 560, maxHeight: '90vh', overflow: 'auto', padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
            {data ? 'Kommutatorni tahrirlash' : 'Yangi kommutator qo\'shish'}
          </h2>
          <button className="btn btn-ghost" style={{ padding: '4px 8px' }} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Field label="Nom *">
              <input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="SW-CORE-01" />
            </Field>
            <Field label="IP Manzil *">
              <input className="input" value={form.ip} onChange={e => set('ip', e.target.value)} placeholder="10.10.10.1" />
            </Field>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Field label="Lokatsiya">
              <input className="input" value={form.location} onChange={e => set('location', e.target.value)} placeholder="Server xonasi" />
            </Field>
            <Field label="Guruh">
              <input className="input" value={form.group_name} onChange={e => set('group_name', e.target.value)} placeholder="Core / Access / Distribution" />
            </Field>
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 12, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              SNMP Sozlamalari
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
              <Field label="Community">
                <input className="input" value={form.community} onChange={e => set('community', e.target.value)} placeholder="public" />
              </Field>
              <Field label="Versiya">
                <select className="input" value={form.snmp_version} onChange={e => set('snmp_version', e.target.value)}>
                  <option value="1">v1</option>
                  <option value="2c">v2c</option>
                  <option value="3">v3</option>
                </select>
              </Field>
              <Field label="Port">
                <input className="input" type="number" value={form.snmp_port} onChange={e => set('snmp_port', +e.target.value)} />
              </Field>
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 12, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              Threshold Sozlamalari (%)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
              <Field label="CPU">
                <input className="input" type="number" min={1} max={100} value={form.cpu_threshold} onChange={e => set('cpu_threshold', +e.target.value)} />
              </Field>
              <Field label="RAM">
                <input className="input" type="number" min={1} max={100} value={form.ram_threshold} onChange={e => set('ram_threshold', +e.target.value)} />
              </Field>
              <Field label="Harorat (°C)">
                <input className="input" type="number" min={1} value={form.temp_threshold} onChange={e => set('temp_threshold', +e.target.value)} />
              </Field>
              <Field label="Traffic">
                <input className="input" type="number" min={1} max={100} value={form.traffic_threshold} onChange={e => set('traffic_threshold', +e.target.value)} />
              </Field>
            </div>
          </div>

          <Field label="Tavsif">
            <textarea className="input" style={{ height: 64, resize: 'vertical' }} value={form.description} onChange={e => set('description', e.target.value)} placeholder="Ixtiyoriy tavsif..." />
          </Field>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <label className="toggle">
              <input type="checkbox" checked={form.enabled} onChange={e => set('enabled', e.target.checked)} />
              <span className="toggle-slider" />
            </label>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Monitoringni yoqish</span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 20, justifyContent: 'flex-end' }}>
          <button className="btn btn-ghost" onClick={onClose}>Bekor qilish</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saqlanmoqda...' : 'Saqlash'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500 }}>
        {label}
      </label>
      {children}
    </div>
  );
}
