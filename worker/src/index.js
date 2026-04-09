/**
 * TellStory Asset Worker
 * Cloudflare Worker with R2 binding for asset storage.
 *
 * Endpoints:
 *   POST /api/upload    — Get presigned upload URL (requires auth)
 *   GET  /api/asset/:uid/:hash — Serve asset from R2 (public, cacheable)
 *   DELETE /api/asset/:uid/:hash — Remove asset from R2 (requires auth)
 *   GET  /api/health    — Health check
 *
 * Auth: Firebase ID token verified via Google JWKS.
 * R2 key format: {uid}/{contentHash}
 */

// Google's public keys for Firebase token verification
const GOOGLE_CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let cachedCerts = null;
let certsExpiry = 0;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    // CORS headers
    const corsOrigin = env.CORS_ORIGIN || '*';
    const corsHeaders = {
      'Access-Control-Allow-Origin': corsOrigin,
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '86400',
    };

    // Preflight
    if (method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    try {
      // Health check
      if (path === '/api/health') {
        return json({ status: 'ok', timestamp: Date.now() }, corsHeaders);
      }

      // GET /api/platform/catalog — serve platform asset catalog (public, cached)
      if (method === 'GET' && path === '/api/platform/catalog') {
        return handlePlatformCatalog(env, corsHeaders);
      }

      // GET /api/platform/asset/:id — serve platform asset binary (public, cached)
      if (method === 'GET' && path.startsWith('/api/platform/asset/')) {
        return handlePlatformAsset(env, corsHeaders, path);
      }

      // POST /api/upload — get upload URL
      if (method === 'POST' && path === '/api/upload') {
        return handleUpload(request, env, corsHeaders);
      }

      // PUT /api/asset/:uid/:hash — direct upload to R2
      if (method === 'PUT' && path.startsWith('/api/asset/')) {
        return handlePutAsset(request, env, corsHeaders, path);
      }

      // GET /api/asset/:uid/:hash — serve asset
      if (method === 'GET' && path.startsWith('/api/asset/')) {
        return handleGetAsset(request, env, corsHeaders, path);
      }

      // DELETE /api/asset/:uid/:hash — remove asset
      if (method === 'DELETE' && path.startsWith('/api/asset/')) {
        return handleDeleteAsset(request, env, corsHeaders, path);
      }

      return json({ error: 'Not found' }, corsHeaders, 404);
    } catch (err) {
      return json({ error: err.message || 'Internal error' }, corsHeaders, 500);
    }
  }
};

// ── Upload Handler ──────────────────────────────────────────

async function handleUpload(request, env, corsHeaders) {
  // Verify auth
  const uid = await verifyToken(request, env);
  if (!uid) {
    return json({ error: 'Unauthorized' }, corsHeaders, 401);
  }

  const body = await request.json();
  const { hash, mimeType, size } = body;

  if (!hash || !mimeType) {
    return json({ error: 'Missing hash or mimeType' }, corsHeaders, 400);
  }

  // Size limit: 50MB
  if (size && size > 50 * 1024 * 1024) {
    return json({ error: 'File too large (max 50MB)' }, corsHeaders, 400);
  }

  const r2Key = `${uid}/${hash}`;

  // Check if already exists (content-addressed dedup)
  const existing = await env.ASSETS_BUCKET.head(r2Key);
  if (existing) {
    const workerUrl = new URL(request.url);
    const cloudUrl = `${workerUrl.origin}/api/asset/${uid}/${hash}`;
    return json({ cloudUrl, alreadyExists: true }, corsHeaders);
  }

  // For direct upload: client will PUT to this worker URL
  // (R2 presigned URLs require the S3 API which needs credentials in the Worker)
  const uploadUrl = `${new URL(request.url).origin}/api/asset/${uid}/${hash}`;
  const cloudUrl = uploadUrl;

  return json({ uploadUrl, cloudUrl, method: 'PUT', headers: { 'Content-Type': mimeType } }, corsHeaders);
}

// ── PUT /api/asset/:uid/:hash — Direct upload to R2 ────────

