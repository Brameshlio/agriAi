# Gunicorn production configuration for AgriAI backend
# =====================================================
# Run with:  gunicorn -c gunicorn.conf.py app:app

import multiprocessing

# ── Worker / thread model ─────────────────────────────────────────────────────
# gthread worker: each worker is a process with N threads.
# Good fit for I/O-bound work (image fetching, Firestore calls) mixed with
# CPU-bound work (CNN inference). Torch releases the GIL during tensor ops,
# so threading gives real concurrency for mixed workloads.
worker_class   = "gthread"
workers        = 2                              # keep low; CNN model is large
threads        = 4                              # 4 threads per worker → 8 concurrent slots
worker_connections = 1000

# ── Network ───────────────────────────────────────────────────────────────────
bind           = "0.0.0.0:5000"
backlog        = 64

# ── Timeouts ─────────────────────────────────────────────────────────────────
# Inference + image fetch can take a few seconds; give it generous headroom.
timeout        = 60                             # worker kill timeout (s)
graceful_timeout = 30                           # SIGTERM → SIGKILL grace period
keepalive      = 5                              # keep-alive seconds on idle connections

# ── Logging ───────────────────────────────────────────────────────────────────
accesslog      = "-"                            # stdout
errorlog       = "-"                            # stderr
loglevel       = "info"
access_log_format = '%(h)s %(r)s %(s)s %(b)sB %(Dms)sms'

# ── Process naming ────────────────────────────────────────────────────────────
proc_name      = "agriai-backend"

# ── Security ─────────────────────────────────────────────────────────────────
limit_request_line   = 4094
limit_request_fields = 100
