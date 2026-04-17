'use client';

import { useEffect, useState } from 'react';
import { telegramApi } from '../../../services/api';
import type { TelegramChat } from '../../../types';
import { Send, Save, TestTube2, Check } from 'lucide-react';
import toast from 'react-hot-toast';

const FILTER_FIELDS = [
  { key: 'send_all_alerts', label: 'Barcha alertlar' },
  { key: 'send_critical_only', label: 'Faqat Critical' },
  { key: 'send_port_events', label: 'Port Down/Up' },
  { key: 'send_device_events', label: 'Device Offline/Online' },
  { key: 'send_resource_alerts', label: 'CPU/RAM/Harorat' },
  { key: 'send_interface_errors', label: 'Interface Xatolari' },
  { key: 'send_high_traffic', label: 'Yuqori Traffic' },
] as const;

const DEMO_CHATS: TelegramChat[] = [
  { id: 1, chat_id: -1001234567890, title: 'NOC Monitoring Group', type: 'group', active: true, send_all_alerts: false, send_critical_only: false, send_port_events: true, send_device_events: true, send_resource_alerts: true, send_interface_errors: false, send_high_traffic: false },
  { id: 2, chat_id: 123456789, title: 'Admin Personal', type: 'private', active: true, send_all_alerts: false, send_critical_only: true, send_port_events: true, send_device_events: true, send_resource_alerts: true, send_interface_errors: false, send_high_traffic: false },
];

export default function TelegramPage() {
  const [config, setConfig] = useState({ token: '', enabled: false });
  const [chats, setChats] = useState<TelegramChat[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    telegramApi.getConfig().then(setConfig).catch(() => {});
    telegramApi.getChats().then(setChats).catch(() => setChats(DEMO_CHATS));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await telegramApi.updateConfig(config);
      toast.success('Telegram sozlamalari saqlandi');
    } catch { toast.error('Xatolik'); }
    finally { setSaving(false); }
  };

  const handleTest = async () => {
    try {
      await telegramApi.test();
      toast.success('Test xabar yuborildi');
    } catch { toast.error('Xatolik — bot token tekshiring'); }
  };

  const handleChatFilter = async (chat: TelegramChat, key: string, value: boolean) => {
    const updated = { ...chat, [key]: value };
    setChats(prev => prev.map(c => c.id === chat.id ? updated : c));
    try {
      await telegramApi.updateChatFilters(chat.id, { [key]: value });
    } catch {}
  };

  return (
    <div style={{ padding: 24, maxWidth: 800 }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
          <Send size={20} color="var(--accent-blue)" />
          Telegram Bot Sozlamalari
        </h1>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
          Real-time alert xabarnomalar
        </div>
      </div>

      {/* Token config */}
      <div className="card" style={{ padding: 24, marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 600 }}>Bot Konfiguratsiyasi</h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>Bot Token</label>
            <input
              className="input"
              type="password"
              value={config.token}
              onChange={e => setConfig(p => ({ ...p, token: e.target.value }))}
              placeholder="123456789:AAF..."
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <label className="toggle" onClick={() => setConfig(p => ({ ...p, enabled: !p.enabled }))}>
              <input type="checkbox" checked={config.enabled} readOnly />
              <span className="toggle-slider" />
            </label>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Telegram xabarnomalarini yoqish</span>
          </div>

          <div style={{ padding: '12px 16px', background: 'var(--bg-surface)', borderRadius: 6, border: '1px solid var(--border)', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
            <strong style={{ color: 'var(--text-primary)' }}>Ulanish uchun:</strong><br />
            1. Bot tokeningizni kiriting va saqlang<br />
            2. Telegram da botingizni toping va <code style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>/start</code> yuboring<br />
            3. Chat ro'yxatda paydo bo'ladi — filtrlarni sozlang
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-ghost" onClick={handleTest}>
              <TestTube2 size={14} />
              Test Xabar
            </button>
            <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
              <Save size={14} />
              {saving ? 'Saqlanmoqda...' : 'Saqlash'}
            </button>
          </div>
        </div>
      </div>

      {/* Chats */}
      <div className="card" style={{ padding: 24 }}>
        <h3 style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 600 }}>
          Telegram Chatlar ({chats.length})
        </h3>

        {chats.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
            Hali chatlar yo'q. Botga /start yuboring.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {chats.map(chat => (
              <div key={chat.id} style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
                <div style={{ padding: '12px 16px', background: 'var(--bg-surface)', display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: 8,
                    background: chat.type === 'group' ? 'rgba(59,130,246,0.2)' : 'rgba(16,185,129,0.2)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 16, flexShrink: 0,
                  }}>
                    {chat.type === 'group' ? '👥' : '👤'}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{chat.title}</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>
                      ID: {chat.chat_id} · {chat.type}
                    </div>
                  </div>
                  <label className="toggle">
                    <input type="checkbox" checked={chat.active} onChange={e => handleChatFilter(chat, 'active', e.target.checked)} />
                    <span className="toggle-slider" />
                  </label>
                </div>
                <div style={{ padding: '12px 16px' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Filtrlar
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                    {FILTER_FIELDS.map(f => (
                      <label key={f.key} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', padding: '6px 10px', borderRadius: 5, background: 'var(--bg-surface)' }}>
                        <div style={{
                          width: 14, height: 14, borderRadius: 3,
                          border: `2px solid ${(chat as any)[f.key] ? 'var(--accent-blue)' : 'var(--border)'}`,
                          background: (chat as any)[f.key] ? 'var(--accent-blue)' : 'transparent',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                        }} onClick={() => handleChatFilter(chat, f.key, !(chat as any)[f.key])}>
                          {(chat as any)[f.key] && <Check size={9} color="white" />}
                        </div>
                        <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{f.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
