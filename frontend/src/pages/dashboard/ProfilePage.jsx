// Profile Page
// =============
// Displays user info, post grid, and activity summary.

import { useState, useEffect } from 'react';
import {
  collection, query, where, orderBy, getDocs, doc, getDoc, setDoc, collectionGroup
} from 'firebase/firestore';
import { db } from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import './ProfilePage.css';

// ── Stat Card ─────────────────────────────────────────────────
function StatCard({ label, value, emoji }) {
  return (
    <div className="profile-stat-card">
      <div className="profile-stat-emoji" aria-hidden="true">{emoji}</div>
      <div className="profile-stat-value">{value}</div>
      <div className="profile-stat-label">{label}</div>
    </div>
  );
}

// ── Post Grid Item ────────────────────────────────────────────
function PostGridItem({ post }) {
  const SEV_COLOR = { None: '#4caf79', Low: '#f0c040', Medium: '#f07020', High: '#e05050' };
  return (
    <div className="profile-post-item" role="img" aria-label={`Post/Scan`}>
      {post.mediaUrl || post.imageUrl
        ? (post.mediaUrl || post.imageUrl).includes('.mp4')
            ? <video src={post.mediaUrl || post.imageUrl} />
            : <img src={post.mediaUrl || post.imageUrl} alt={post.disease} loading="lazy" />
        : <div className="profile-post-placeholder">{post.emoji || '🌿'}</div>
      }
      <div className="profile-post-overlay">
        <span
          className="profile-post-sev"
          style={{ color: SEV_COLOR[post.severity] || '#4caf79' }}
        >
          ● {post.severity || 'N/A'}
        </span>
      </div>
    </div>
  );
}

