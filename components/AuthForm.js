'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail, UserRound, X } from 'lucide-react';
import { Brand } from './SiteHeader';
import { createAuthClient } from '@neon/auth/next';

const authClient = createAuthClient();

export default function AuthForm({ mode = 'login' }) {
  const signup = mode === 'signup';
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState('');
  const passwordRules = [
    { label: 'At least 8 characters', valid: password.length >= 8 },
    { label: 'At least one UPPERCASE letter', valid: /[A-Z]/.test(password) },
    { label: 'At least one LOWERCASE letter', valid: /[a-z]/.test(password) },
    { label: 'At least one NUMBER', valid: /[0-9]/.test(password) },
    { label: 'At least one SPECIAL CHARACTER', valid: /[^A-Za-z0-9]/.test(password) },
  ];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // The auth callback redirects here with a reason when confirmation fails.
  useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get('error');
    if (reason === 'confirmation_failed') setError('That confirmation link has expired. Try signing up again or request a reset.');
    else if (reason === 'missing_code') setError('That link was incomplete. Open the newest one from your inbox.');
    else if (reason === 'google_sign_in') setError('Google sign-in could not be completed. Please try again.');
  }, []);

  async function signInWithGoogle() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { origin } = window.location;
      const { error: authError } = await authClient.signIn.social({
        provider: 'google',
        callbackURL: new URL('/auth/google/callback', origin).href,
        errorCallbackURL: new URL('/login?error=google_sign_in', origin).href,
      });
      if (authError) throw authError;
    } catch {
      setError('Google sign-in could not be started. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(event.currentTarget));
    if (signup) {
      const enteredPassword = String(payload.password || '');
      const confirmPassword = String(payload.confirmPassword || '');
      setPassword(enteredPassword);
      const meetsRequirements = enteredPassword.length >= 8
        && enteredPassword.length <= 200
        && /[A-Z]/.test(enteredPassword)
        && /[a-z]/.test(enteredPassword)
        && /[0-9]/.test(enteredPassword)
        && /[^A-Za-z0-9]/.test(enteredPassword);
      if (!meetsRequirements) {
        setError('Please meet all password requirements marked in red.');
        setNotice('');
        return;
      }
      if (enteredPassword !== confirmPassword) {
        setError('Your passwords do not match. Please check both fields.');
        setNotice('');
        return;
      }
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/auth/${signup ? 'signup' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'We couldn’t complete that request. Please try again.');

      if (result.needsConfirmation) {
        setNotice(result.notice || 'Check your email for a confirmation link.');
        return;
      }
      // Load a fresh AuthProvider session after the login response sets the auth cookies.
      // A client-side route transition would retain the pre-login user=null context.
      const destination = !signup && result.user?.role === 'admin' ? '/admin' : '/jobs';
      setNotice(signup ? 'Your account is ready. Taking you to the jobs…' : destination === '/admin' ? 'You’re signed in. Opening the admin panel…' : 'You’re signed in. Taking you to the jobs…');
      window.setTimeout(() => { window.location.assign(destination); }, 650);
    } catch (err) {
      setError(err.message || 'Unable to connect. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="auth-page">
    <section className="auth-art" aria-label="RAFA Associates careers">
      <div className="auth-art-content">
        <Brand light />
        <p className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</p>
        <h1>{signup ? <>Make room<br/>for what’s <em>next.</em></> : <>Find the work<br/>that feels like <em>you.</em></>}</h1>
        <p>{signup ? 'Create a free account to save roles and make your next move with confidence.' : 'A more thoughtful way to discover opportunities built around your skills and ambitions.'}</p>
        <div className="auth-art-mark" aria-hidden="true"><svg viewBox="0 0 180 180"><path d="M30 14c0 46 120 106 120 152M150 14c0 46-120 106-120 152M50 36h80M36 70h108M36 108h108M50 144h80" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round"/></svg></div>
        <span className="auth-art-caption">CAREERS, IN YOUR DNA <i/> FIND YOUR FIT</span>
      </div>
    </section>

    <section className="auth-panel-wrap">
      <div className="auth-mobile-brand"><Brand /></div>
      <div className="auth-panel">
        <p className="eyebrow">{signup ? 'START YOUR NEXT CHAPTER' : 'WELCOME BACK'}</p>
        <h2>{signup ? 'Create your account' : 'Good to see you again.'}</h2>
        <p className="auth-subtitle">{signup ? 'A few details and you’re on your way.' : 'Sign in to pick up where you left off.'}</p>
        <div className="auth-tabs" role="group" aria-label="Account access">
          <Link className={!signup ? 'selected' : ''} aria-current={!signup ? 'page' : undefined} href="/login">Log in</Link>
          <Link className={signup ? 'selected' : ''} aria-current={signup ? 'page' : undefined} href="/signup">Sign up</Link>
        </div>
        <form className="auth-form" onSubmit={submit} noValidate={false}>
          {signup && <label className="auth-field"><span>Full name</span><div><UserRound size={17} aria-hidden="true"/><input name="fullName" type="text" autoComplete="name" placeholder="Your name" minLength={2} maxLength={100} required/></div></label>}
          <label className="auth-field"><span>Email address</span><div><Mail size={17} aria-hidden="true"/><input name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} required/></div></label>
          <label className="auth-field"><span>Password</span><div><LockKeyhole size={17} aria-hidden="true"/><input name="password" type={showPassword ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'} placeholder={signup ? 'Create a strong password' : 'Enter your password'} minLength={signup ? 8 : 1} maxLength={200} required onChange={event => setPassword(event.target.value)}/><button type="button" className="password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>
          {signup && <label className="auth-field"><span>Confirm password</span><div><LockKeyhole size={17} aria-hidden="true"/><input name="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Enter your password again" minLength={8} maxLength={200} required/></div></label>}
          {signup && <div aria-live="polite" style={{ marginTop: '-8px', marginBottom: '16px', display: 'grid', gap: '7px' }}>
            <p style={{ fontSize: '12px', color: 'var(--muted, #6b7280)', margin: '0 0 2px' }}>Password requirements (passwords are case-sensitive):</p>
            {passwordRules.map(rule => <div key={rule.label} style={{ display: 'flex', alignItems: 'center', gap: '8px', color: rule.valid ? '#15803d' : '#dc2626', fontSize: '12px', lineHeight: 1.4 }}>
              {rule.valid ? <Check size={15} strokeWidth={2.5} aria-hidden="true" /> : <X size={15} strokeWidth={2.5} aria-hidden="true" />}
              <span>{rule.label}</span>
            </div>)}
          </div>}
          {!signup && <Link className="auth-forgot" href="/reset-password">Forgot your password?</Link>}
          {error && <p className="auth-message auth-error" role="alert">{error}</p>}
          {notice && <p className="auth-message auth-success" role="status">{notice}</p>}
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'} <ArrowRight size={17} aria-hidden="true"/></button>
        </form>
        <div className="auth-divider" aria-hidden="true"><span>OR</span></div>
        <button className="button-secondary auth-google" type="button" onClick={signInWithGoogle} disabled={busy}>
          <svg aria-hidden="true" viewBox="0 0 48 48" width="18" height="18">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/>
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.74 7.18l7.73 6C44.43 37.98 46.98 31.86 46.98 24.55Z"/>
            <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19Z"/>
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.14 1.44-4.89 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/>
          </svg>
          Continue with Google
        </button>
        <p className="auth-switch">{signup ? 'Already have an account?' : 'New to RAFA Associates?'} <Link href={signup ? '/login' : '/signup'}>{signup ? 'Log in' : 'Create an account'}</Link></p>
        <p className="auth-terms">{signup ? 'By creating an account, you agree to use RAFA Associates responsibly. Your password is case-sensitive.' : 'Your account is securely protected. Never share your password with anyone.'}</p>
      </div>
    </section>
  </div>;
}