async function handlePutAsset(request, env, corsHeaders, path) {
  const uid = await verifyToken(request, env);
  if (!uid) {
    return json({ error: 'Unauthorized' }, corsHeaders, 401);
  }

  const parts = path.replace('/api/asset/', '').split('/');
  if (parts.length !== 2) {
    return json({ error: 'Invalid path' }, corsHeaders, 400);
  }

  const [pathUid, hash] = parts;

  // Ensure user can only write to their own namespace
  if (pathUid !== uid) {
    return json({ error: 'Forbidden' }, corsHeaders, 403);
  }

  const r2Key = `${uid}/${hash}`;
  const contentType = request.headers.get('Content-Type') || 'application/octet-stream';

  await env.ASSETS_BUCKET.put(r2Key, request.body, {
    httpMetadata: { contentType }
  });

  return json({ ok: true, key: r2Key }, corsHeaders);
}

// ── GET /api/asset/:uid/:hash — Serve from R2 ──────────────

async function handleGetAsset(request, env, corsHeaders, path) {
  const parts = path.replace('/api/asset/', '').split('/');
  if (parts.length !== 2) {
    return json({ error: 'Invalid path' }, corsHeaders, 400);
  }

  const [uid, hash] = parts;
  const r2Key = `${uid}/${hash}`;

  const object = await env.ASSETS_BUCKET.get(r2Key);
  if (!object) {
    return json({ error: 'Asset not found' }, corsHeaders, 404);
  }

  const headers = new Headers(corsHeaders);
  headers.set('Content-Type', object.httpMetadata?.contentType || 'application/octet-stream');
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('ETag', `"${hash}"`);

  return new Response(object.body, { status: 200, headers });
}

// ── DELETE /api/asset/:uid/:hash — Remove from R2 ──────────

async function handleDeleteAsset(request, env, corsHeaders, path) {
  const uid = await verifyToken(request, env);
  if (!uid) {
    return json({ error: 'Unauthorized' }, corsHeaders, 401);
  }

  const parts = path.replace('/api/asset/', '').split('/');
  if (parts.length !== 2) {
    return json({ error: 'Invalid path' }, corsHeaders, 400);
  }

  const [pathUid, hash] = parts;
  if (pathUid !== uid) {
    return json({ error: 'Forbidden' }, corsHeaders, 403);
  }

  await env.ASSETS_BUCKET.delete(`${uid}/${hash}`);
  return json({ ok: true }, corsHeaders);
}

// ── Platform Catalog (public, no auth) ─────────────────────

async function handlePlatformCatalog(env, corsHeaders) {
  const object = await env.ASSETS_BUCKET.get('platform/catalog.json');
  if (!object) {
    return json({ error: 'Platform catalog not found' }, corsHeaders, 404);
  }

  const headers = new Headers(corsHeaders);
  headers.set('Content-Type', 'application/json');
  headers.set('Cache-Control', 'public, max-age=300'); // 5 min cache

  return new Response(object.body, { status: 200, headers });
}

async function handlePlatformAsset(env, corsHeaders, path) {
  const assetId = path.replace('/api/platform/asset/', '');
  if (!assetId) {
    return json({ error: 'Missing asset ID' }, corsHeaders, 400);
  }

  const object = await env.ASSETS_BUCKET.get(`platform/assets/${assetId}`);
  if (!object) {
    return json({ error: 'Platform asset not found' }, corsHeaders, 404);
  }

  const headers = new Headers(corsHeaders);
  headers.set('Content-Type', object.httpMetadata?.contentType || 'application/octet-stream');
  headers.set('Cache-Control', 'public, max-age=86400, immutable');
  headers.set('ETag', `"${assetId}"`);

  return new Response(object.body, { status: 200, headers });
}

// ── Firebase Token Verification ─────────────────────────────

async function verifyToken(request, env) {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;

  const token = authHeader.substring(7);
  const projectId = env.FIREBASE_PROJECT_ID || 'tellstory-ui';

  try {
    // Decode JWT header to get kid
    const [headerB64] = token.split('.');
    const header = JSON.parse(atob(headerB64.replace(/-/g, '+').replace(/_/g, '/')));
    const kid = header.kid;
    if (!kid) return null;

    // Fetch Google's public keys (cached)
    const certs = await getGoogleCerts();
    const certPem = certs[kid];
    if (!certPem) return null;

    // Import the public key
    const key = await importPublicKey(certPem);

    // Verify the JWT signature
    const [, payloadB64, signatureB64] = token.split('.');
    const signedData = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const signature = base64UrlToBuffer(signatureB64);

    const valid = await crypto.subtle.verify(
      { name: 'RSASSA-PKCS1-v1_5' },
      key,
      signature,
      signedData
    );

    if (!valid) return null;

    // Decode and validate payload
    const payload = JSON.parse(atob(payloadB64.replace(/-/g, '+').replace(/_/g, '/')));
    const now = Math.floor(Date.now() / 1000);

    if (payload.exp < now) return null;          // expired
    if (payload.iat > now + 300) return null;    // issued in the future (clock skew tolerance)
    if (payload.aud !== projectId) return null;   // wrong audience
    if (!payload.sub) return null;                // no user ID

    return payload.sub; // This is the Firebase UID
  } catch (err) {
    console.error('Token verification failed:', err);
    return null;
  }
}

