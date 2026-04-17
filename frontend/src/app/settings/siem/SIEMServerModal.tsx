'use client';

import { useState } from 'react';
import { siemApi } from '../../../services/api';
import type { SIEMServer, SIEMProtocol, SIEMFormat } from '../../../types';
import { X, Check } from 'lucide-react';
import toast from 'react-hot-toast';

interface Props {
  data: SIEMServer | null;
  onClose: () => void;
  onSaved: () => void;
}

const FILTER_FIELDS = [
  { key: 'send_all_alerts', label: 'Barcha alertlar (Warning + Critical)', desc: 'Monitoring tizimi yaratgan barcha threshold alertlari' },
  { key: 'send_critical_only', label: 'Faqat Critical alertlar', desc: 'Yuqori darajadagi nosozliklar' },
  { key: 'send_port_events', label: 'Port Down / Port Up', desc: 'Interfeys holati o\'zgarishi' },
  { key: 'send_device_events', label: 'Kommutator offline / online', desc: 'Qurilma aloqasi uzilishi/tiklanishi' },
  { key: 'send_resource_alerts', label: 'Resurs threshold', desc: 'CPU, RAM, Harorat, Fan, PSU' },
  { key: 'send_interface_errors', label: 'Interface errors', desc: 'CRC, Drops, Errors' },
  { key: 'send_high_traffic', label: 'High traffic', desc: 'Yuqori yuklamali eventlar' },
  { key: 'send_audit_logs', label: 'Audit loglari', desc: 'Foydalanuvchi login, sozlamalar o\'zgarishi' },
  { key: 'send_syslog', label: 'Kommutator syslogi', desc: 'Eltex kommutatorlarining o\'z loglari' },
] as const;

