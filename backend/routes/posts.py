"""
Posts Routes
=============
POST /posts  — Create a new community post
GET  /posts  — List all posts (paginated, newest first)
"""

import os
import json
import uuid
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify

posts_bp = Blueprint('posts', __name__)

# ── In-memory store (replace with a real DB in production) ────────────────────
# Each post: { id, userId, userName, imageUrl, disease, confidence,
#              description, treatments, prevention, tags, location,
#              askCommunity, createdAt, likes, comments }
_POSTS: list[dict] = []

# ── Helpers ───────────────────────────────────────────────────────────────────

def _save_image(file) -> str:
    """
    Save the uploaded image to the local filesystem under backend/uploads/
    and return a full absolute URL.
    Falls back to an empty string if no file is provided.
    """
    if file is None:
        return ''

    try:
        upload_dir = os.path.join(os.path.dirname(__file__), '..', 'uploads')
        os.makedirs(upload_dir, exist_ok=True)

        ext      = os.path.splitext(file.filename)[1] or '.jpg'
        filename = f"{uuid.uuid4().hex}{ext}"
        filepath = os.path.join(upload_dir, filename)
        file.save(filepath)

        # Return a full URL using request.host_url
        base_url = request.host_url.rstrip('/')
        return f"{base_url}/uploads/{filename}"
    except Exception as e:
        print(f"Error saving image: {e}")
        return ''


# ── Routes ────────────────────────────────────────────────────────────────────

@posts_bp.route('/posts', methods=['POST'])
def create_post():
    """
    Create a community post.

    Accepts multipart/form-data:
      - image        (file,   optional)
      - data         (JSON string with all other fields)
    """
    try:
        # Parse JSON metadata sent alongside the file
        raw_data = request.form.get('data', '{}')
        try:
            data = json.loads(raw_data)
        except json.JSONDecodeError:
            return jsonify({'error': 'Invalid JSON in data field'}), 400

        image_file = request.files.get('image')
        media_url  = data.get('mediaUrl', data.get('imageUrl', '')) # Support both for backwards compatibility
        if not media_url:
            media_url = _save_image(image_file)        # fall back to local save

        post = {
            'id':           uuid.uuid4().hex,
            'userId':       data.get('userId', 'anonymous'),
            'userName':     data.get('userName', 'Farmer'),
            'userEmail':    data.get('userEmail', ''),
            'mediaUrl':     media_url,
            'disease':      data.get('disease', 'Unknown'),
            'confidence':   data.get('confidence', 0),
            'severity':     data.get('severity', 'None'),
            'description':  data.get('description', ''),
            'treatments':   data.get('treatments', []),
            'prevention':   data.get('prevention', ''),
            'tags':         data.get('tags', []),
            'location':     data.get('location', ''),
            'askCommunity': data.get('askCommunity', False),
            'createdAt':    datetime.now(timezone.utc).isoformat(),
            'likes':        [],
            'comments':     [],
        }

        _POSTS.insert(0, post)   # newest first

        return jsonify({'success': True, 'post': post}), 201

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@posts_bp.route('/posts', methods=['GET'])
def list_posts():
    """
    Return all posts, newest first.
    Optional query params:
      - limit (int, default 20)
      - offset (int, default 0)
    """
    try:
        limit  = int(request.args.get('limit',  20))
        offset = int(request.args.get('offset',  0))
        page   = _POSTS[offset: offset + limit]
        return jsonify({'posts': page, 'total': len(_POSTS)}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@posts_bp.route('/posts/<post_id>/like', methods=['POST'])
def toggle_like(post_id):
    """Toggle a like on a post."""
    user_id = request.json.get('userId', '') if request.is_json else ''
    for post in _POSTS:
        if post['id'] == post_id:
            if user_id in post['likes']:
                post['likes'].remove(user_id)
                liked = False
            else:
                post['likes'].append(user_id)
                liked = True
            return jsonify({'liked': liked, 'count': len(post['likes'])}), 200
    return jsonify({'error': 'Post not found'}), 404


@posts_bp.route('/posts/<post_id>/comment', methods=['POST'])
def add_comment(post_id):
    """Add a comment to a post."""
    body = request.get_json(silent=True) or {}
    for post in _POSTS:
        if post['id'] == post_id:
            comment = {
                'id':        uuid.uuid4().hex,
                'userId':    body.get('userId', 'anonymous'),
                'userName':  body.get('userName', 'Farmer'),
                'text':      body.get('text', '').strip(),
                'createdAt': datetime.now(timezone.utc).isoformat(),
            }
            if not comment['text']:
                return jsonify({'error': 'Comment text required'}), 400
            post['comments'].append(comment)
            return jsonify({'comment': comment}), 201
    return jsonify({'error': 'Post not found'}), 404
