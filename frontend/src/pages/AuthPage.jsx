// Auth Page (Login + Signup)
// ==========================
// Split-panel layout: left visual + right form.
// Reads ?mode=signup from URL to auto-switch to signup tab.

import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import './AuthPage.css';

/* ── Visual Panel ──────────────────────────────────────────── */
function VisualPanel() {
  return (
    <div className="auth-visual" aria-hidden="true">
      <div className="auth-visual-content">
        <div className="auth-visual-logo">🌿</div>
        <h2 className="auth-visual-title">Smart Farming Starts Here</h2>
        <p className="auth-visual-sub">
          Join the AI-powered platform helping farmers detect crop diseases
          early and connect with the farming community.
        </p>
        <div className="auth-visual-features">
          {[
            { icon: '🧠', text: 'AI disease detection in seconds' },
            { icon: '👥', text: 'Community of 50,000+ farmers' },
            { icon: '💊', text: 'Instant treatment recommendations' },
            { icon: '📍', text: 'Location-aware crop insights' },
          ].map((f) => (
            <div key={f.text} className="auth-visual-feature">
              <div className="auth-visual-feature-icon">{f.icon}</div>
              <span>{f.text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Login Form ────────────────────────────────────────────── */
function LoginForm({ onSwitch }) {
  const { login } = useAuth();
  const navigate  = useNavigate();
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) { toast.error('Please fill in all fields'); return; }
    setLoading(true);
    try {
      await login(email, password);
      toast.success('Welcome back! 🌿');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="auth-form-header">
        <h1>Welcome back</h1>
        <p>Sign in to your AgriAI account</p>
      </div>
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-form-group">
          <label htmlFor="login-email">Email address</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon">✉️</span>
            <input
              id="login-email"
              type="email"
              className="input-field"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>
        </div>
        <div className="auth-form-group">
          <label htmlFor="login-password">Password</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon">🔒</span>
            <input
              id="login-password"
              type="password"
              className="input-field"
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>
        </div>
        <button id="login-submit-btn" className="auth-submit-btn" type="submit" disabled={loading}>
          {loading ? <><span className="spinner" style={{ width: 20, height: 20, borderWidth: 2 }} />Signing in…</> : '→ Sign In'}
        </button>
      </form>
      <div className="auth-switch">
        Don't have an account?{' '}
        <button id="switch-to-signup-btn" onClick={onSwitch}>Create one</button>
      </div>
    </>
  );
}

/* ── Signup Form ───────────────────────────────────────────── */
function SignupForm({ onSwitch }) {
  const { signup } = useAuth();
  const navigate   = useNavigate();
  const [name, setName]         = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !email || !password) { toast.error('Please fill in all fields'); return; }
    if (password.length < 6) { toast.error('Password must be at least 6 characters'); return; }
    setLoading(true);
    try {
      await signup(email, password, name);
      toast.success('Account created! Welcome to AgriAI 🌿');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="auth-form-header">
        <h1>Create your account</h1>
        <p>Start protecting your crops with AI today</p>
      </div>
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-form-group">
          <label htmlFor="signup-name">Full name</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon">👤</span>
            <input
              id="signup-name"
              type="text"
              className="input-field"
              placeholder="Your full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              required
            />
          </div>
        </div>
        <div className="auth-form-group">
          <label htmlFor="signup-email">Email address</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon">✉️</span>
            <input
              id="signup-email"
              type="email"
              className="input-field"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>
        </div>
        <div className="auth-form-group">
          <label htmlFor="signup-password">Password</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon">🔒</span>
            <input
              id="signup-password"
              type="password"
              className="input-field"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </div>
        </div>
        <button id="signup-submit-btn" className="auth-submit-btn" type="submit" disabled={loading}>
          {loading ? <><span className="spinner" style={{ width: 20, height: 20, borderWidth: 2 }} />Creating account…</> : '🌿 Create Account'}
        </button>
      </form>
      <div className="auth-switch">
        Already have an account?{' '}
        <button id="switch-to-login-btn" onClick={onSwitch}>Sign in</button>
      </div>
    </>
  );
}

/* ── Main Export ───────────────────────────────────────────── */
export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState(searchParams.get('mode') === 'signup' ? 'signup' : 'login');

  // Keep URL param in sync
  useEffect(() => {
    setMode(searchParams.get('mode') === 'signup' ? 'signup' : 'login');
  }, [searchParams]);

  return (
    <div className="auth-page">
      <VisualPanel />
      <div className="auth-form-panel">
        <div className="auth-form-wrap">
          <Link to="/" className="auth-back">← Back to home</Link>

          {/* Tab switcher */}
          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              id="tab-login"
              role="tab"
              aria-selected={mode === 'login'}
              className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
              onClick={() => setMode('login')}
            >
              Login
            </button>
            <button
              id="tab-signup"
              role="tab"
              aria-selected={mode === 'signup'}
              className={`auth-tab ${mode === 'signup' ? 'active' : ''}`}
              onClick={() => setMode('signup')}
            >
              Sign Up
            </button>
          </div>

          {mode === 'login'
            ? <LoginForm  onSwitch={() => setMode('signup')} />
            : <SignupForm onSwitch={() => setMode('login')} />
          }
        </div>
      </div>
    </div>
  );
}
