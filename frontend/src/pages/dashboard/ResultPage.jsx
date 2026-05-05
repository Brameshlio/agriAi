// AI Result Page
// ===============
// Displays the disease prediction returned from Flask.
// Receives data via React Router location state.

import { useLocation, useNavigate } from 'react-router-dom';
import './ResultPage.css';

// ── Severity config ───────────────────────────────────────────
const SEV_CONFIG = {
  None:   { color: '#4caf79', bg: 'rgba(76,175,121,0.12)',  emoji: '✅', label: 'Healthy' },
  Low:    { color: '#f0c040', bg: 'rgba(240,192,64,0.12)',  emoji: '⚠️', label: 'Low Risk' },
  Medium: { color: '#f07020', bg: 'rgba(240,112,32,0.12)',  emoji: '🔶', label: 'Medium Risk' },
  High:   { color: '#e05050', bg: 'rgba(224,80,80,0.12)',   emoji: '🚨', label: 'High Risk' },
};

// ── Placeholder result for when page is visited directly ──────
const PLACEHOLDER = {
  disease: 'Late Blight (Phytophthora infestans)',
  severity: 'High',
  severity_level: 3,
  confidence: 0.942,
  description: 'Water-soaked lesions that turn brown and necrotic; white mould may appear under leaves.',
  treatments: [
    'Apply mancozeb or metalaxyl-based fungicide immediately',
    'Remove all infected plant material and burn it',
    'Do not compost diseased plant matter',
  ],
  prevention: 'Plant resistant varieties; ensure proper air circulation between plants.',
};

export default function ResultPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const { prediction = PLACEHOLDER, imageUrl, fileName } = location.state || {};
  const sev = SEV_CONFIG[prediction.severity] || SEV_CONFIG.None;
  const confidencePct = Math.round((prediction.confidence || 0) * 100);

  const handleShare = () => {
    navigate('/dashboard/create-post', {
      state: { prediction, imageUrl, fileName },
    });
  };

  return (
    <div className="result-page">
      {/* Back button */}
      <button className="result-back-btn" onClick={() => navigate('/dashboard/upload')} id="result-back-btn">
        ← Back to Upload
      </button>

      <h1 className="result-page-title">AI Analysis Result</h1>

      <div className="result-grid">
        {/* ── Left: Image + confidence ─────────────────────────── */}
        <div className="result-left">
          {imageUrl ? (
            <img src={imageUrl} alt={fileName || 'Scanned crop'} className="result-image" />
          ) : (
            <div className="result-image-placeholder">🌿<br /><span>No image preview</span></div>
          )}

          {/* Confidence meter */}
          <div className="confidence-card">
            <div className="confidence-label">
              <span>AI Confidence</span>
              <span className="confidence-pct" style={{ color: sev.color }}>{confidencePct}%</span>
            </div>
            <div className="confidence-bar-track">
              <div
                className="confidence-bar-fill"
                style={{ width: `${confidencePct}%`, background: sev.color }}
              />
            </div>
            <div className="confidence-note">
              Model: {prediction.model || 'CNN v1'} · {fileName || 'crop image'}
            </div>
          </div>
        </div>

        {/* ── Right: Diagnosis ──────────────────────────────────── */}
        <div className="result-right">
          {/* Severity badge */}
          <div className="sev-banner" style={{ background: sev.bg, borderColor: sev.color + '40' }}>
            <span className="sev-emoji">{sev.emoji}</span>
            <div>
              <div className="sev-label" style={{ color: sev.color }}>{sev.label}</div>
              <div className="sev-text">Severity level</div>
            </div>
          </div>

          {/* Disease name */}
          <div className="result-card">
            <div className="result-card-label">🧬 Detected Disease</div>
            <div className="result-disease-name">{prediction.disease}</div>
            <p className="result-description">{prediction.description}</p>
          </div>

          {/* Treatments */}
          <div className="result-card">
            <div className="result-card-label">💊 Treatment Plan</div>
            <ul className="treatment-list">
              {(prediction.treatments || []).map((t, i) => (
                <li key={i} className="treatment-item">
                  <span className="treatment-num">{i + 1}</span>
                  {t}
                </li>
              ))}
            </ul>
          </div>

          {/* Prevention */}
          {prediction.prevention && (
            <div className="result-card prevention-card">
              <div className="result-card-label">🛡️ Prevention</div>
              <p className="prevention-text">{prediction.prevention}</p>
            </div>
          )}

          {/* Actions */}
          <div className="result-actions">
            <button id="result-scan-again-btn" className="btn btn-ghost btn-sm" onClick={() => navigate('/dashboard/upload')}>
              📸 Scan Another
            </button>
            <button id="result-share-btn" className="btn btn-ghost btn-sm" onClick={handleShare}>
              🔗 Share Result
            </button>
            <button id="result-feed-btn" className="btn btn-primary btn-sm" onClick={() => navigate('/dashboard')}>
              👥 View Feed
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
