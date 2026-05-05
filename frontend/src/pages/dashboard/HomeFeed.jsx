// Home Feed — Instagram-style redesign
// ======================================
// Stitch-designed layout: gradient story rings, full-width cards,
// AI disease badge overlays, like/comment/share interactions.
// ALL Firebase/Firestore logic is 100% unchanged.

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  collection, query, orderBy, limit, onSnapshot,
  doc, updateDoc, arrayUnion, arrayRemove, addDoc, serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import './HomeFeed.css';

// ── Severity config ───────────────────────────────────────────
const SEV_CONFIG = {
  None:   { bg: 'rgba(76,175,121,0.15)',  color: '#1a6b3a',  label: '● Healthy' },
  Low:    { bg: 'rgba(240,192,64,0.18)',  color: '#c07d00',  label: '● Low Risk' },
  Medium: { bg: 'rgba(240,112,32,0.18)',  color: '#b84800',  label: '● Medium Risk' },
  High:   { bg: 'rgba(224,48,48,0.18)',   color: '#b81a1a',  label: '● High Risk' },
};

// ── Mock posts (Firestore empty / unconfigured fallback) ──────
const MOCK_POSTS = [
  {
    id: 'mock-1',
    authorName: 'Ravi Kumar',
    authorInitial: 'R',
    locationName: 'Punjab',
    caption: 'Found late blight on my tomato crop today. Got AI diagnosis instantly — treatment started.',
    tags: ['tomato', 'lateblight', 'treatment'],
    disease: 'Late Blight (Phytophthora infestans)',
    confidence: 0.98,
    severity: 'High',
    likes: ['user1', 'user2', 'user3'],
    comments: 12,
    timestamp: '2h ago',
    emoji: '🍅',
    mockComments: [
      { id: 'c1', authorName: 'Priya S.', text: 'Apply copper-based fungicide immediately! It worked for me 🌿' },
      { id: 'c2', authorName: 'Amit P.', text: 'Same issue here. How is the spread so far?' },
    ],
  },
  {
    id: 'mock-2',
    authorName: 'Priya Sharma',
    authorInitial: 'P',
    locationName: 'Haryana',
    caption: 'Healthy wheat field this season! AgriAI confirmed no disease. Sharing organic tips in comments 🌾',
    tags: ['wheat', 'healthy', 'organic', 'tips'],
    disease: 'Healthy',
    confidence: 0.99,
    severity: 'None',
    likes: ['user1', 'user3'],
    comments: 5,
    timestamp: '4h ago',
    emoji: '🌾',
    mockComments: [
      { id: 'c3', authorName: 'Mohan D.', text: 'Wonderful yield this season! What fertilizer did you use?' },
    ],
  },
  {
    id: 'mock-3',
    authorName: 'Amit Patel',
    authorInitial: 'A',
    locationName: 'Gujarat',
    caption: 'Early blight detected on my potato plants. Applied copper fungicide — improvement already visible.',
    tags: ['potato', 'earlyblight', 'fungicide'],
    disease: 'Early Blight (Alternaria solani)',
    confidence: 0.93,
    severity: 'Low',
    likes: ['user2', 'user3'],
    comments: 8,
    timestamp: '6h ago',
    emoji: '🥔',
    mockComments: [],
  },
  {
    id: 'mock-4',
    authorName: 'Sunita Devi',
    authorInitial: 'S',
    locationName: 'Rajasthan',
    caption: 'Powdery mildew on my chilies. Neem oil spray is working wonders! AgriAI saved my entire crop 🌶️',
    tags: ['chilli', 'mildew', 'neemoil'],
    disease: 'Powdery Mildew',
    confidence: 0.88,
    severity: 'Low',
    likes: ['user1'],
    comments: 3,
    timestamp: '1d ago',
    emoji: '🌶️',
    mockComments: [],
  },
];

// ── Stories data ──────────────────────────────────────────────
const STORIES = [
  { id: 'add',   name: 'Your Story', emoji: '+',  isAdd: true },
  { id: 's1',    name: 'Ravi',       emoji: '🌽', seen: false },
  { id: 's2',    name: 'Priya',      emoji: '🍅', seen: false },
  { id: 's3',    name: 'Amit',       emoji: '🌾', seen: true  },
  { id: 's4',    name: 'Sunita',     emoji: '🥔', seen: false },
  { id: 's5',    name: 'Mohan',      emoji: '🫑', seen: true  },
  { id: 's6',    name: 'Kavya',      emoji: '🫚', seen: false },
];

