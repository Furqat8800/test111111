'use client';

import './globals.css';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Toaster } from 'react-hot-toast';
import {
  LayoutDashboard, Server, Bell, Settings,
  Shield, Mail, Send, Activity, LogOut, Wifi
} from 'lucide-react';

const NAV = [
  { href: '/',           label: 'Dashboard',     icon: LayoutDashboard },
  { href: '/switches',   label: 'Kommutatorlar', icon: Server },
  { href: '/alerts',     label: 'Alertlar',      icon: Bell },
  { href: '/settings/siem',     label: 'SIEM',  icon: Shield },
  { href: '/settings/telegram', label: 'Telegram', icon: Send },
  { href: '/settings/email',    label: 'Email',  icon: Mail },
  { href: '/settings',   label: 'Sozlamalar',    icon: Settings },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz">
      <head>
        <title>Eltex Monitor</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: 'var(--bg-card)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border)',
              fontFamily: 'var(--font-sans)',
              fontSize: '13px',
            },
          }}
        />
        <div style={{ display: 'flex', minHeight: '100vh' }}>
          <Sidebar />
          <main style={{ flex: 1, minWidth: 0, overflowX: 'hidden' }}>
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}

function Sidebar() {
  const pathname = usePathname();

  return (
    <aside style={{
      width: 220,
      minWidth: 220,
      background: 'var(--bg-surface)',
      borderRight: '1px solid var(--border)',
      display: 'flex',
      flexDirection: 'column',
      padding: '0 12px',
      position: 'sticky',
      top: 0,
      height: '100vh',
    }}>
      {/* Logo */}
      <div style={{
        padding: '20px 4px 16px',
        borderBottom: '1px solid var(--border)',
        marginBottom: 12,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
      }}>
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8,
            background: 'linear-gradient(135deg, #1e3a5f, #2563eb)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Wifi size={16} color="#60a5fa" />
          </div>
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
            ELTEX
          </div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-muted)', letterSpacing: '0.1em' }}>
            MONITOR v1.2
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== '/' && pathname.startsWith(href));
          return (
            <Link key={href} href={href} className={`nav-item${active ? ' active' : ''}`}>
              <Icon size={15} />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div style={{ padding: '12px 4px', borderTop: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 6,
            background: 'var(--bg-hover)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 12, fontWeight: 600, color: 'var(--accent-blue)',
          }}>A</div>
          <div>
            <div style={{ fontSize: 12, fontWeight: 500 }}>Admin</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Administrator</div>
          </div>
        </div>
        <button className="nav-item" style={{ width: '100%', background: 'none', border: 'none' }}
          onClick={() => { localStorage.removeItem('token'); window.location.href = '/login'; }}>
          <LogOut size={14} />
          Chiqish
        </button>
      </div>
    </aside>
  );
}
