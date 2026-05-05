// Landing Page
// =============
// Public marketing page with hero, problem, solution,
// features, stats, and CTA sections.

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import './LandingPage.css';

/* ── Navbar ────────────────────────────────────────────────── */
function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', handler);
    return () => window.removeEventListener('scroll', handler);
  }, []);

  return (
    <nav className={`landing-nav ${scrolled ? 'scrolled' : ''}`} aria-label="Main navigation">
      <div className="container nav-inner">
        <Link to="/" className="nav-logo" aria-label="AgriAI Home">
          {/* Leaf SVG logo */}
          <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M4 28C4 28 6 16 16 10C22 6 28 4 28 4C28 4 26 10 22 16C18 22 12 26 4 28Z" fill="#1a6b3a"/>
            <path d="M4 28L12 20" stroke="#4caf79" strokeWidth="2" strokeLinecap="round"/>
          </svg>
          AgriAI
        </Link>
        <ul className="nav-links" role="list">
          <li><a href="#features">Features</a></li>
          <li><a href="#solution">How It Works</a></li>
          <li><a href="#stats">About</a></li>
        </ul>
        <div className="nav-actions">
          <Link to="/login" className="btn btn-outline btn-sm" id="nav-login-btn">Login</Link>
          <Link to="/login?mode=signup" className="btn btn-primary btn-sm" id="nav-signup-btn">Get Started</Link>
        </div>
      </div>
    </nav>
  );
}

