'use client';

import { useEffect, useState } from 'react';
import { emailApi } from '../../../services/api';
import { Mail, Save, TestTube2 } from 'lucide-react';
import toast from 'react-hot-toast';

export default function EmailPage() {
  const [config, setConfig] = useState({
    smtp_host: '', smtp_port: 587, smtp_user: '', smtp_password: '',
    from_address: '', to_addresses: '', enabled: false,
    send_all_alerts: true, send_critical_only: false,
  });
  const [testTo, setTestTo] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    emailApi.getConfig().then(d => setConfig(c => ({ ...c, ...d }))).catch(() => {});
  }, []);

  const set = (k: string, v: any) => setConfig(p => ({ ...p, [k]: v }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await emailApi.updateConfig(config);
      toast.success('Email sozlamalari saqlandi');
    } catch { toast.error('Xatolik'); }
    finally { setSaving(false); }
  };

  const handleTest = async () => {
    if (!testTo) { toast.error('Test email manzilini kiriting'); return; }
    setTesting(true);
    try {
      await emailApi.test(testTo);
      toast.success('Test email yuborildi');
    } catch { toast.error('Yuborish muvaffaqiyatsiz'); }
    finally { setTesting(false); }
  };

  return (
    <div style={{ padding: 24, maxWidth: 700 }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
          <Mail size={20} color="var(--accent-blue)" />
          Email Xabarnomalar
        </h1>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
          SMTP orqali alert xabarnomalar
        </div>
      </div>

      <div className="card" style={{ padding: 24, marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 600 }}>SMTP Konfiguratsiyasi</h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 14 }}>
            <Field label="SMTP Host">
              <input className="input" value={config.smtp_host} onChange={e => set('smtp_host', e.target.value)} placeholder="smtp.gmail.com" />
            </Field>
            <Field label="Port">
              <input className="input" type="number" value={config.smtp_port} onChange={e => set('smtp_port', +e.target.value)} />
            </Field>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <Field label="Foydalanuvchi (SMTP Login)">
              <input className="input" value={config.smtp_user} onChange={e => set('smtp_user', e.target.value)} placeholder="monitor@example.com" />
            </Field>
            <Field label="Parol">
              <input className="input" type="password" value={config.smtp_password} onChange={e => set('smtp_password', e.target.value)} placeholder="••••••••" />
            </Field>
          </div>

          <Field label="Kimdan (From)">
            <input className="input" value={config.from_address} onChange={e => set('from_address', e.target.value)} placeholder="Eltex Monitor <monitor@example.com>" />
          </Field>

          <Field label="Kimga (To) — vergul bilan ajrating">
            <input className="input" value={config.to_addresses} onChange={e => set('to_addresses', e.target.value)} placeholder="admin@company.uz, noc@company.uz" />
          </Field>

          <div style={{ display: 'flex', gap: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <label className="toggle" onClick={() => set('enabled', !config.enabled)}>
                <input type="checkbox" checked={config.enabled} readOnly />
                <span className="toggle-slider" />
              </label>
              <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Email xabarnomalarni yoqish</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <label className="toggle" onClick={() => set('send_critical_only', !config.send_critical_only)}>
                <input type="checkbox" checked={config.send_critical_only} readOnly />
                <span className="toggle-slider" />
              </label>
              <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Faqat Critical alertlar</span>
            </div>
          </div>

          <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} onClick={handleSave} disabled={saving}>
            <Save size={14} />
            {saving ? 'Saqlanmoqda...' : 'Saqlash'}
          </button>
        </div>
      </div>

      {/* Test */}
      <div className="card" style={{ padding: 24 }}>
        <h3 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 600 }}>Test Email Yuborish</h3>
        <div style={{ display: 'flex', gap: 10 }}>
          <input
            className="input"
            value={testTo}
            onChange={e => setTestTo(e.target.value)}
            placeholder="test@example.com"
            style={{ flex: 1 }}
          />
          <button className="btn btn-ghost" onClick={handleTest} disabled={testing}>
            <TestTube2 size={14} />
            {testing ? 'Yuborilmoqda...' : 'Test'}
          </button>
        </div>
      </div>
    </div>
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
