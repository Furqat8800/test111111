'use client';

import { useEffect, useState } from 'react';
import { settingsApi } from '../../services/api';
import { Settings, Save } from 'lucide-react';
import toast from 'react-hot-toast';

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    poll_interval_seconds: 60,
    retention_days: 30,
    timezone: 'UTC',
    alert_deduplicate_min: 5,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    settingsApi.get().then(d => setSettings(p => ({ ...p, ...d }))).catch(() => {});
  }, []);

  const set = (k: string, v: any) => setSettings(p => ({ ...p, [k]: v }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await settingsApi.update(settings);
      toast.success('Sozlamalar saqlandi');
    } catch { toast.error('Xatolik'); }
    finally { setSaving(false); }
  };

  return (
    <div style={{ padding: 24, maxWidth: 640 }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
          <Settings size={20} />
          Tizim Sozlamalari
        </h1>
      </div>

      <div className="card" style={{ padding: 24 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <Field label="SNMP Polling intervali (soniya)" hint="Har qancha sekundda kommutatorlarni tekshirish kerak">
            <input className="input" type="number" min={10} value={settings.poll_interval_seconds}
              onChange={e => set('poll_interval_seconds', +e.target.value)} />
          </Field>

          <Field label="Log saqlash muddati (kun)" hint="Eski loglar va metrikalar bu muddatdan so'ng o'chiriladi">
            <input className="input" type="number" min={1} value={settings.retention_days}
              onChange={e => set('retention_days', +e.target.value)} />
          </Field>

          <Field label="Alert deduplication (daqiqa)" hint="Bir xil alert shu muddat ichida qayta yaratilmaydi">
            <input className="input" type="number" min={1} value={settings.alert_deduplicate_min}
              onChange={e => set('alert_deduplicate_min', +e.target.value)} />
          </Field>

          <Field label="Vaqt mintaqasi">
            <select className="input" value={settings.timezone} onChange={e => set('timezone', e.target.value)}>
              <option value="UTC">UTC</option>
              <option value="Asia/Tashkent">Asia/Tashkent (UTC+5)</option>
              <option value="Europe/Moscow">Europe/Moscow (UTC+3)</option>
            </select>
          </Field>

          <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} onClick={handleSave} disabled={saving}>
            <Save size={14} />
            {saving ? 'Saqlanmoqda...' : 'Saqlash'}
          </button>
        </div>
      </div>

      {/* About */}
      <div className="card" style={{ padding: 20, marginTop: 16 }}>
        <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 600 }}>Tizim haqida</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[
            ['Versiya', 'v1.2.0'],
            ['Backend', 'Go (Fiber)'],
            ['Frontend', 'Next.js + TypeScript'],
            ['Ma\'lumotlar bazasi', 'PostgreSQL / SQLite'],
            ['Queue', 'Redis'],
            ['Protokollar', 'SNMP v1/v2c/v3, Syslog UDP/TCP'],
            ['SIEM Formatlar', 'CEF, JSON, Syslog RFC5424, Syslog-ng'],
          ].map(([k, v]) => (
            <div key={k} style={{ display: 'flex', gap: 12, fontSize: 13 }}>
              <span style={{ color: 'var(--text-muted)', width: 160, flexShrink: 0 }}>{k}</span>
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>{v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4, fontWeight: 500 }}>{label}</label>
      {hint && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, opacity: 0.7 }}>{hint}</div>}
      {children}
    </div>
  );
}
