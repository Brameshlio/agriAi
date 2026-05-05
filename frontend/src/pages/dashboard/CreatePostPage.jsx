// Create Post Page — Social Feed Composer
// =========================================
// Pre-filled from AI result data passed via router state.
// Lets the farmer add a caption, verify with community, then post.

import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import L from 'leaflet';
import { db } from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import { compressImage } from '../../utils/imageCompression';
import api from '../../services/api';
import toast from 'react-hot-toast';
import 'leaflet/dist/leaflet.css';
import './CreatePostPage.css';

// Fix Leaflet default icon paths
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl:       'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl:     'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// ── Severity colours ──────────────────────────────────────────
const SEV_COLOR = {
  None:   { color: '#4caf79', bg: 'rgba(76,175,121,0.15)' },
  Low:    { color: '#f0c040', bg: 'rgba(240,192,64,0.15)' },
  Medium: { color: '#f07020', bg: 'rgba(240,112,32,0.15)' },
  High:   { color: '#e05050', bg: 'rgba(224,80,80,0.15)'  },
};

export default function CreatePostPage() {
  const location  = useLocation();
  const navigate  = useNavigate();
  const { currentUser } = useAuth();

  // Data passed from ResultPage via navigate state
  const {
    prediction = {},
    imageUrl   = null,
    fileName   = 'crop.jpg',
  } = location.state || {};

  // Form state
  const [description, setDescription] = useState('');
  const [tags,        setTags]         = useState(prediction.disease ? prediction.disease.toLowerCase().replace(/[^a-z0-9]/g, '') : '');
  const [askVerify,   setAskVerify]    = useState(true);
  const [posting,     setPosting]      = useState(false);
  
  // Media state
  const [mediaFile,   setMediaFile]    = useState(null);
  const [mediaPreview,setMediaPreview] = useState(imageUrl || null);
  const [mediaType,   setMediaType]    = useState(imageUrl ? 'image' : null);

  const handleMediaChange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      const isVideo = file.type.startsWith('video/');
      const processedFile = isVideo ? file : await compressImage(file, 512, 0.7);
      
      setMediaFile(processedFile);
      setMediaType(isVideo ? 'video' : 'image');
      setMediaPreview(URL.createObjectURL(processedFile));
    }
  };

  // Location state
  const [locationName, setLocationName] = useState('');
  const [latitude,     setLatitude]     = useState(null);
  const [longitude,    setLongitude]    = useState(null);
  const [locating,     setLocating]     = useState(false);
  const [mapRendered,  setMapRendered]  = useState(true);

  // ── Auto Location ──────────────────────────────────────────
  const fetchLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        setLatitude(lat);
        setLongitude(lon);
        // Reverse geocoding via Nominatim
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`);
          const data = await res.json();
          if (data && data.address) {
            const city = data.address.city || data.address.town || data.address.village || data.address.county;
            const state = data.address.state;
            const country = data.address.country;
            const locParts = [city, state, country].filter(Boolean);
            setLocationName(locParts.join(', '));
          } else {
            setLocationName(`${lat.toFixed(4)}, ${lon.toFixed(4)}`);
          }
        } catch (err) {
          console.error("Reverse geocoding failed", err);
          setLocationName(`${lat.toFixed(4)}, ${lon.toFixed(4)}`);
        }
        setLocating(false);
      },
      (err) => {
        console.warn('Geolocation error:', err.message);
        toast.error('Location access denied or unavailable');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Fetch on mount
  useEffect(() => {
    fetchLocation();
  }, []);

  const sev    = SEV_COLOR[prediction.severity] || SEV_COLOR.None;
  const confPct = Math.round((prediction.confidence || 0) * 100);

  // ── Treatment summary (first 2 items) ──────────────────────
  const treatSummary = (prediction.treatments || []).slice(0, 2).join('; ');

  // ── Submit ─────────────────────────────────────────────────
  const handlePost = async () => {
    if (!description.trim()) {
      toast.error('Please add a description before posting');
      return;
    }
    setPosting(true);

    const tagArr = tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);

    const postData = {
      userId:       currentUser?.uid  || 'anonymous',
      userName:     currentUser?.displayName || 'Farmer',
      userEmail:    currentUser?.email || '',
      mediaUrl:     imageUrl || '', // Will be overwritten if a new file is uploaded
      disease:      prediction.disease      || 'Unknown',
      confidence:   prediction.confidence   || 0,
      severity:     prediction.severity     || 'None',
      description:  description.trim(),
      treatments:   prediction.treatments   || [],
      prevention:   prediction.prevention   || '',
      tags:         tagArr,
      location:     locationName,
      latitude:     latitude,
      longitude:    longitude,
      askCommunity: askVerify,
    };

    let savedFirebase = false;
    let savedFlask    = false;
    let firebasePostId = null;
    let flaskPostId   = null;

    // ── 1. Try Firebase Firestore ─────────────────────────────
    const firebaseConfigured =
      import.meta.env.VITE_FIREBASE_API_KEY &&
      import.meta.env.VITE_FIREBASE_API_KEY !== 'your_firebase_api_key';

    if (firebaseConfigured && !currentUser?.uid?.startsWith('mock-')) {
      try {
        let finalMediaUrl = postData.mediaUrl;
        
        // If there's a new file, upload it to Firebase Storage first
        if (mediaFile) {
          const { ref: storageRef, uploadBytes, getDownloadURL } = await import('firebase/storage');
          const { storage } = await import('../../services/firebase');
          const path = `posts/${currentUser.uid}/${Date.now()}_${mediaFile.name}`;
          const sRef = storageRef(storage, path);
          await uploadBytes(sRef, mediaFile);
          finalMediaUrl = await getDownloadURL(sRef);
          postData.mediaUrl = finalMediaUrl;
        }

        const postDataRef = await Promise.race([
          addDoc(collection(db, 'posts'), {
            ...postData,
            likes:    [],
            comments: 0,
            createdAt: serverTimestamp(),
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Firestore timeout')), 6000))
        ]);
        savedFirebase = true;
        firebasePostId = postDataRef.id;
      } catch (fbErr) {
        console.warn('Firestore/Storage save failed or timed out, trying Flask:', fbErr.message);
      }
    }

    // ── 2. Fallback: Flask /posts endpoint ────────────────────
    if (!savedFirebase) {
      try {
        const form = new FormData();
        form.append('data', JSON.stringify(postData));

        // Use new uploaded file, or fallback to passed blob URL
        if (mediaFile) {
          form.append('image', mediaFile);
        } else if (imageUrl && imageUrl.startsWith('blob:')) {
          try {
            const res  = await fetch(imageUrl);
            const blob = await res.blob();
            form.append('image', blob, fileName);
          } catch (blobErr) {
            console.warn('Could not fetch blob image (maybe expired):', blobErr);
          }
        }

        console.log('Sending post to Flask backend...');
        const flaskRes = await api.post('/posts', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        console.log('Flask response:', flaskRes.data);
        savedFlask = true;
        flaskPostId = flaskRes.data?.post?.id;
      } catch (flaskErr) {
        console.error('Flask post failed:', flaskErr.message);
        toast.error('Failed to post. Please check your connection.');
        setPosting(false);
        return;
      }
    }

    // ── 3. Add Mock Bot Comments ──────────────────────────────
    setTimeout(async () => {
      const bots = [
        { name: 'Agri Expert 🌿', id: 'bot_expert' },
        { name: 'Soil Doctor 🧪', id: 'bot_soil' },
        { name: 'Farmer Ravi 🚜', id: 'bot_ravi' },
      ];
      const botResponses = [
        "This looks like early blight. Have you tried copper spray?",
        "I had similar issue last season, improved with better drainage.",
        "Can you share how fast this spread?",
        "Make sure to quarantine the affected plants if possible.",
      ];
      
      const numComments = Math.floor(Math.random() * 2) + 1; // 1 or 2 comments
      for (let i = 0; i < numComments; i++) {
        const bot = bots[Math.floor(Math.random() * bots.length)];
        const text = botResponses[Math.floor(Math.random() * botResponses.length)];
        
        if (savedFirebase && firebasePostId) {
          try {
            await addDoc(collection(db, 'posts', firebasePostId, 'comments'), {
              text: text,
              authorId: bot.id,
              authorName: bot.name,
              createdAt: serverTimestamp(),
            });
          } catch (e) { /* ignore */ }
        } else if (savedFlask && flaskPostId) {
          try {
            await api.post(`/posts/${flaskPostId}/comment`, {
              text: text,
              userId: bot.id,
              userName: bot.name,
            });
          } catch (e) { /* ignore */ }
        }
      }
    }, 4000);

    toast.success('Post shared with the farming community 🌿');
    navigate('/dashboard');
  };

  return (
    <div className="create-post-page">
      {/* Header */}
      <div className="cp-header">
        <button className="cp-back-btn" onClick={() => navigate(-1)} id="cp-back-btn">
          ← Back
        </button>
        <h1 className="cp-title">Share to Community</h1>
      </div>

      <div className="cp-body">
        {/* ── Left column: image + AI summary ────────────────── */}
        <div className="cp-left">

          {/* Image preview or Upload */}
          <div className="cp-image-wrap">
            {mediaPreview ? (
              mediaType === 'video' ? (
                <video src={mediaPreview} controls className="cp-image" />
              ) : (
                <img src={mediaPreview} alt="Scanned crop" className="cp-image" />
              )
            ) : (
              <label className="cp-image-placeholder cp-upload-box">
                🌿<br /><span>Click to Upload Media</span>
                <input 
                  type="file" 
                  accept="image/*,video/mp4" 
                  onChange={handleMediaChange}
                  style={{ display: 'none' }}
                />
              </label>
            )}
            {/* Severity ribbon (only if AI) */}
            {prediction.severity && (
              <div className="cp-severity-ribbon" style={{ background: sev.bg, color: sev.color }}>
                {prediction.severity} · {confPct}% confidence
              </div>
            )}
          </div>

          {/* AI summary card (Only show if prediction exists) */}
          {prediction.disease && (
            <div className="cp-ai-card">
              <div className="cp-ai-label">🧠 AI-Assisted Diagnosis</div>
              <div className="cp-ai-disease">{prediction.disease}</div>
              {treatSummary && (
                <p className="cp-ai-treatments">💊 {treatSummary}</p>
              )}
              {prediction.prevention && (
                <p className="cp-ai-prevention">🛡️ {prediction.prevention.slice(0, 100)}{prediction.prevention.length > 100 ? '…' : ''}</p>
              )}
            </div>
          )}
        </div>

        {/* ── Right column: form ──────────────────────────────── */}
        <div className="cp-right">

          {/* Description */}
          <div className="cp-field">
            <label className="cp-label" htmlFor="cp-description">
              Your Experience
            </label>
            <textarea
              id="cp-description"
              className="cp-textarea"
              rows={5}
              placeholder="Share your experience... Ask farmers if this diagnosis is correct, or describe your crop condition."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <div className="cp-char-count">{description.length} / 500</div>
          </div>

          {/* Location / Map */}
          <div className="cp-field cp-location-section">
            <div className="cp-location-header">
              <label className="cp-label">📍 Location</label>
              <button 
                className="cp-location-refresh" 
                onClick={fetchLocation} 
                disabled={locating}
                title="Refresh current location"
              >
                {locating ? 'Locating...' : '🔄 Use Current Location'}
              </button>
            </div>
            
            <input
              id="cp-location"
              type="text"
              className="cp-input"
              placeholder="e.g. Nashik, Maharashtra"
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
            />

            {latitude && longitude && mapRendered && (
              <div className="cp-map-wrap">
                <MapContainer
                  center={[latitude, longitude]}
                  zoom={13}
                  scrollWheelZoom={false}
                  style={{ height: '180px', width: '100%', borderRadius: 'var(--radius-md)' }}
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <Marker position={[latitude, longitude]} />
                </MapContainer>
              </div>
            )}
          </div>

          {/* Tags */}
          <div className="cp-field">
            <label className="cp-label" htmlFor="cp-tags">🏷️ Tags (comma-separated)</label>
            <input
              id="cp-tags"
              type="text"
              className="cp-input"
              placeholder="e.g. tomato, blight, organic"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
            />
          </div>

          {/* AI badge chip */}
          {prediction.disease && (
            <div className="cp-badge-row">
              <span className="cp-ai-badge">🤖 AI-assisted diagnosis</span>
            </div>
          )}

          {/* Ask community toggle */}
          <label className="cp-toggle-row" htmlFor="cp-verify-toggle">
            <div className="cp-toggle-info">
              <div className="cp-toggle-title">Ask community for verification</div>
              <div className="cp-toggle-sub">Other farmers can confirm or question this diagnosis</div>
            </div>
            <div
              id="cp-verify-toggle"
              role="switch"
              aria-checked={askVerify}
              tabIndex={0}
              className={`cp-toggle ${askVerify ? 'on' : ''}`}
              onClick={() => setAskVerify((v) => !v)}
              onKeyDown={(e) => e.key === ' ' && setAskVerify((v) => !v)}
            >
              <div className="cp-toggle-thumb" />
            </div>
          </label>

          {/* Post button */}
          <button
            id="cp-post-btn"
            className="cp-post-btn"
            onClick={handlePost}
            disabled={posting || !description.trim()}
            aria-label="Share post to community"
          >
            {posting
              ? <><span className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} /> Sharing…</>
              : '🌿 Share with Community'
            }
          </button>

          <p className="cp-disclaimer">
            Your post will be visible to all AgriAI community members.
          </p>
        </div>
      </div>
    </div>
  );
}
