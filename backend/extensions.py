"""
extensions.py
=============
Shared Flask extension instances.
Initialised here (without an app) and bound to the app
via init_app() inside create_app() in app.py.

This breaks the circular-import cycle:
    app.py  →  routes/*.py  →  extensions.py  (no back-reference to app.py)
"""

from flask_caching import Cache
from flask_compress import Compress

# Create extension objects here; call .init_app(app) in create_app()
cache    = Cache()
compress = Compress()
