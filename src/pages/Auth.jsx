import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api, ApiError } from '../lib/api.js';

const MESSAGES = {
  invalid_email: 'Enter a valid email address.',
  too_many_requests: 'Too many codes requested for this email. Wait about 10 minutes and try again.',
  wrong_code: 'That code is not right. Check it and try again.',
  code_expired: 'That code has expired. Request a new one.',
  too_many_attempts: 'Too many wrong attempts. Request a new code.',
  name_required: 'No account for this email yet. Switch to Sign up and add your name.',
  invalid_input: 'Enter the 6-digit code from your email.',
};
const msg = (e) => (e instanceof ApiError && MESSAGES[e.code]) || 'Something went wrong. Please try again.';
const safeNext = (n, fallback) => (n && /^\/[a-z0-9/_-]*$/i.test(n) && !n.startsWith('//') ? n : fallback);

export default function Auth() {
  const [params, setParams] = useSearchParams();
  const mode = params.get('mode') === 'signup' ? 'signup' : 'signin';
  const nextParam = params.get('next');
  const { user, setUser } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState('form'); // form | code
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [needName, setNeedName] = useState(false); // signed in with an email that has no account yet
  const [cooldown, setCooldown] = useState(0);
  const codeRef = useRef(null);
  const [dev, setDev] = useState({ enabled: false, open: false, key: '', email: 'admin@secretsanta.dev' });
  useEffect(() => { api('/auth/dev').then((d) => setDev((p) => ({ ...p, enabled: d.enabled }))).catch(() => {}); }, []);

  useEffect(() => { if (step === 'code') codeRef.current?.focus(); }, [step]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  if (user) return <Navigate to={safeNext(nextParam, user.role ? '/group' : '/options')} replace />;

  const switchMode = (m) => { setParams({ mode: m, ...(params.get('next') ? { next: params.get('next') } : {}) }); setError(''); setStep('form'); setCode(''); };

  async function sendCode(e) {
    e?.preventDefault();
    setError('');
    if (mode === 'signup' && !name.trim()) return setError('Enter your name.');
    setBusy(true);
    try {
      await api('/auth/request', { method: 'POST', body: { name: name.trim(), email } });
      setStep('code');
      setCooldown(30);
    } catch (err) { setError(msg(err)); } finally { setBusy(false); }
  }

  async function devLogin(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      await api('/auth/dev', { method: 'POST', body: { key: dev.key, email: dev.email } });
      const me = await api('/me');
      setUser(me.user);
      navigate(safeNext(nextParam, me.user.role ? '/group' : '/options'), { replace: true });
    } catch (err) { setError(err.code === 'wrong_key' ? 'Wrong developer key.' : msg(err)); setBusy(false); }
  }

  async function verify(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api('/auth/verify', { method: 'POST', body: { name: name.trim(), email, code } });
      const me = await api('/me'); // full profile (role, address) for smart redirect
      setUser(me.user);
      navigate(safeNext(nextParam, me.user.role ? '/group' : '/options'), { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'name_required') { setNeedName(true); setError('No account for this email yet. Add your name to create one.'); }
      else setError(msg(err));
      setBusy(false);
    }
  }

  const digits = Array.from({ length: 6 }, (_, i) => code[i] || '');
  const activeIdx = Math.min(code.length, 5);

  return (
    <div className="auth-page">
      <div className="auth-pane">
        <Link to="/" className="auth-back"><Icon name="arrow" /> Back to home</Link>
        <div className="auth-form">
          <span className="pill">{step === 'code' ? 'Step 2 of 2' : 'Step 1 of 2'}</span>
          {step === 'form' ? (
            <>
              <h1>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h1>
              <p className="auth-sub">We email you a 6-digit code. No password to remember.</p>
              <div className="auth-tabs" role="tablist" aria-label="Sign in or sign up">
                <button type="button" role="tab" aria-selected={mode === 'signin'} onClick={() => switchMode('signin')}>Sign in</button>
                <button type="button" role="tab" aria-selected={mode === 'signup'} onClick={() => switchMode('signup')}>Sign up</button>
              </div>
              <form onSubmit={sendCode} noValidate>
                {mode === 'signup' && (
                  <div className="field">
                    <label htmlFor="name">Full name</label>
                    <input id="name" autoComplete="name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
                  </div>
                )}
                <div className="field">
                  <label htmlFor="email">Email</label>
                  <input id="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-describedby={error ? 'auth-err' : undefined} required />
                </div>
                {error && <p id="auth-err" className="auth-err" role="alert">{error}</p>}
                <button className="btn btn-primary auth-submit" disabled={busy}>{busy ? 'Sending…' : 'Email me a code'} <Icon name="arrow" /></button>
              </form>
            </>
          ) : (
            <>
              <h1>Check your email</h1>
              <p className="auth-sub">We sent a 6-digit code to <strong>{email}</strong>. It expires in 10 minutes.</p>
              <form onSubmit={verify} noValidate>
                {needName && (
                  <div className="field">
                    <label htmlFor="name2">Full name</label>
                    <input id="name2" autoComplete="name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
                  </div>
                )}
                <div className="field">
                  <label htmlFor="code">Verification code</label>
                  <div className="code-boxes">
                    {digits.map((d, i) => <span key={i} className={'code-box' + (i === activeIdx && !busy ? ' is-active' : '') + (d ? ' is-filled' : '')} aria-hidden="true">{d}</span>)}
                    <input id="code" ref={codeRef} className="code-input" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
                      value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} aria-describedby={error ? 'auth-err' : undefined} />
                  </div>
                </div>
                {error && <p id="auth-err" className="auth-err" role="alert">{error}</p>}
                <button className="btn btn-primary auth-submit" disabled={busy || code.length !== 6 || (needName && !name.trim())}>{busy ? 'Checking…' : 'Verify and continue'} <Icon name="arrow" /></button>
              </form>
              <div className="auth-links">
                <button type="button" className="linkish" disabled={cooldown > 0 || busy} onClick={sendCode}>{cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}</button>
                <button type="button" className="linkish" onClick={() => { setStep('form'); setCode(''); setError(''); }}>Use a different email</button>
              </div>
            </>
          )}
          {dev.enabled && step === 'form' && (
            <div className="dev-box">
              <button type="button" className="linkish" aria-expanded={dev.open} onClick={() => setDev((p) => ({ ...p, open: !p.open }))}>Developer access</button>
              {dev.open && (
                <form onSubmit={devLogin} noValidate>
                  <div className="field"><label htmlFor="dev-email">Dev email</label>
                    <input id="dev-email" value={dev.email} onChange={(e) => setDev((p) => ({ ...p, email: e.target.value }))} /></div>
                  <div className="field"><label htmlFor="dev-key">Developer key</label>
                    <input id="dev-key" type="password" autoComplete="off" value={dev.key} onChange={(e) => setDev((p) => ({ ...p, key: e.target.value }))} /></div>
                  {error && <p className="auth-err" role="alert">{error}</p>}
                  <button className="btn btn-ghost auth-submit" disabled={busy || !dev.key}>Enter as developer</button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
      <aside className="auth-visual" aria-hidden="true">
        <div className="auth-visual-in">
          <Icon name="gift" className="auth-gift" />
          <h2>Every gift starts with a <em>secret</em>.</h2>
          <ul>
            <li><Icon name="shield" /> Your Santa stays hidden until everyone says thanks</li>
            <li><Icon name="wallet" /> Budget-matched wishlists, 3 to 10 items</li>
            <li><Icon name="mail" /> Sign in with a code, no passwords</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
