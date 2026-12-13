"""
Athar Al-Khair (أثر الخير) — Automated Route & AI Assistant Smoke Test Suite
Uses Python standard library only (urllib, json, time, sys).
Usage: python scripts/test_app.py [base_url]
Default base_url: http://127.0.0.1:3000
"""

import json
import sys
import time
import urllib.error
import urllib.request

BASE_URL = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:3000"

GET_ROUTES = [
    "/",
    "/blood",
    "/prayer",
    "/quran",
    "/adhkar",
    "/radio",
    "/about",
    "/manifest.json",
]


def test_get_route(path: str) -> tuple[bool, int, float, str]:
    url = f"{BASE_URL}{path}"
    start = time.perf_counter()
    try:
        req = urllib.request.Request(url, method="GET")
        with urllib.request.urlopen(req, timeout=15) as resp:
            elapsed_ms = (time.perf_counter() - start) * 1000
            body = resp.read().decode("utf-8", errors="ignore")
            if path == "/manifest.json":
                data = json.loads(body)
                ok = resp.status == 200 and data.get("theme_color") == "#0F4C3A"
            else:
                ok = resp.status == 200 and len(body) > 200
            return ok, resp.status, elapsed_ms, "OK" if ok else "Unexpected body"
    except urllib.error.HTTPError as e:
        elapsed_ms = (time.perf_counter() - start) * 1000
        return False, e.code, elapsed_ms, str(e)
    except Exception as e:
        elapsed_ms = (time.perf_counter() - start) * 1000
        return False, 0, elapsed_ms, str(e)


def test_assistant_api() -> tuple[bool, int, float, str]:
    url = f"{BASE_URL}/api/assistant"
    payload = json.dumps(
        {"action": "chat", "message": "ما هي شروط التبرع بالدم في مصر؟"}
    ).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    start = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            elapsed_ms = (time.perf_counter() - start) * 1000
            data = json.loads(resp.read().decode("utf-8"))
            reply = data.get("reply", "")
            ok = resp.status == 200 and len(reply) > 10
            detail = f"model={data.get('model')} key={data.get('keyUsed')}"
            return ok, resp.status, elapsed_ms, detail
    except urllib.error.HTTPError as e:
        elapsed_ms = (time.perf_counter() - start) * 1000
        return False, e.code, elapsed_ms, str(e)
    except Exception as e:
        elapsed_ms = (time.perf_counter() - start) * 1000
        return False, 0, elapsed_ms, str(e)


def main() -> int:
    print(f"\n=== Athar Al-Khair Test Report ({BASE_URL}) ===\n")
    passed = 0
    total = len(GET_ROUTES) + 1

    for route in GET_ROUTES:
        ok, status, ms, note = test_get_route(route)
        tag = "PASS" if ok else "FAIL"
        if ok:
            passed += 1
        print(f"[{tag}] GET {route:<16} | HTTP {status:<3} | {ms:6.1f} ms | {note}")

    ok, status, ms, note = test_assistant_api()
    tag = "PASS" if ok else "FAIL"
    if ok:
        passed += 1
    print(f"[{tag}] POST /api/assistant  | HTTP {status:<3} | {ms:6.1f} ms | {note}")

    print(f"\nSummary: {passed}/{total} checks passed.\n")
    return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(main())