// ── Main Export ───────────────────────────────────────────────
export default function ProfilePage() {
  const { currentUser, userProfile } = useAuth();
  const [posts, setPosts]   = useState([]);
  const [scans, setScans]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [commentsCount, setCommentsCount] = useState(0);

  // Farmer Details State
  const [farmerDetails, setFarmerDetails] = useState({
    farmSize: '',
    cropsGrown: '',
    location: '',
    farmingType: 'Conventional',
  });
  const [editingDetails, setEditingDetails] = useState(false);
  const [savingDetails, setSavingDetails] = useState(false);
  const [locating, setLocating] = useState(false);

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
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`);
          const data = await res.json();
          if (data && data.address) {
            const city = data.address.city || data.address.town || data.address.village || data.address.county;
            const state = data.address.state;
            const country = data.address.country;
            const locParts = [city, state, country].filter(Boolean);
            setFarmerDetails(prev => ({ ...prev, location: locParts.join(', ') }));
          } else {
            setFarmerDetails(prev => ({ ...prev, location: `${lat.toFixed(4)}, ${lon.toFixed(4)}` }));
          }
        } catch (err) {
          console.error("Reverse geocoding failed", err);
          setFarmerDetails(prev => ({ ...prev, location: `${lat.toFixed(4)}, ${lon.toFixed(4)}` }));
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

  useEffect(() => {
    if (!currentUser) return;

    const fetchProfileData = async () => {
      try {
        // Fetch Posts
        const qPosts = query(
          collection(db, 'posts'),
          where('userId', '==', currentUser.uid),
          orderBy('createdAt', 'desc')
        );
        const snapPosts = await getDocs(qPosts);
        setPosts(snapPosts.docs.map((d) => ({ id: d.id, ...d.data() })));

        // Fetch Scans
        const qScans = query(
          collection(db, 'scans'),
          where('userId', '==', currentUser.uid),
          orderBy('createdAt', 'desc')
        );
        const snapScans = await getDocs(qScans);
        setScans(snapScans.docs.map((d) => ({ id: d.id, ...d.data() })));

        // Fetch Comments Count
        const qComments = query(
          collectionGroup(db, 'comments'),
          where('authorId', '==', currentUser.uid)
        );
        const snapComments = await getDocs(qComments);
        setCommentsCount(snapComments.docs.length);

        // Fetch Farmer Details
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        if (userDoc.exists()) {
          setFarmerDetails({ ...farmerDetails, ...userDoc.data() });
        }

      } catch (err) {
        console.warn('Profile fetch error (possibly missing indexes or Firebase not configed):', err.message);
        // Firebase not configured — show mock grid
        setPosts([
          { id: 'm1', disease: 'Late Blight', severity: 'High',   emoji: '🍅' },
        ]);
        setScans([
          { id: 's1', disease: 'Healthy',     severity: 'None',   emoji: '🌾' },
          { id: 's2', disease: 'Early Blight',severity: 'Low',    emoji: '🥔' },
        ]);
      } finally {
        setLoading(false);
      }
    };

    fetchProfileData();
  }, [currentUser]);

  const handleSaveDetails = async () => {
    setSavingDetails(true);
    try {
      const firebaseConfigured = import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_API_KEY !== 'your_firebase_api_key';
      
      if (firebaseConfigured && !currentUser?.uid?.startsWith('mock-')) {
        await Promise.race([
          setDoc(doc(db, 'users', currentUser.uid), farmerDetails, { merge: true }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Firestore timeout')), 3000))
        ]);
      }
      toast.success('Farmer details updated!');
      setEditingDetails(false);
    } catch (err) {
      console.warn("Failed to save to Firestore, updating local state only.", err);
      toast.success('Farmer details updated locally!');
      setEditingDetails(false);
    } finally {
      setSavingDetails(false);
    }
  };

  const displayName = currentUser?.displayName || 'Farmer';
  const email       = currentUser?.email || '';
  const initial     = displayName.charAt(0).toUpperCase();
  const joinDate    = currentUser?.metadata?.creationTime
    ? new Date(currentUser.metadata.creationTime).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    : 'Recently';

  return (
    <div className="profile-page">
      {/* ── Profile header ────────────────────────────────── */}
      <div className="profile-header-card">
        <div className="profile-avatar-lg" aria-hidden="true">{initial}</div>
        <div className="profile-info">
          <h1 className="profile-name">{displayName}</h1>
          <div className="profile-email">{email}</div>
          {userProfile?.location && (
            <div className="profile-location">📍 {userProfile.location}</div>
          )}
          {userProfile?.bio && (
            <div className="profile-bio">{userProfile.bio}</div>
          )}
          <div className="profile-join">🗓️ Member since {joinDate}</div>
        </div>
      </div>

      {/* ── Stats row ─────────────────────────────────────── */}
      <div className="profile-stats-row">
        <StatCard emoji="🌿" value={scans.length} label="Scans" />
        <StatCard emoji="📝" value={posts.length} label="Posts" />
        <StatCard emoji="💬" value={commentsCount} label="Comments" />
        <StatCard emoji="❤️" value={posts.reduce((acc, p) => acc + (p.likes?.length || 0), 0)} label="Likes Received" />
      </div>

      {/* ── Farmer Details ──────────────────────────────────── */}
      <div className="profile-details-section">
        <div className="profile-section-header">
          <div className="profile-section-title">Farmer Details</div>
          {!editingDetails && (
            <button className="btn btn-secondary btn-sm" onClick={() => setEditingDetails(true)}>
              Edit Profile
            </button>
          )}
        </div>
        
        {editingDetails ? (
          <div className="profile-edit-form">
            <div className="form-group">
              <label>Farm Size</label>
              <input type="text" value={farmerDetails.farmSize} onChange={e => setFarmerDetails({...farmerDetails, farmSize: e.target.value})} placeholder="e.g., 2 acres" />
            </div>
            <div className="form-group">
              <label>Crops Grown</label>
              <input type="text" value={farmerDetails.cropsGrown} onChange={e => setFarmerDetails({...farmerDetails, cropsGrown: e.target.value})} placeholder="e.g., tomato, chilli, rice" />
            </div>
            <div className="form-group">
              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                Location
                <button type="button" onClick={fetchLocation} disabled={locating} style={{ background: 'none', border: 'none', color: 'var(--clr-primary)', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}>
                  {locating ? 'Locating...' : '📍 Detect'}
                </button>
              </label>
              <input type="text" value={farmerDetails.location} onChange={e => setFarmerDetails({...farmerDetails, location: e.target.value})} placeholder="e.g., Tumkur, Karnataka" />
            </div>
            <div className="form-group">
              <label>Farming Type</label>
              <select value={farmerDetails.farmingType} onChange={e => setFarmerDetails({...farmerDetails, farmingType: e.target.value})}>
                <option>Conventional</option>
                <option>Organic</option>
                <option>Mixed</option>
              </select>
            </div>
            <div className="profile-form-actions">
              <button className="btn btn-secondary" onClick={() => setEditingDetails(false)} disabled={savingDetails}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSaveDetails} disabled={savingDetails}>
                {savingDetails ? 'Saving...' : 'Save Details'}
              </button>
            </div>
          </div>
        ) : (
          <div className="profile-details-grid">
            <div className="detail-item"><strong>Farm Size:</strong> {farmerDetails.farmSize || 'Not set'}</div>
            <div className="detail-item"><strong>Crops Grown:</strong> {farmerDetails.cropsGrown || 'Not set'}</div>
            <div className="detail-item"><strong>Location:</strong> {farmerDetails.location || 'Not set'}</div>
            <div className="detail-item"><strong>Farming Type:</strong> {farmerDetails.farmingType || 'Not set'}</div>
          </div>
        )}
      </div>

      {/* ── Post grid ─────────────────────────────────────── */}
      <div className="profile-posts-section">
        <div className="profile-section-title">My Feed Posts</div>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 'var(--space-2xl)' }}>
            <div className="spinner" />
          </div>
        ) : posts.length === 0 ? (
          <div className="profile-empty">
            <div style={{ fontSize: '2.5rem' }}>📸</div>
            <div>No posts yet — share your first update!</div>
          </div>
        ) : (
          <div className="profile-post-grid">
            {posts.map((p) => <PostGridItem key={p.id} post={p} />)}
          </div>
        )}
      </div>
      
      {/* ── Scans grid ─────────────────────────────────────── */}
      <div className="profile-posts-section" style={{ marginTop: '2rem' }}>
        <div className="profile-section-title">My Crop Scans</div>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 'var(--space-2xl)' }}>
            <div className="spinner" />
          </div>
        ) : scans.length === 0 ? (
          <div className="profile-empty">
            <div style={{ fontSize: '2.5rem' }}>🌱</div>
            <div>No scans yet — upload your first crop!</div>
          </div>
        ) : (
          <div className="profile-post-grid">
            {scans.map((s) => <PostGridItem key={s.id} post={s} />)}
          </div>
        )}
      </div>
    </div>
  );
}