export default function SIEMServerModal({ data, onClose, onSaved }: Props) {
  const [form, setForm] = useState({
    name: data?.name ?? '',
    host: data?.host ?? '',
    port: data?.port ?? 514,
    protocol: data?.protocol ?? 'udp' as SIEMProtocol,
    format: data?.format ?? 'cef' as SIEMFormat,
    enabled: data?.enabled ?? true,
    is_primary: data?.is_primary ?? false,
    description: data?.description ?? '',
    send_all_alerts: data?.send_all_alerts ?? true,
    send_critical_only: data?.send_critical_only ?? false,
    send_port_events: data?.send_port_events ?? true,
    send_device_events: data?.send_device_events ?? true,
    send_resource_alerts: data?.send_resource_alerts ?? true,
    send_interface_errors: data?.send_interface_errors ?? true,
    send_high_traffic: data?.send_high_traffic ?? true,
    send_audit_logs: data?.send_audit_logs ?? false,
    send_syslog: data?.send_syslog ?? false,
  });
  const [saving, setSaving] = useState(false);

  const set = (k: string, v: any) => setForm(p => ({ ...p, [k]: v }));

  const handleSave = async () => {
    if (!form.name || !form.host) {
      toast.error('Nom va host majburiy');
      return;
    }
    setSaving(true);
    try {
      if (data) {
        await siemApi.updateServer(data.id, form);
        toast.success('SIEM server yangilandi');
      } else {
        await siemApi.createServer(form);
        toast.success('SIEM server qo\'shildi');
      }
      onSaved();
    } catch (e: any) {
      toast.error(e.response?.data?.error ?? 'Xatolik');
    } finally {
      setSaving(false);
    }
  };

  // Format preview
  const preview = form.format === 'cef'
    ? `CEF:0|EltexMonitor|SwitchMonitoring|1.2|PORT_DOWN|Interface Down|9|src=10.10.10.1 sname=SW-CORE-01 dvc=Gi1/0/5 msg=Port down time=2026-04-16T12:45:00Z`
    : form.format === 'json'
    ? `{"timestamp":"2026-04-16T12:45:00Z","source":"Eltex-Monitor","switch_ip":"10.10.10.1","switch_name":"SW-CORE-01","event_type":"port_down","severity":"critical","description":"Port GigabitEthernet1/0/5 is down"}`
    : form.format === 'syslog_ng'
    ? `<2>1 2026-04-16T12:45:00Z 10.10.10.1 EltexMonitor - port_down [meta switch_ip="10.10.10.1" severity="critical"] Port down`
    : `<2>1 2026-04-16T12:45:00Z 10.10.10.1 EltexMonitor - - - [port_down] switch=SW-CORE-01 severity=critical msg=Port down`;

  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: 'rgba(0,0,0,0.7)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1000,
    }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="card" style={{ width: 640, maxHeight: '92vh', overflow: 'auto', padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
            {data ? 'SIEM Serverni tahrirlash' : 'Yangi SIEM Server'}
          </h2>
          <button className="btn btn-ghost" style={{ padding: '4px 8px' }} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* Basic settings */}
        <div style={{ marginBottom: 20 }}>
          <SectionTitle>Asosiy Sozlamalar</SectionTitle>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Field label="Nom *">
              <input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="Splunk Primary" />
            </Field>
            <Field label="Tavsif">
              <input className="input" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Ixtiyoriy" />
            </Field>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: 14, marginTop: 14 }}>
            <Field label="Host / IP *">
              <input className="input" value={form.host} onChange={e => set('host', e.target.value)} placeholder="192.168.1.100" />
            </Field>
            <Field label="Port">
              <input className="input" type="number" value={form.port} onChange={e => set('port', +e.target.value)} />
            </Field>
            <Field label="Protokol">
              <select className="input" value={form.protocol} onChange={e => set('protocol', e.target.value)}>
                <option value="udp">UDP</option>
                <option value="tcp">TCP</option>
              </select>
            </Field>
            <Field label="Format">
              <select className="input" value={form.format} onChange={e => set('format', e.target.value)}>
                <option value="cef">CEF</option>
                <option value="json">JSON</option>
                <option value="syslog">Syslog</option>
                <option value="syslog_ng">Syslog-ng</option>
              </select>
            </Field>
          </div>
          <div style={{ display: 'flex', gap: 24, marginTop: 14 }}>
            <Toggle label="Serverga yuborishni yoqish" checked={form.enabled} onChange={v => set('enabled', v)} />
            <Toggle label="Asosiy (Primary) server" checked={form.is_primary} onChange={v => set('is_primary', v)} />
          </div>
        </div>

        {/* Format preview */}
        <div style={{ marginBottom: 20 }}>
          <SectionTitle>Format Namunasi</SectionTitle>
          <div style={{ background: 'var(--bg-base)', borderRadius: 6, padding: '10px 14px', border: '1px solid var(--border)' }}>
            <code style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--accent-cyan)', wordBreak: 'break-all', lineHeight: 1.6 }}>
              {preview}
            </code>
          </div>
        </div>

        {/* Filters */}
        <div style={{ marginBottom: 20 }}>
          <SectionTitle>Yuborish Filtrlari</SectionTitle>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
            Qaysi event/log turlarini ushbu serverga yuborish kerakligini tanlang:
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {FILTER_FIELDS.map(f => (
              <label key={f.key} style={{
                display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer',
                padding: '10px 14px', borderRadius: 6, background: 'var(--bg-surface)',
                border: `1px solid ${(form as any)[f.key] ? 'var(--accent-blue)40' : 'var(--border)'}`,
                transition: 'all 0.15s',
              }}>
                <div style={{
                  width: 18, height: 18, borderRadius: 4, border: '2px solid',
                  borderColor: (form as any)[f.key] ? 'var(--accent-blue)' : 'var(--border)',
                  background: (form as any)[f.key] ? 'var(--accent-blue)' : 'transparent',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0, marginTop: 1,
                  transition: 'all 0.15s',
                }} onClick={() => set(f.key, !(form as any)[f.key])}>
                  {(form as any)[f.key] && <Check size={11} color="white" />}
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>{f.label}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{f.desc}</div>
                </div>
              </label>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button className="btn btn-ghost" onClick={onClose}>Bekor qilish</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saqlanmoqda...' : 'Saqlash'}
          </button>
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      fontSize: 11, fontWeight: 600, color: 'var(--text-muted)',
      letterSpacing: '0.08em', textTransform: 'uppercase',
      marginBottom: 12, paddingBottom: 8,
      borderBottom: '1px solid var(--border)',
    }}>{children}</div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500 }}>{label}</label>
      {children}
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <label className="toggle" onClick={() => onChange(!checked)}>
        <input type="checkbox" checked={checked} readOnly />
        <span className="toggle-slider" />
      </label>
      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{label}</span>
    </div>
  );
}
