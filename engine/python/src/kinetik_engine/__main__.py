from __future__ import annotations

import argparse

from .server import EngineService, create_fastapi_app, create_stdlib_http_server


def main() -> None:
    parser = argparse.ArgumentParser(description="Kinetik Python Sidecar Engine (Phases 0-3)")
    parser.add_argument(
        "--host",
        default="0.0.0.0",
        help="Adresse d'écoute (0.0.0.0 par défaut pour autoriser le Duo LAN & /live)",
    )
    parser.add_argument("--port", type=int, default=8765, help="Port d'écoute local")
    args = parser.parse_args()

    service = EngineService(host_port=args.port)
    print(f"[Kinetik LAN] Diffusion Web Live : {service.lan.live_web_url}")
    print(f"[Kinetik LAN] Code PIN Duo Gauthier & Aubin : {service.lan.pin_code}")

    try:
        import uvicorn

        app = create_fastapi_app(service)
        print(f"[Kinetik Engine] Démarrage FastAPI/Uvicorn sur http://{args.host}:{args.port}")
        uvicorn.run(app, host=args.host, port=args.port, log_level="info")
    except ImportError:
        server = create_stdlib_http_server(args.host, args.port, service)
        print(f"[Kinetik Engine] Démarrage serveur HTTP multi-thread sur http://{args.host}:{args.port}")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            service.lan.close()
            server.server_close()


if __name__ == "__main__":
    main()
