import React, { useState } from 'react';
import {
  Sparkles,
  Mail,
  Lock,
  User,
  Shield,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Cloud,
  Laptop,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ROLES } from '../data/seedData';

export default function AuthPage() {
  const { registerWithEmail, loginWithEmail, loginWithGoogle, quickDemoLogin, isFirebaseConfigured } =
    useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Administrator');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'register') {
        const u = await registerWithEmail({ fullName, email, password, role });
        showToast(`Welcome aboard, ${u.fullName}! Account created.`, 'success');
      } else {
        const u = await loginWithEmail({ email, password });
        showToast(`Welcome back, ${u.fullName}!`, 'success');
      }
    } catch (err) {
      const msg = err?.message?.replace('Firebase: ', '') || 'Authentication failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    try {
      const u = await loginWithGoogle(role);
      showToast(`Signed in with Google as ${u.fullName}`, 'success');
    } catch (err) {
      const msg = err?.message?.replace('Firebase: ', '') || 'Google sign-in cancelled or failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoRole = (demoRole) => {
    const u = quickDemoLogin(demoRole);
    showToast(`Entered Demo Mode as ${u.fullName} (${u.role})`, 'info');
  };

  return (
    <div className="auth-shell">
      <div className="auth-hero">
        <div className="auth-hero-bg" />
        <div className="auth-hero-content">
          <div className="hero-badge">
            <Sparkles size={15} />
            <span>PulseCRM • Full-Stack Web Prototype</span>
          </div>
          <h1>Manage Every Lead, Deal &amp; Customer in One Unified Workspace.</h1>
          <p>
            Built with React, Firebase Authentication (Email &amp; Google), Cloud Firestore, and
            role-based access control aligned with all 8 CRM SRS modules.
          </p>

          <div className="hero-feature-list">
            {[
              'Lead Capture, Qualification & One-Click Conversion',
              'Interactive Stage-Based Sales Pipeline & Revenue Forecast',
              '360° Customer Profiles with Interaction Timeline',
              'Priority Support Ticketing, KPI Charts & CSV/PDF Reports',
            ].map((feat) => (
              <div key={feat} className="hero-feature-item">
                <CheckCircle2 size={17} />
                <span>{feat}</span>
              </div>
            ))}
          </div>

          <div className="hero-status-bar">
            {isFirebaseConfigured ? <Cloud size={15} /> : <Laptop size={15} />}
            <span>
              {isFirebaseConfigured
                ? 'Connected to Live Firebase Auth & Cloud Firestore'
                : 'Local Demo Mode Active — Connect Firebase anytime in src/firebase/config.js'}
            </span>
          </div>
        </div>
      </div>

      <div className="auth-panel">
        <div className="auth-card animate-fade-up">
          <div className="auth-tabs">
            <button
              type="button"
              className={mode === 'login' ? 'active' : ''}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={mode === 'register' ? 'active' : ''}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Create Account
            </button>
          </div>

          <h2>{mode === 'login' ? 'Welcome back' : 'Create your CRM account'}</h2>
          <p className="auth-sub">
            {mode === 'login'
              ? 'Sign in with Google or your registered email credentials.'
              : 'Register with role-based permissions powered by Firebase Auth.'}
          </p>

          <button
            type="button"
            className="google-btn"
            onClick={handleGoogle}
            disabled={busy}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.65z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.1-6.7-4.93H1.3v3.09A12 12 0 0 0 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.3 14.32A7.2 7.2 0 0 1 4.92 12c0-.81.14-1.59.38-2.32V6.59H1.3A12 12 0 0 0 0 12c0 1.94.46 3.77 1.3 5.41l4-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.59l4 3.09c.94-2.83 3.58-4.93 6.7-4.93z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="auth-divider">
            <span>or continue with email</span>
          </div>

          {error && <div className="form-alert-error">{error}</div>}

          <form onSubmit={handleSubmit} className="auth-form">
            {mode === 'register' && (
              <div className="field-group">
                <label>Full Name</label>
                <div className="input-icon-wrap">
                  <User size={16} />
                  <input
                    type="text"
                    placeholder="e.g., Priyosmit Polley"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}

            <div className="field-group">
              <label>Email Address</label>
              <div className="input-icon-wrap">
                <Mail size={16} />
                <input
                  type="email"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field-group">
              <label>Password</label>
              <div className="input-icon-wrap">
                <Lock size={16} />
                <input
                  type={showPass ? 'text' : 'password'}
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="input-tail-btn"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div className="field-group">
                <label>Assigned Role (RBAC)</label>
                <div className="input-icon-wrap">
                  <Shield size={16} />
                  <select value={role} onChange={(e) => setRole(e.target.value)}>
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <button type="submit" className="btn-primary btn-full" disabled={busy}>
              <span>{busy ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account'}</span>
              <ArrowRight size={17} />
            </button>
          </form>

          {!isFirebaseConfigured && (
            <div className="demo-quick-box">
              <p className="demo-quick-title">Quick 1-Click Role Preview (Local Demo):</p>
              <div className="demo-role-grid">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className="demo-role-chip"
                    onClick={() => handleDemoRole(r)}
                  >
                    {r.replace(' Representative', ' Rep')}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
