'use client';

import Link from 'next/link';
import ThemeToggle from './ThemeToggle';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, X, ChevronDown, LogOut, Bell, Mail } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthProvider';

const links = [
  ['Explore', '/jobs'],
  ['Companies', '/companies'],
];

export function Brand({ light = false }) {
  return (
    <Link className={`brand${light ? ' brand-light' : ''}`} href="/" aria-label="RAFA Associates home">
      <svg className="brand-mark" viewBox="0 0 42 48" role="img" aria-hidden="true">
        <path
          d="M8 3c0 12 25 16 25 29 0 6-4 10-10 13M34 3C34 15 9 19 9 32c0 6 4 10 10 13"
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M12 9h18M9 20h24M9 31h24M13 41h16"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          opacity=".82"
        />
        <path d="M5 4h11M27 44h11" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <span>
        RAFA Associates<sup>®</sup>
      </span>
    </Link>
  );
}

function AccountMenu({ onNavigate }) {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event) => {
      if (!wrapRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user)
    return (
      <Link href="/login" className="login-nav" onClick={onNavigate}>
        Log in
      </Link>
    );

  const initial = (user.fullName || user.email || '?').trim().charAt(0).toUpperCase();
  return (
    <div className="account-menu" ref={wrapRef}>
      <button
        className="account-button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen(!open)}
      >
        <span className="account-initial" aria-hidden="true">
          {initial}
        </span>
        <span>{user.fullName?.split(' ')[0] || 'Account'}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div className="account-dropdown" role="menu">
          <span className="account-email">{user.email}</span>
          {['Profile', 'Preferences', 'Messages', 'Alerts', 'Settings'].map((label) => (
            <Link
              key={label}
              role="menuitem"
              href={'/account?view=' + label.toLowerCase()}
              onClick={() => {
                setOpen(false);
                onNavigate?.();
              }}
            >
              {label}
            </Link>
          ))}
          <Link
            role="menuitem"
            href="/saved"
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
          >
            My jobs
          </Link>
          <button
            role="menuitem"
            className="sign-out"
            onClick={async () => {
              setOpen(false);
              onNavigate?.();
              await signOut();
              router.push('/');
            }}
          >
            <LogOut size={14} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export default function SiteHeader() {
  const path = usePathname();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="site-header">
      <div className="header-inner">
        <Brand />
        <button
          className="menu-toggle"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav className={`main-nav${open ? ' nav-open' : ''}`} aria-label="Main navigation">
          {links.map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className={path === href ? 'active' : ''}
              aria-current={path === href ? 'page' : undefined}
              onClick={close}
            >
              {label}
            </Link>
          ))}
          {user && (
            <>
              <Link href="/saved" className="saved-nav" onClick={close}>My jobs</Link>
              <Link href="/account?view=messages" onClick={close} aria-label="Messages" title="Messages">
                <Mail size={20} />
              </Link>
              <Link
                href="/account?view=notifications"
                onClick={close}
                aria-label="Notifications"
                title="Notifications"
              >
                <Bell size={20} />
              </Link>
            </>
          )}
          <AccountMenu onNavigate={close} />
          {!user && (
            <Link href="/signup" className="nav-cta" onClick={close}>
              Join free <span aria-hidden="true">↗</span>
            </Link>
          )}
        </nav>
        <ThemeToggle />
      </div>
    </header>
  );
}