async function getGoogleCerts() {
  const now = Date.now();
  if (cachedCerts && now < certsExpiry) return cachedCerts;

  const resp = await fetch(GOOGLE_CERTS_URL);
  cachedCerts = await resp.json();

  // Cache for 1 hour (Google rotates keys ~daily)
  certsExpiry = now + 3600000;
  return cachedCerts;
}

async function importPublicKey(pem) {
  const pemBody = pem
    .replace('-----BEGIN CERTIFICATE-----', '')
    .replace('-----END CERTIFICATE-----', '')
    .replace(/\s/g, '');
  const binary = Uint8Array.from(atob(pemBody), c => c.charCodeAt(0));

  // Extract the public key from the X.509 certificate
  // The SubjectPublicKeyInfo starts after the certificate wrapper
  // For simplicity, use the raw certificate import
  return crypto.subtle.importKey(
    'raw',
    binary,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  ).catch(() => {
    // Fallback: try SPKI format extraction
    // X.509 certs need parsing — use the full cert
    return crypto.subtle.importKey(
      'spki',
      extractSPKI(binary),
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
  });
}

// Simple ASN.1 SPKI extraction from X.509 DER certificate
function extractSPKI(certDer) {
  // Find the SubjectPublicKeyInfo sequence in the certificate
  // This is a simplified extraction that works for RSA keys
  const cert = certDer;

  // Look for the RSA OID: 1.2.840.113549.1.1.1 (06 09 2A 86 48 86 F7 0D 01 01 01)
  const rsaOid = [0x06, 0x09, 0x2A, 0x86, 0x48, 0x86, 0xF7, 0x0D, 0x01, 0x01, 0x01];

  for (let i = 0; i < cert.length - rsaOid.length; i++) {
    let match = true;
    for (let j = 0; j < rsaOid.length; j++) {
      if (cert[i + j] !== rsaOid[j]) { match = false; break; }
    }
    if (match) {
      // Walk back to find the enclosing SEQUENCE
      // The SPKI starts with a SEQUENCE (0x30) before the AlgorithmIdentifier
      let seqStart = i - 2; // Skip AlgorithmIdentifier SEQUENCE tag+length
      while (seqStart > 0 && cert[seqStart] !== 0x30) seqStart--;
      if (seqStart > 0) seqStart--; // Include the outer SEQUENCE tag
      while (seqStart > 0 && cert[seqStart] !== 0x30) seqStart--;

      // Read the length to find the end
      const lengthByte = cert[seqStart + 1];
      let spkiLength;
      let dataStart;
      if (lengthByte < 0x80) {
        spkiLength = lengthByte;
        dataStart = seqStart + 2;
      } else if (lengthByte === 0x81) {
        spkiLength = cert[seqStart + 2];
        dataStart = seqStart + 3;
      } else if (lengthByte === 0x82) {
        spkiLength = (cert[seqStart + 2] << 8) | cert[seqStart + 3];
        dataStart = seqStart + 4;
      } else {
        continue;
      }

      return cert.slice(seqStart, dataStart + spkiLength);
    }
  }

  throw new Error('Could not extract SPKI from certificate');
}

function base64UrlToBuffer(b64url) {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padding = '='.repeat((4 - b64.length % 4) % 4);
  const binary = atob(b64 + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

// ── Helpers ─────────────────────────────────────────────────

function json(data, corsHeaders, status = 200) {
  const headers = new Headers(corsHeaders);
  headers.set('Content-Type', 'application/json');
  return new Response(JSON.stringify(data), { status, headers });
}
