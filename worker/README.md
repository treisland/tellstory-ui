# TellStory Asset Worker

Cloudflare Worker that serves as the asset storage API for TellStory. Handles uploads/downloads to R2 with Firebase auth validation.

## Setup

1. Install Wrangler CLI: `npm install -g wrangler`
2. Login: `wrangler login`
3. Create R2 bucket: `wrangler r2 bucket create tellstory-assets`
4. Deploy: `wrangler deploy`

## Configuration

Edit `wrangler.toml`:
- `FIREBASE_PROJECT_ID` — Your Firebase project ID
- `CORS_ORIGIN` — Allowed origin for CORS (your app URL)
- `bucket_name` — R2 bucket name

For local development, add a `.dev.vars` file:
```
CORS_ORIGIN=http://localhost:3000
```

## Endpoints

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `POST` | `/api/upload` | Required | Get upload URL + check dedup |
| `PUT` | `/api/asset/{uid}/{hash}` | Required | Upload binary to R2 |
| `GET` | `/api/asset/{uid}/{hash}` | Public | Serve asset (immutable cache) |
| `DELETE` | `/api/asset/{uid}/{hash}` | Required | Remove asset |
| `GET` | `/api/health` | Public | Health check |

## Auth

Send Firebase ID token as `Authorization: Bearer <token>`. The Worker verifies it against Google's public JWKS endpoint.

## R2 Key Format

`{firebase_uid}/{sha256_content_hash}` — content-addressed, per-user dedup.

## Local Development

```bash
wrangler dev
```

Note: R2 bindings require `--remote` flag for actual R2 access:
```bash
wrangler dev --remote
```