/* ── Hero ──────────────────────────────────────────────────── */
function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-bg" aria-hidden="true" />
      <div className="hero-orb hero-orb-1" aria-hidden="true" />
      <div className="hero-orb hero-orb-2" aria-hidden="true" />

      <div className="container hero-content">
        {/* Left – Text */}
        <div className="hero-text">
          <div className="hero-eyebrow" aria-label="Platform tag">
            🌿 AI-Powered Smart Farming
          </div>
          <h1 id="hero-title" className="heading-hero hero-title">
            Detect Crop Diseases{' '}
            <em className="gradient-text">Instantly</em>{' '}
            with AI
          </h1>
          <p className="hero-subtitle">
            Upload a photo of your crop and get an AI-powered disease diagnosis,
            treatment recommendations, and connect with a community of farmers —
            all in seconds.
          </p>
          <div className="hero-cta">
            <Link to="/login?mode=signup" className="btn btn-primary btn-lg" id="hero-get-started-btn">
              🚀 Get Started Free
            </Link>
            <Link to="/login" className="btn btn-outline btn-lg" id="hero-login-btn">
              Login
            </Link>
          </div>
          <div className="hero-stats" role="list" aria-label="Platform statistics">
            {[
              { num: '50K+', label: 'Farmers Helped' },
              { num: '200K+', label: 'Crops Analysed' },
              { num: '98%',  label: 'Accuracy Rate' },
            ].map((s) => (
              <div key={s.label} className="hero-stat" role="listitem">
                <div className="hero-stat-num">{s.num}</div>
                <div className="hero-stat-label">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right – Visual */}
        <div className="hero-visual" aria-hidden="true">
          <div className="hero-card-stack">
            {/* Main result card */}
            <div className="hero-main-card">
              <div className="hero-card-img">🌿</div>
              <div className="hero-card-body">
                <div className="hero-card-tag">🔴 Disease Detected</div>
                <div className="hero-card-title">Late Blight (Phytophthora)</div>
                <div className="hero-card-sub">Confidence: 94.2% · Severity: High</div>
              </div>
            </div>
            {/* Floating accent cards */}
            <div className="hero-float-card hero-float-card-1">
              <div className="float-icon float-icon-green">🧠</div>
              <span>AI Analysis Complete</span>
            </div>
            <div className="hero-float-card hero-float-card-2">
              <div className="float-icon float-icon-gold">💊</div>
              <span>Treatment Ready</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Problem Section ───────────────────────────────────────── */
const PROBLEMS = [
  {
    icon: '🦠',
    title: 'Late Disease Detection',
    desc: 'Farmers often identify crop diseases too late, leading to devastating yield losses and wasted resources.',
  },
  {
    icon: '📚',
    title: 'Lack of Expert Access',
    desc: 'Rural farmers rarely have access to agronomists or plant pathologists who can provide timely guidance.',
  },
  {
    icon: '💸',
    title: 'Economic Losses',
    desc: 'Undetected plant diseases cause billions in crop losses annually, affecting food security worldwide.',
  },
  {
    icon: '🌐',
    title: 'Information Gap',
    desc: 'Isolated farming communities miss out on best practices and peer knowledge that could save their crops.',
  },
];

function ProblemSection() {
  return (
    <section className="section problem-section" id="problem" aria-labelledby="problem-title">
      <div className="container text-center">
        <h2 id="problem-title" className="heading-section">
          The Challenges Farmers Face
        </h2>
        <p className="text-muted text-lg" style={{ marginTop: '12px', maxWidth: 560, margin: '12px auto 0' }}>
          Millions of farmers struggle with these problems every growing season.
        </p>
        <div className="problem-grid">
          {PROBLEMS.map((p) => (
            <article key={p.title} className="problem-card">
              <div className="problem-icon" aria-hidden="true">{p.icon}</div>
              <h3>{p.title}</h3>
              <p>{p.desc}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Solution / Flow ───────────────────────────────────────── */
const STEPS = [
  { num: '01', icon: '📸', title: 'Upload Image', desc: 'Take a photo of your affected crop or upload from gallery' },
  { num: '02', icon: '🧠', title: 'AI Analyses', desc: 'Our CNN model processes and identifies the disease pattern' },
  { num: '03', icon: '💊', title: 'Get Treatment', desc: 'Receive instant diagnosis and actionable treatment steps' },
  { num: '04', icon: '👥', title: 'Share & Learn', desc: 'Post results to the farmer community and learn together' },
];

function SolutionSection() {
  return (
    <section className="section solution-section" id="solution" aria-labelledby="solution-title">
      <div className="container text-center">
        <h2 id="solution-title" className="heading-section">How AgriAI Works</h2>
        <p className="text-muted text-lg" style={{ marginTop: '12px', maxWidth: 560, margin: '12px auto 0' }}>
          A simple four-step process from photo to solution.
        </p>
        <div className="flow-steps" role="list">
          {STEPS.map((step, i) => (
            <>
              <div key={step.num} className="flow-step" role="listitem">
                <div className="flow-step-num" aria-hidden="true">{step.num}</div>
                <div className="flow-step-icon" aria-hidden="true">{step.icon}</div>
                <div className="flow-step-title">{step.title}</div>
                <div className="flow-step-desc">{step.desc}</div>
              </div>
              {i < STEPS.length - 1 && (
                <div className="flow-arrow" aria-hidden="true">→</div>
              )}
            </>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Features ──────────────────────────────────────────────── */
const FEATURES = [
  { icon: '🧠', title: 'AI Disease Detection', desc: 'State-of-the-art CNN model identifies 50+ plant diseases from a single image with over 95% accuracy.' },
  { icon: '📱', title: 'Social Farmer Feed', desc: 'Share your crop updates, disease findings, and treatment results in an Instagram-style community feed.' },
  { icon: '🎙️', title: 'Voice Input', desc: 'Hands-free search and post creation using Web Speech API — perfect for farmers in the field.' },
  { icon: '📍', title: 'Region-Based Tips', desc: 'Get location-aware growing advice and alerts about disease outbreaks in your region using Leaflet maps.' },
  { icon: '⚡', title: 'Instant Results', desc: 'AI predictions returned in seconds so you can take action before disease spreads further.' },
  { icon: '🌱', title: 'Treatment Library', desc: 'Curated treatment guides for every detected disease, including organic and chemical options.' },
];

function FeaturesSection() {
  return (
    <section className="section features-section" id="features" aria-labelledby="features-title">
      <div className="container">
        <div className="text-center">
          <h2 id="features-title" className="heading-section">Everything You Need</h2>
          <p className="text-muted text-lg" style={{ marginTop: '12px', maxWidth: 560, margin: '12px auto 0' }}>
            Powerful tools designed for the modern farmer.
          </p>
        </div>
        <div className="features-grid" style={{ marginTop: 'var(--space-2xl)' }}>
          {FEATURES.map((f) => (
            <article key={f.title} className="feature-card">
              <div className="feature-icon-wrap" aria-hidden="true">{f.icon}</div>
              <h3 className="feature-title">{f.title}</h3>
              <p className="feature-desc">{f.desc}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Trust Stats ───────────────────────────────────────────── */
const STATS = [
  { num: '50,000+', label: 'Farmers Registered' },
  { num: '200,000+', label: 'Crops Analysed' },
  { num: '50+', label: 'Disease Types Detected' },
  { num: '98%', label: 'Prediction Accuracy' },
];

function TrustSection() {
  return (
    <section className="section trust-section" id="stats" aria-labelledby="trust-title">
      <div className="container text-center">
        <h2 id="trust-title" className="heading-section" style={{ color: '#fff' }}>
          Trusted by Farmers Worldwide
        </h2>
        <div className="trust-grid" role="list">
          {STATS.map((s) => (
            <div key={s.label} className="trust-stat" role="listitem">
              <div className="trust-stat-num">{s.num}</div>
              <div className="trust-stat-label">{s.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── CTA ───────────────────────────────────────────────────── */
function CTASection() {
  return (
    <section className="section cta-section" aria-labelledby="cta-title">
      <div className="container">
        <div className="cta-inner">
          <h2 id="cta-title" className="heading-section">
            Ready to Protect Your Crops?
          </h2>
          <p className="cta-subtitle">
            Join thousands of farmers using AI to detect diseases early,
            save yields, and share knowledge.
          </p>
          <Link to="/login?mode=signup" className="btn btn-primary btn-lg" id="cta-signup-btn">
            🌿 Start for Free Today
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ── Footer ────────────────────────────────────────────────── */
function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div className="footer-logo">🌿 AgriAI</div>
        <ul className="footer-links" role="list">
          <li><a href="#features">Features</a></li>
          <li><a href="#solution">How It Works</a></li>
          <li><a href="#stats">About</a></li>
          <li><Link to="/login">Login</Link></li>
        </ul>
        <div className="footer-copy">© 2025 AgriAI. All rights reserved.</div>
      </div>
    </footer>
  );
}

/* ── Main Export ───────────────────────────────────────────── */
export default function LandingPage() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <ProblemSection />
        <SolutionSection />
        <FeaturesSection />
        <TrustSection />
        <CTASection />
      </main>
      <Footer />
    </>
  );
}