// ── StoryBar ──────────────────────────────────────────────────
function StoryBar({ onAddStory }) {
  const [seenMap, setSeenMap] = useState({});

  const handleStoryClick = (story) => {
    if (story.isAdd) { onAddStory(); return; }
    setSeenMap((prev) => ({ ...prev, [story.id]: true }));
  };

  return (
    <section className="sf-story-bar" aria-label="Stories">
      {STORIES.map((s) => (
        <button
          key={s.id}
          className="sf-story-item"
          onClick={() => handleStoryClick(s)}
          aria-label={s.isAdd ? 'Add your story' : `${s.name}'s story`}
          type="button"
        >
          <div
            className={`sf-story-ring ${s.isAdd ? 'add' : (seenMap[s.id] || s.seen) ? 'seen' : 'unseen'}`}
          >
            <div className="sf-story-avatar">
              {s.emoji}
            </div>
          </div>
          <span className="sf-story-name">{s.name}</span>
        </button>
      ))}
    </section>
  );
}

// ── Post Card ─────────────────────────────────────────────────
const PostCard = React.memo(function PostCard({ post, currentUserId, animDelay }) {
  const [liked, setLiked]               = useState(post.likes?.includes(currentUserId));
  const [likeCount, setLikeCount]       = useState(post.likes?.length || 0);
  const [comment, setComment]           = useState('');
  const [showComments, setShowComments] = useState(false);
  const [commentsList, setCommentsList] = useState([]);
  const [likeAnim, setLikeAnim]         = useState(false);

  // ── Fetch comments (Firebase) ─────────────────────────────
  useEffect(() => {
    if (post.id.startsWith('mock-') || !db) {
      setCommentsList(post.mockComments || []);
      return;
    }
    const q = query(collection(db, 'posts', post.id, 'comments'), orderBy('createdAt', 'asc'));
    const unsub = onSnapshot(q, (snap) => {
      setCommentsList(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, (err) => {
      console.warn('Comments fetch error:', err.message);
    });
    return () => unsub();
  }, [post.id]);

  // ── Like handler (Firebase) ───────────────────────────────
  const handleLike = useCallback(async () => {
    const wasLiked = liked;
    setLiked(!wasLiked);
    setLikeCount((c) => wasLiked ? c - 1 : c + 1);
    setLikeAnim(true);
    setTimeout(() => setLikeAnim(false), 400);

    if (!post.id.startsWith('mock-') && currentUserId) {
      try {
        await updateDoc(doc(db, 'posts', post.id), {
          likes: wasLiked ? arrayRemove(currentUserId) : arrayUnion(currentUserId),
        });
      } catch {
        setLiked(wasLiked);
        setLikeCount((c) => wasLiked ? c + 1 : c - 1);
      }
    }
  }, [liked, post.id, currentUserId]);

  // ── Comment handler (Firebase) ────────────────────────────
  const handleComment = useCallback(async () => {
    if (!comment.trim()) return;
    if (!post.id.startsWith('mock-')) {
      try {
        await addDoc(collection(db, 'posts', post.id, 'comments'), {
          text: comment.trim(),
          authorId: currentUserId,
          createdAt: serverTimestamp(),
        });
      } catch {
        toast.error('Failed to post comment');
        return;
      }
    } else {
      setCommentsList((prev) => [
        ...prev,
        { id: Date.now().toString(), authorName: 'You', text: comment.trim() },
      ]);
    }
    toast.success('Comment posted!');
    setComment('');
  }, [comment, post.id, currentUserId]);

  const sevStyle = SEV_CONFIG[post.severity] || SEV_CONFIG.None;
  const authorInitial = post.authorInitial || (post.authorName || post.userName || 'F').charAt(0).toUpperCase();
  const authorName    = post.authorName    || post.userName || 'Farmer';
  const totalComments = commentsList.length > 0 ? commentsList.length : (post.comments || 0);

  // Build "liked by" label
  const likedByLabel = (() => {
    if (likeCount === 0) return null;
    if (likeCount === 1) return `Liked by 1 farmer`;
    return `Liked by ${likeCount} farmers`;
  })();

  return (
    <article
      className="sf-post-card"
      style={{ animationDelay: `${animDelay}ms` }}
      aria-label={`Post by ${authorName}`}
    >
      {/* ── Card Header ──────────────────────────────────── */}
      <header className="sf-card-header">
        <div className="sf-author-ring">
          <div className="sf-author-avatar">{authorInitial}</div>
        </div>
        <div className="sf-author-info">
          <span className="sf-author-name">{authorName}</span>
          <span className="sf-author-meta">
            {(post.location || post.locationName) && (
              <span className="sf-location-chip">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                </svg>
                {post.location || post.locationName}
              </span>
            )}
            {post.timestamp || 'Just now'}
          </span>
        </div>
        <button className="sf-more-btn" aria-label="More options" type="button">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="12" cy="5"  r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/>
          </svg>
        </button>
      </header>

      {/* ── Media ────────────────────────────────────────── */}
      <div className="sf-media-wrapper">
        {post.mediaUrl || post.imageUrl ? (
          (post.mediaUrl || post.imageUrl).includes('.mp4') ? (
            <video src={post.mediaUrl || post.imageUrl} controls className="sf-media" />
          ) : (
            <img
              src={post.mediaUrl || post.imageUrl}
              alt={`Crop photo by ${authorName}`}
              className="sf-media"
              loading="lazy"
            />
          )
        ) : (
          <div className="sf-media-placeholder" aria-label="Crop media">
            <span className="sf-media-emoji">{post.emoji || '🌿'}</span>
            <span className="sf-media-label">Crop Photo</span>
          </div>
        )}

        {/* AI overlay badges */}
        <div className="sf-media-overlays" aria-hidden="true">
          {post.disease && post.disease !== 'Unknown' && (
            <div className="sf-disease-badge">
              🧬 {post.disease}
              {post.confidence ? ` · ${Math.round(post.confidence * 100)}%` : ''}
            </div>
          )}
          {post.askCommunity && (
            <div className="sf-advice-badge">🧠 Needs Advice</div>
          )}
          {post.severity && (
            <div
              className="sf-severity-chip"
              style={{ background: sevStyle.bg, color: sevStyle.color }}
            >
              {sevStyle.label}
            </div>
          )}
        </div>
      </div>

      {/* ── Action Row ───────────────────────────────────── */}
      <div className="sf-actions">
        <button
          className={`sf-action-btn sf-like-btn ${liked ? 'liked' : ''} ${likeAnim ? 'pulse' : ''}`}
          onClick={handleLike}
          aria-label={liked ? 'Unlike post' : 'Like post'}
          aria-pressed={liked}
          id={`like-btn-${post.id}`}
          type="button"
        >
          {liked
            ? <svg width="24" height="24" viewBox="0 0 24 24" fill="#e03030" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
            : <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
          }
        </button>
        <button
          className="sf-action-btn sf-comment-btn"
          onClick={() => setShowComments((v) => !v)}
          aria-label="Comment on post"
          id={`comment-btn-${post.id}`}
          type="button"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
        </button>
        <button
          className="sf-action-btn sf-share-btn"
          onClick={() => { navigator.clipboard?.writeText(window.location.href); toast.success('Link copied!'); }}
          aria-label="Share post"
          type="button"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
          </svg>
        </button>
      </div>

      {/* ── Like + Comment Count ─────────────────────────── */}
      <div className="sf-post-meta">
        {likedByLabel && <div className="sf-liked-by">{likedByLabel}</div>}
        {totalComments > 0 && !showComments && (
          <button
            className="sf-view-comments-btn"
            onClick={() => setShowComments(true)}
            type="button"
          >
            View all {totalComments} comment{totalComments !== 1 ? 's' : ''}
          </button>
        )}
      </div>

      {/* ── Caption & Tags ───────────────────────────────── */}
      <div className="sf-caption-area">
        <p className="sf-caption">
          <span className="sf-caption-author">{authorName}</span>{' '}
          {post.caption}
        </p>
        {post.tags?.length > 0 && (
          <div className="sf-tags" aria-label="Tags">
            {post.tags.map((t) => (
              <span key={t} className="sf-tag">#{t}</span>
            ))}
          </div>
        )}
      </div>

      {/* ── Comments Section ─────────────────────────────── */}
      {showComments && commentsList.length > 0 && (
        <div className="sf-comments-list" role="list">
          {commentsList.map((c) => (
            <div key={c.id} className="sf-comment" role="listitem">
              <span className="sf-comment-author">{c.authorName || 'Farmer'}</span>
              <span className="sf-comment-text">{c.text}</span>
            </div>
          ))}
        </div>
      )}

      {/* ── Comment Input ────────────────────────────────── */}
      <div className="sf-comment-input-row">
        <div className="sf-comment-avatar" aria-hidden="true">
          {currentUserId ? (currentUserId.charAt(0)?.toUpperCase() || 'Y') : 'Y'}
        </div>
        <input
          className="sf-comment-input"
          placeholder="Add a comment…"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleComment()}
          aria-label="Comment text"
          id={`comment-input-${post.id}`}
        />
        <button
          className="sf-comment-send"
          onClick={handleComment}
          aria-label="Send comment"
          disabled={!comment.trim()}
          type="button"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
          </svg>
        </button>
      </div>
    </article>
  );
});

// ── Main Feed Component ───────────────────────────────────────
export default function HomeFeed() {
  const { currentUser, userProfile } = useAuth();
  const [posts, setPosts]     = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate              = useNavigate();

  // ── Firestore subscription (UNCHANGED) ─────────────────────
  useEffect(() => {
    let unsubscribe = () => {};
    try {
      const q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(30));
      unsubscribe = onSnapshot(
        q,
        (snap) => {
          const firestorePosts = snap.docs.map((d) => ({
            id: d.id,
            ...d.data(),
            likes: d.data().likes || [],
            timestamp: d.data().createdAt?.toDate ? timeAgo(d.data().createdAt.toDate()) : 'Just now',
            authorInitial: (d.data().authorName || d.data().userName || 'F').charAt(0).toUpperCase(),
          }));
          setPosts(firestorePosts.length > 0 ? firestorePosts : MOCK_POSTS);
          setLoading(false);
        },
        (error) => {
          console.warn('Firestore snapshot error:', error.message);
          setPosts(MOCK_POSTS);
          setLoading(false);
        }
      );
    } catch (error) {
      console.warn('Firestore setup error:', error.message);
      setPosts(MOCK_POSTS);
      setLoading(false);
    }
    return unsubscribe;
  }, []);

  return (
    <div className="sf-feed-wrapper">
      {/* ── Feed Header ──────────────────────────────────── */}
      <header className="sf-feed-header" role="banner">
        <div className="sf-feed-header-left">
          <span className="sf-brand-logo" aria-label="AgriAI">🌿</span>
          <div>
            <div className="sf-brand-name">AgriAI</div>
            <div className="sf-brand-sub">
              {userProfile?.location ? `📍 ${userProfile.location}` : '🌾 Community Feed'}
            </div>
          </div>
        </div>
        <div className="sf-feed-header-right">
          <button
            className="sf-header-icon-btn"
            aria-label="Search posts"
            id="feed-search-btn"
            type="button"
            onClick={() => navigate('/dashboard/map')}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
          </button>
          <button
            className="sf-header-icon-btn sf-notif-btn"
            aria-label="Notifications"
            id="feed-notif-btn"
            type="button"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            <span className="sf-notif-badge" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* ── Divider ──────────────────────────────────────── */}
      <div className="sf-header-divider" role="separator" />

      {/* ── Stories ──────────────────────────────────────── */}
      <StoryBar onAddStory={() => navigate('/dashboard/create-post')} />

      <div className="sf-stories-divider" role="separator" />

      {/* ── Feed Content ─────────────────────────────────── */}
      {loading ? (
        <div className="sf-loading" role="status" aria-label="Loading posts">
          <div className="sf-spinner" />
          <span className="sf-loading-text">Loading community posts…</span>
        </div>
      ) : posts.length === 0 ? (
        <div className="sf-empty" role="status">
          <div className="sf-empty-icon" aria-hidden="true">🌱</div>
          <h2 className="sf-empty-title">No farmers nearby yet</h2>
          <p className="sf-empty-sub">Be the first to share your crop update with the community!</p>
          <button
            className="sf-empty-cta btn btn-primary"
            onClick={() => navigate('/dashboard/upload')}
            type="button"
          >
            Share an Update
          </button>
        </div>
      ) : (
        <main className="sf-post-list" role="feed" aria-label="Community posts">
          {posts.map((post, i) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserId={currentUser?.uid}
              animDelay={i * 60}
            />
          ))}
        </main>
      )}

      {/* ── Floating Action Button ───────────────────────── */}
      <button
        className="sf-fab"
        aria-label="Create new post"
        id="create-post-fab"
        onClick={() => navigate('/dashboard/create-post')}
        type="button"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
          <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
      </button>
    </div>
  );
}

// ── Utility ───────────────────────────────────────────────────
function timeAgo(date) {
  const diff = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diff < 60)    return `${diff}s ago`;
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}
