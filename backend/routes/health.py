"""
Health Check Route
==================
Simple endpoint to verify the API is alive.
GET /health → returns status + model info

Cached for 60 seconds so repeated polling from the frontend
hits memory instead of recomputing and re-serialising JSON.
"""

from flask import Blueprint, jsonify
from extensions import cache   # shared Cache singleton (no circular import)
import time

health_bp = Blueprint("health", __name__)

# Track server start time for uptime reporting
START_TIME = time.time()


@health_bp.route("/health", methods=["GET"])
@cache.cached(timeout=60, key_prefix="health_check")
def health_check():
    """Return API health status and basic metadata (cached 60 s)."""
    uptime_seconds = int(time.time() - START_TIME)
    return jsonify({
        "status": "ok",
        "message": "AgriAI Backend is running 🌿",
        "uptime_seconds": uptime_seconds,
        "version": "1.0.0",
    }), 200
