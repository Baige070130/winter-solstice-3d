#!/usr/bin/env python3
"""冬至 · 本地 Python 服务器。

零第三方依赖，使用标准库 http.server：
    python app.py
    python app.py --port 8000 --no-browser

路由：
    /                   静态页面（index.html / css / js / vendor / py）
    /api/solstice       Python 现场计算的冬至时刻与倒计时
    /api/blessing       一句冬至祝福

在 GitHub Pages 上部署时，静态文件本身就能工作，不需要运行这个服务器。
"""
from __future__ import annotations

import argparse
import json
import random
import webbrowser
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

import build_data

ROOT = Path(__file__).resolve().parent


class SolsticeHandler(SimpleHTTPRequestHandler):
    server_version = "SolsticeHTTP/1.0"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        if self.path.startswith("/api/"):
            self.send_header("Cache-Control", "no-store")
        else:
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def _send_json(self, payload: dict, status: int = 200) -> None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/solstice":
            self._send_json(build_data.build_payload())
            return
        if path == "/api/blessing":
            now = datetime.now(build_data.CST)
            self._send_json(
                {
                    "date": now.strftime("%Y-%m-%d"),
                    "timezone": "Asia/Shanghai",
                    "blessing": random.choice(build_data.BLESSINGS),
                }
            )
            return
        super().do_GET()

    def log_message(self, fmt, *args):
        # 让本地终端日志简洁一些
        print("  %s - %s" % (self.address_string(), fmt % args))


def main() -> None:
    parser = argparse.ArgumentParser(description="冬至 · 本地 Python 服务器")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--no-browser", action="store_true", help="不要自动打开浏览器")
    args = parser.parse_args()

    build_data.write_data_js()
    url = f"http://{args.host}:{args.port}/"
    print("冬至 · Python 本地服务器")
    print(f"  页面：{url}")
    print(f"  数据：{url}api/solstice")
    print("  Ctrl+C 结束")
    if not args.no_browser:
        webbrowser.open(url)
    server = ThreadingHTTPServer((args.host, args.port), SolsticeHandler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n再见，记得吃一碗热汤圆。")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
