#!/usr/bin/env python3
"""Zero-dependency uptime & latency probe for the chinmaydhok.com ecosystem."""
from __future__ import annotations

import json
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ENDPOINTS = [
    {"id": "portfolio", "name": "Portfolio (chinmaydhok.com)", "url": "https://chinmaydhok.com/", "expect": [200]},
    {"id": "hub", "name": "Zero-Trust Hub API", "url": "https://hub.chinmaydhok.com/api/health", "expect": [200]},
    {"id": "learning", "name": "Learning Cloud Gate", "url": "https://learning.chinmaydhok.com/", "expect": [200, 302]},
    {"id": "analytics", "name": "First-Party Analytics Worker", "url": "https://analytics.chinmaydhok.com/health", "expect": [200]},
    {"id": "mcp", "name": "Hub MCP Worker", "url": "https://mcp.chinmaydhok.com/health", "expect": [200]},
    {"id": "bootcamp", "name": "Bootcamp Redirect", "url": "https://bootcamp.chinmaydhok.com/", "expect": [200, 301, 302]},
    {"id": "cost-monitor", "name": "Cost Monitor Collector (Cloud Run)", "url": "https://cost-monitor-collector-saijouud3q-uc.a.run.app/health", "expect": [200]},
    {"id": "ambient-macro", "name": "Ambient Macro Engine (Cloud Run)", "url": "https://ambient-macro-engine-x7zw5hxsga-el.a.run.app/health", "expect": [200]},
]

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "status.json"
MAX_HISTORY = 96  # ~24h at 15m cadence; keeps repo tiny


def probe(url: str, expected: list[int]) -> tuple[bool, int, int]:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "chinmaydhok-status/1.0 (+https://github.com/chinmay-dhok/status)"},
        method="GET",
    )
    t0 = time.monotonic()
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            code = int(resp.status)
    except urllib.error.HTTPError as e:
        code = int(e.code)
    except Exception:
        ms = int((time.monotonic() - t0) * 1000)
        return False, 0, ms
    ms = int((time.monotonic() - t0) * 1000)
    return (code in expected or (200 <= code < 400)), code, ms


def main() -> None:
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    existing_map: dict[str, list[dict]] = {}
    if DATA_PATH.exists():
        try:
            old = json.loads(DATA_PATH.read_text(encoding="utf-8"))
            for svc in old.get("services", []):
                existing_map[svc["id"]] = svc.get("history", [])
        except Exception:
            pass

    services = []
    for ep in ENDPOINTS:
        up, code, ms = probe(ep["url"], ep["expect"])
        hist = list(existing_map.get(ep["id"], []))
        hist.append({"ts": now_iso, "up": up, "code": code, "ms": ms})
        hist = hist[-MAX_HISTORY:]
        pct = round((sum(1 for h in hist if h.get("up")) / len(hist)) * 100, 2)
        services.append({
            "id": ep["id"],
            "name": ep["name"],
            "url": ep["url"],
            "up": up,
            "statusCode": code,
            "latencyMs": ms,
            "uptimePct": pct,
            "history": hist,
        })

    DATA_PATH.parent.mkdir(parents=True, exist_ok=True)
    DATA_PATH.write_text(
        json.dumps({"updatedAt": now_iso, "services": services}, indent=2) + "\n",
        encoding="utf-8",
    )
    up_total = sum(1 for s in services if s["up"])
    print(f"Probed {len(services)} endpoints: {up_total}/{len(services)} up at {now_iso}")


if __name__ == "__main__":
    main()
