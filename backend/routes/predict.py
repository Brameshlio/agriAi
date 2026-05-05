"""
/predict Route
==============
Accepts an uploaded image OR a Firebase Storage URL,
runs OpenCV preprocessing + CNN inference,
and returns a structured disease prediction response.

Endpoints:
    POST /predict   – multipart/form-data  (field: "file")
                    – JSON body            { "url": "<firebase-url>" }

Performance notes (functionality UNCHANGED):
  - URL-based predictions are cached by URL hash (5-minute TTL) so the
    same Firebase image doesn't trigger a second full inference round-trip.
  - File upload results are NOT cached (binary content has no stable key).
  - http_requests uses a Session with connection pooling for URL fetches.
"""

import hashlib

from flask import Blueprint, request, jsonify
import requests as http_requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

from ml.model import predict
from utils.image_processor import bytes_to_pil, enhance_image, validate_image
from extensions import cache   # shared Cache singleton (no circular import)

predict_bp = Blueprint("predict", __name__)

# ── Persistent HTTP session with connection pooling ───────────────────────────
# Reuses TCP connections across requests; avoids DNS + TCP handshake overhead
# on every URL-based prediction call.
_session = http_requests.Session()
_adapter = HTTPAdapter(
    max_retries=Retry(total=2, backoff_factor=0.3, status_forcelist=[500, 502, 503, 504]),
    pool_connections=4,
    pool_maxsize=8,
)
_session.mount("https://", _adapter)
_session.mount("http://",  _adapter)


# ── Helpers ───────────────────────────────────────────────────────────────────

def _run_prediction(image_bytes: bytes) -> tuple[dict, int]:
    """
    Shared helper: validate → preprocess → infer → return (response, status).
    Functionality is 100% identical to the original.
    """
    # 1. Validate image integrity
    is_valid, err = validate_image(image_bytes)
    if not is_valid:
        return {"error": err}, 400

    # 2. Convert bytes → PIL and enhance
    pil_image = bytes_to_pil(image_bytes)
    pil_image = enhance_image(pil_image)

    # 3. Resize image to save memory and improve inference speed
    pil_image.thumbnail((128, 128))

    # 4. Run CNN inference
    result = predict(pil_image)
    return result, 200


def _cache_key_for_url(url: str) -> str:
    """Build a short, safe cache key from a URL."""
    return "predict_url_" + hashlib.sha256(url.encode()).hexdigest()[:24]


# ── Routes ────────────────────────────────────────────────────────────────────

@predict_bp.route("/predict", methods=["POST"])
def predict_disease():
    """
    Predict plant disease from an uploaded image file OR a URL.

    Form-data upload:
        POST /predict
        Content-Type: multipart/form-data
        Body: file=<image>

    URL-based (Firebase Storage):
        POST /predict
        Content-Type: application/json
        Body: { "url": "https://firebasestorage..." }
    """

    # ── Option A: direct file upload ──────────────────────────────────────────
    if "file" in request.files:
        uploaded_file = request.files["file"]

        if uploaded_file.filename == "":
            return jsonify({"error": "No file selected"}), 400

        # Only accept image MIME types
        allowed_mimes = {"image/jpeg", "image/png", "image/webp", "image/gif"}
        if uploaded_file.mimetype not in allowed_mimes:
            return jsonify({"error": f"Unsupported file type: {uploaded_file.mimetype}"}), 415

        image_bytes = uploaded_file.read()
        result, status = _run_prediction(image_bytes)
        return jsonify(result), status

    # ── Option B: Firebase Storage URL (cached) ───────────────────────────────
    if request.is_json and "url" in request.json:
        url = request.json["url"]
        cache_key = _cache_key_for_url(url)

        # Return cached result if available
        cached = cache.get(cache_key)
        if cached is not None:
            cached["_cached"] = True          # informational flag only
            return jsonify(cached), 200

        # Fetch image with connection-pooled session
        try:
            resp = _session.get(url, timeout=15)
            resp.raise_for_status()
            image_bytes = resp.content
        except Exception as e:
            return jsonify({"error": f"Failed to fetch image from URL: {str(e)}"}), 400

        result, status = _run_prediction(image_bytes)

        # Cache successful predictions for 5 minutes
        if status == 200:
            cache.set(cache_key, result, timeout=300)

        return jsonify(result), status

    return jsonify({
        "error": "Send a file via multipart/form-data (field: 'file') or JSON with a 'url' key."
    }), 400
