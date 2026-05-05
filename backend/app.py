"""
AgriAI Backend — Flask REST API (Performance-Optimised)
=======================================================
Changes from baseline (functionality UNCHANGED):
  1. CORS restricted to FRONTEND_ORIGIN env var (no wildcard)
  2. MAX_CONTENT_LENGTH = 2 MB  → early rejection of oversized uploads
  3. Flask-Compress  → gzip/br compression on all responses
  4. Flask-Caching   → SimpleCache; used by health + predict routes
  5. before/after_request timing hooks → latency logged per request
  6. /uploads served with send_from_directory (supports conditional GET,
     ETag, Last-Modified out of the box since Flask 2.x)
  7. Gunicorn-compatible: `create_app()` factory + module-level `app`
     Run with: gunicorn app:app -w 2 -k gthread --threads 4
"""

import os
import time
import logging

from flask import Flask, send_from_directory, request, g
from flask_cors import CORS
from dotenv import load_dotenv

# Shared extension singletons (breaks circular import with routes)
from extensions import cache, compress

from routes.predict import predict_bp
from routes.health  import health_bp
from routes.posts   import posts_bp

# ── Load env early so every module can read it ───────────────────────────────
load_dotenv()

# ── Module-level logger ───────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("agriai")


def create_app() -> Flask:
    """
    Application factory — called by Gunicorn and by __main__.

    Gunicorn usage:
        gunicorn app:app -w 2 -k gthread --threads 4
    """
    app = Flask(__name__)

    # ── 1. Configuration ─────────────────────────────────────────────────────
    app.config.update(
        # 2 MB hard limit; Flask raises 413 before any route handler runs
        MAX_CONTENT_LENGTH=2 * 1024 * 1024,

        # Flask-Caching: in-process SimpleCache (no extra service needed)
        CACHE_TYPE="SimpleCache",
        CACHE_DEFAULT_TIMEOUT=300,          # 5 minutes

        # Flask-Compress defaults (gzip; also enables br when brotli is installed)
        COMPRESS_ALGORITHM=["br", "gzip"],  # prefer brotli, fall back to gzip
        COMPRESS_LEVEL=6,                   # balanced speed/ratio
        COMPRESS_MIN_SIZE=500,              # don't compress tiny responses
    )

    # ── 2. CORS — restricted to frontend origin ──────────────────────────────
    frontend_origin = os.environ.get("FRONTEND_ORIGIN", "http://localhost:5173")
    CORS(
        app,
        resources={r"/*": {"origins": frontend_origin}},
        supports_credentials=False,
    )

    # ── 3. Compression ───────────────────────────────────────────────────────
    compress.init_app(app)

    # ── 4. Cache init ────────────────────────────────────────────────────────
    cache.init_app(app)

    # ── 5. Request-timing hooks ──────────────────────────────────────────────
    @app.before_request
    def _start_timer():
        g._request_start = time.perf_counter()

    @app.after_request
    def _log_request(response):
        elapsed_ms = (time.perf_counter() - g._request_start) * 1000
        logger.info(
            "%s %s >> %d  (%.1f ms)",
            request.method,
            request.path,
            response.status_code,
            elapsed_ms,
        )
        return response

    # ── 6. Blueprints ────────────────────────────────────────────────────────
    app.register_blueprint(predict_bp)
    app.register_blueprint(health_bp)
    app.register_blueprint(posts_bp)

    # ── 7. File serving — efficient static uploads ───────────────────────────
    # send_from_directory handles ETag, Last-Modified, and Range headers
    # automatically (Flask 2.x+), so browsers/CDNs can cache aggressively.
    uploads_dir = os.path.join(os.path.dirname(__file__), "uploads")
    os.makedirs(uploads_dir, exist_ok=True)

    @app.route("/uploads/<path:filename>")
    def serve_upload(filename):
        """Serve user-uploaded images with caching headers."""
        return send_from_directory(
            uploads_dir,
            filename,
            max_age=86400,          # browsers cache for 24 h
            conditional=True,       # honour If-None-Match / If-Modified-Since
        )

    # ── 8. Error handler for oversized payloads ──────────────────────────────
    @app.errorhandler(413)
    def payload_too_large(e):
        from flask import jsonify
        return jsonify({
            "error": "File too large. Maximum upload size is 2 MB."
        }), 413

    return app


# ── Module-level app object required by Gunicorn ─────────────────────────────
app = create_app()

if __name__ == "__main__":
    port  = int(os.environ.get("PORT", 5000))
    debug = os.environ.get("FLASK_ENV", "development") == "development"
    logger.info("AgriAI backend running on http://localhost:%d", port)
    # Use this only for local development; production uses Gunicorn.
    app.run(host="0.0.0.0", port=port, debug=debug, threaded=True)
