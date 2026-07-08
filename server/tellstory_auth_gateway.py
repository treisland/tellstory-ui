#!/usr/bin/env python3
"""Small OIDC session gateway for serving the static TellStory UI.

This protects a static web root with app-owned OIDC browser sessions. It is
intended for self-hosted deployments where the public/default app can remain
static while a protected hostname uses Authentik or another OIDC provider.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import http.server
import json
import mimetypes
import os
import secrets
import ssl
import time
import urllib.error
import urllib.parse
import urllib.request
from http import HTTPStatus
from pathlib import Path

try:
    from authlib.jose import JsonWebKey, JsonWebToken
except Exception:  # pragma: no cover - dependency is required only at runtime
    JsonWebKey = None
    JsonWebToken = None


COOKIE_NAME = os.environ.get("TELLSTORY_SESSION_COOKIE", "tellstory_auth")
STATE_COOKIE = os.environ.get("TELLSTORY_STATE_COOKIE", "tellstory_oidc_state")
STATIC_ROOT = Path(os.environ.get("TELLSTORY_STATIC_ROOT", "/var/www/tellstory-ui")).resolve()
LISTEN_HOST = os.environ.get("TELLSTORY_AUTH_HOST", "127.0.0.1")
LISTEN_PORT = int(os.environ.get("TELLSTORY_AUTH_PORT", "8120"))
ISSUER_URL = os.environ.get("OIDC_ISSUER_URL", "").rstrip("/") + "/"
CLIENT_ID = os.environ.get("OIDC_CLIENT_ID", "")
CLIENT_SECRET = os.environ.get("OIDC_CLIENT_SECRET", "")
REDIRECT_URI = os.environ.get("OIDC_REDIRECT_URI", "")
_ALLOWED_REDIRECTS_RAW = os.environ.get("OIDC_REDIRECT_URIS") or os.environ.get("TELLSTORY_ALLOWED_REDIRECT_URIS", "")
ALLOWED_REDIRECT_URIS = [u.strip() for u in _ALLOWED_REDIRECTS_RAW.replace(",", "\n").splitlines() if u.strip()]
if REDIRECT_URI and REDIRECT_URI not in ALLOWED_REDIRECT_URIS:
    ALLOWED_REDIRECT_URIS.append(REDIRECT_URI)
SESSION_SECRET = os.environ.get("TELLSTORY_SESSION_SECRET") or os.environ.get("ASSETLIBRARY_SESSION_SECRET", "")
SESSION_TTL = int(os.environ.get("TELLSTORY_SESSION_TTL_SECONDS", "28800"))

_DISCOVERY = None
_JWKS = None


def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")


def unb64url(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode((data + padding).encode("ascii"))


def sign_payload(payload: dict) -> str:
    raw = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    body = b64url(raw)
    sig = hmac.new(SESSION_SECRET.encode("utf-8"), body.encode("ascii"), hashlib.sha256).digest()
    return body + "." + b64url(sig)


def unsign_payload(value: str) -> dict | None:
    if not value or "." not in value:
        return None
    body, sig = value.rsplit(".", 1)
    expected = b64url(hmac.new(SESSION_SECRET.encode("utf-8"), body.encode("ascii"), hashlib.sha256).digest())
    if not hmac.compare_digest(sig, expected):
        return None
    try:
        return json.loads(unb64url(body).decode("utf-8"))
    except Exception:
        return None


def fetch_json(url: str, headers: dict | None = None, data: bytes | None = None) -> dict:
    req = urllib.request.Request(url, data=data, headers=headers or {})
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.loads(resp.read().decode("utf-8"))


def discovery() -> dict:
    global _DISCOVERY
    if _DISCOVERY is None:
        if not ISSUER_URL:
            raise RuntimeError("OIDC_ISSUER_URL is required")
        _DISCOVERY = fetch_json(urllib.parse.urljoin(ISSUER_URL, ".well-known/openid-configuration"))
    return _DISCOVERY


def jwks() -> dict:
    global _JWKS
    if _JWKS is None:
        _JWKS = fetch_json(discovery()["jwks_uri"])
    return _JWKS


def require_config() -> None:
    missing = []
    for name, value in [
        ("OIDC_ISSUER_URL", ISSUER_URL),
        ("OIDC_CLIENT_ID", CLIENT_ID),
        ("OIDC_CLIENT_SECRET", CLIENT_SECRET),
        ("OIDC_REDIRECT_URI", REDIRECT_URI),
        ("TELLSTORY_SESSION_SECRET", SESSION_SECRET),
    ]:
        if not value:
            missing.append(name)
    if missing:
        raise RuntimeError("Missing required config: " + ", ".join(missing))
    if JsonWebKey is None or JsonWebToken is None:
        raise RuntimeError("python3-authlib is required for OIDC token validation")


def cookie_value(header: str | None, name: str) -> str:
    if not header:
        return ""
    for part in header.split(";"):
        part = part.strip()
        if part.startswith(name + "="):
            return urllib.parse.unquote(part[len(name) + 1:])
    return ""


def cookie_header(name: str, value: str, max_age: int, path: str = "/") -> str:
    secure = "; Secure" if REDIRECT_URI.startswith("https://") else ""
    return f"{name}={urllib.parse.quote(value)}; Path={path}; Max-Age={max_age}; HttpOnly; SameSite=Lax{secure}"


def validate_id_token(id_token: str, nonce: str) -> dict:
    jwt = JsonWebToken(["RS256"])
    key_set = JsonWebKey.import_key_set(jwks())
    claims_options = {
        "iss": {"essential": True, "value": ISSUER_URL},
        "aud": {"essential": True, "value": CLIENT_ID},
        "exp": {"essential": True},
        "nonce": {"essential": True, "value": nonce},
    }
    claims = jwt.decode(id_token, key_set, claims_options=claims_options)
    claims.validate()
    return dict(claims)


def exchange_code(code: str, redirect_uri: str) -> dict:
    body = urllib.parse.urlencode({
        "grant_type": "authorization_code",
        "code": code,
        "redirect_uri": redirect_uri,
    }).encode("utf-8")
    basic = base64.b64encode((CLIENT_ID + ":" + CLIENT_SECRET).encode("utf-8")).decode("ascii")
    return fetch_json(discovery()["token_endpoint"], {
        "Authorization": "Basic " + basic,
        "Content-Type": "application/x-www-form-urlencoded",
        "Accept": "application/json",
    }, body)


class Gateway(http.server.SimpleHTTPRequestHandler):
    server_version = "TellStoryAuthGateway/1.0"

    def log_message(self, fmt: str, *args) -> None:
        print("%s - - [%s] %s" % (self.client_address[0], self.log_date_time_string(), fmt % args), flush=True)

    def current_session(self) -> dict | None:
        payload = unsign_payload(cookie_value(self.headers.get("Cookie"), COOKIE_NAME))
        if not payload or payload.get("exp", 0) < int(time.time()):
            return None
        return payload

    def redirect(self, location: str, cookies: list[str] | None = None) -> None:
        self.send_response(HTTPStatus.FOUND)
        self.send_header("Location", location)
        for c in cookies or []:
            self.send_header("Set-Cookie", c)
        self.end_headers()

    def request_redirect_uri(self) -> str:
        host = self.headers.get("X-Forwarded-Host") or self.headers.get("Host") or ""
        host = host.split(",", 1)[0].strip()
        if not host:
            return REDIRECT_URI
        candidate = "https://" + host + "/auth/callback"
        if candidate in ALLOWED_REDIRECT_URIS:
            return candidate
        return REDIRECT_URI

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/healthz":
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(b'{"ok":true}')
            return
        if parsed.path == "/favicon.ico":
            self.send_response(HTTPStatus.NO_CONTENT)
            self.end_headers()
            return
        if parsed.path in ("/favicon.svg", "/favicon.png"):
            return self.serve_static(parsed.path)
        if parsed.path == "/auth/login":
            return self.handle_login(parsed)
        if parsed.path == "/auth/callback":
            return self.handle_callback(parsed)
        if parsed.path == "/auth/logout":
            return self.handle_logout()
        if parsed.path == "/auth/me":
            return self.handle_me()
        if not self.current_session():
            next_url = self.path if self.path.startswith("/") else "/"
            return self.redirect("/auth/login?next=" + urllib.parse.quote(next_url))
        return self.serve_static(parsed.path)

    def do_HEAD(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/healthz":
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            return
        if parsed.path == "/favicon.ico":
            self.send_response(HTTPStatus.NO_CONTENT)
            self.end_headers()
            return
        if parsed.path in ("/favicon.svg", "/favicon.png"):
            return self.serve_static(parsed.path, head_only=True)
        if not self.current_session():
            next_url = self.path if self.path.startswith("/") else "/"
            return self.redirect("/auth/login?next=" + urllib.parse.quote(next_url))
        return self.serve_static(parsed.path, head_only=True)

    def handle_login(self, parsed) -> None:
        query = urllib.parse.parse_qs(parsed.query)
        next_url = query.get("next", ["/"])[0]
        if not next_url.startswith("/"):
            next_url = "/"
        state = secrets.token_urlsafe(24)
        nonce = secrets.token_urlsafe(24)
        redirect_uri = self.request_redirect_uri()
        state_payload = sign_payload({
            "state": state,
            "nonce": nonce,
            "next": next_url,
            "redirect_uri": redirect_uri,
            "iat": int(time.time())
        })
        auth_url = discovery()["authorization_endpoint"] + "?" + urllib.parse.urlencode({
            "response_type": "code",
            "client_id": CLIENT_ID,
            "redirect_uri": redirect_uri,
            "scope": "openid profile email",
            "state": state,
            "nonce": nonce,
        })
        self.redirect(auth_url, [cookie_header(STATE_COOKIE, state_payload, 600, "/auth")])

    def handle_callback(self, parsed) -> None:
        query = urllib.parse.parse_qs(parsed.query)
        if "error" in query:
            self.send_error(HTTPStatus.UNAUTHORIZED, query.get("error_description", query["error"])[0])
            return
        state_cookie = unsign_payload(cookie_value(self.headers.get("Cookie"), STATE_COOKIE))
        if not state_cookie or state_cookie.get("state") != query.get("state", [""])[0]:
            self.send_error(HTTPStatus.UNAUTHORIZED, "Invalid OIDC state")
            return
        try:
            tokens = exchange_code(query.get("code", [""])[0], state_cookie.get("redirect_uri") or REDIRECT_URI)
            claims = validate_id_token(tokens["id_token"], state_cookie["nonce"])
        except Exception as exc:
            self.send_error(HTTPStatus.UNAUTHORIZED, "OIDC callback failed: " + str(exc))
            return
        now = int(time.time())
        session = sign_payload({
            "sub": claims.get("sub"),
            "email": claims.get("email", ""),
            "name": claims.get("name") or claims.get("preferred_username") or claims.get("email") or "User",
            "iat": now,
            "exp": now + SESSION_TTL,
        })
        self.redirect(state_cookie.get("next", "/"), [
            cookie_header(COOKIE_NAME, session, SESSION_TTL, "/"),
            cookie_header(STATE_COOKIE, "", 0, "/auth"),
        ])

    def handle_logout(self) -> None:
        end_session = discovery().get("end_session_endpoint", "")
        cookies = [cookie_header(COOKIE_NAME, "", 0, "/")]
        self.redirect(end_session or "/auth/login", cookies)

    def handle_me(self) -> None:
        session = self.current_session()
        if not session:
            self.send_response(HTTPStatus.UNAUTHORIZED)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(b'{"authenticated":false}')
            return
        payload = {
            "authenticated": True,
            "user": {
                "name": session.get("name") or "User",
                "email": session.get("email") or "",
            },
            "provider": {
                "type": "oidc",
                "issuer": ISSUER_URL,
            },
            "expiresAt": session.get("exp", 0),
        }
        body = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def serve_static(self, request_path: str, head_only: bool = False) -> None:
        rel = urllib.parse.unquote(request_path).lstrip("/")
        if not rel:
            rel = "index.html"
        target = (STATIC_ROOT / rel).resolve()
        has_extension = bool(Path(rel).suffix)
        if STATIC_ROOT not in target.parents and target != STATIC_ROOT:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        if target.is_dir():
            target = target / "index.html"
        if not target.exists() or not target.is_file():
            if has_extension:
                self.send_error(HTTPStatus.NOT_FOUND)
                return
            target = STATIC_ROOT / "index.html"
        ctype = mimetypes.guess_type(str(target))[0] or "application/octet-stream"
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(target.stat().st_size))
        self.send_header("Cache-Control", "no-store" if target.name == "index.html" else "public, max-age=3600")
        self.end_headers()
        if head_only:
            return
        with target.open("rb") as f:
            self.wfile.write(f.read())


def main() -> None:
    require_config()
    discovery()
    print(f"TellStory auth gateway listening on {LISTEN_HOST}:{LISTEN_PORT}, static={STATIC_ROOT}", flush=True)
    http.server.ThreadingHTTPServer((LISTEN_HOST, LISTEN_PORT), Gateway).serve_forever()


if __name__ == "__main__":
    main()
