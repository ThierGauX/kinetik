from __future__ import annotations

from .server import create_fastapi_app

try:
    app = create_fastapi_app()
except ImportError:
    app = None
