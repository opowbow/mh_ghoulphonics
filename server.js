import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PORT = Number(process.env.PORT) || 8080;
const HOST = '0.0.0.0'; // Mandatory for Cloud Run container healthchecks

const DEFAULT_GCS_BUCKET = process.env.GCS_BUCKET || '';
const GCS_OBJECT_NAME = process.env.GCS_OBJECT_NAME || 'monsterhigh-progress.json';
const DEFAULT_LOCAL_FILE =
  process.env.LOCAL_PROGRESS_FILE || path.join(__dirname, 'data', 'progress.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg'
};

function emptyProgressDoc() {
  return {
    activeUserId: 'chilli',
    customUsers: [],
    customWords: [],
    deletedWordIds: [],
    profiles: {},
    updatedAt: null
  };
}

/**
 * Merges incoming progress payload into existing stored state so multiple users/sessions
 * never overwrite another user's saved profile, custom user, or parent-added custom words.
 */
export function mergeProgressDocuments(existingDoc, incomingDoc) {
  const base = existingDoc && typeof existingDoc === 'object' ? existingDoc : emptyProgressDoc();
  const next = incomingDoc && typeof incomingDoc === 'object' ? incomingDoc : {};

  const customUserMap = new Map();
  for (const u of Array.isArray(base.customUsers) ? base.customUsers : []) {
    if (u && u.id) customUserMap.set(u.id, u);
  }
  for (const u of Array.isArray(next.customUsers) ? next.customUsers : []) {
    if (u && u.id) customUserMap.set(u.id, { ...customUserMap.get(u.id), ...u });
  }

  const deletedWordSet = new Set([
    ...(Array.isArray(base.deletedWordIds) ? base.deletedWordIds : []),
    ...(Array.isArray(next.deletedWordIds) ? next.deletedWordIds : [])
  ]);

  const customWordMap = new Map();
  for (const w of Array.isArray(base.customWords) ? base.customWords : []) {
    if (w && w.id && !deletedWordSet.has(w.id)) customWordMap.set(w.id, w);
  }
  for (const w of Array.isArray(next.customWords) ? next.customWords : []) {
    if (w && w.id && !deletedWordSet.has(w.id)) {
      customWordMap.set(w.id, { ...customWordMap.get(w.id), ...w });
    }
  }

  const mergedProfiles = { ...(base.profiles || {}) };
  if (next.profiles && typeof next.profiles === 'object') {
    for (const [uid, incomingProf] of Object.entries(next.profiles)) {
      if (!incomingProf || typeof incomingProf !== 'object') continue;
      const prevProf = mergedProfiles[uid] || {};
      const prevTs = prevProf.updatedAt ? Date.parse(prevProf.updatedAt) || 0 : 0;
      const nextTs = incomingProf.updatedAt ? Date.parse(incomingProf.updatedAt) || 0 : Date.now();

      // Union unlocked cards & completed stories, while taking latest level/session cursor
      const unlockedSet = new Set([
        ...(Array.isArray(prevProf.unlockedIds) ? prevProf.unlockedIds : []),
        ...(Array.isArray(incomingProf.unlockedIds) ? incomingProf.unlockedIds : [])
      ]);
      const storiesSet = new Set([
        ...(Array.isArray(prevProf.completedStoryLevels) ? prevProf.completedStoryLevels : []),
        ...(Array.isArray(incomingProf.completedStoryLevels) ? incomingProf.completedStoryLevels : [])
      ]);

      const newer = nextTs >= prevTs ? incomingProf : prevProf;
      mergedProfiles[uid] = {
        ...prevProf,
        ...newer,
        stars: Math.max(Number(prevProf.stars) || 0, Number(incomingProf.stars) || 0),
        unlockedIds: Array.from(unlockedSet),
        completedStoryLevels: Array.from(storiesSet),
        updatedAt: new Date(Math.max(prevTs, nextTs)).toISOString()
      };
    }
  }

  return {
    activeUserId: next.activeUserId || base.activeUserId || 'chilli',
    customUsers: Array.from(customUserMap.values()),
    customWords: Array.from(customWordMap.values()),
    deletedWordIds: Array.from(deletedWordSet),
    profiles: mergedProfiles,
    updatedAt: new Date().toISOString()
  };
}

class CloudOrLocalProgressStore {
  constructor({ gcsBucket = DEFAULT_GCS_BUCKET, localFilePath = DEFAULT_LOCAL_FILE } = {}) {
    this.gcsBucket = gcsBucket;
    this.localFilePath = localFilePath;
    this.cachedToken = null;
    this.tokenExpiresAtMs = 0;
    this.writeChain = Promise.resolve();
  }

  async _getMetadataAccessToken() {
    const now = Date.now();
    if (this.cachedToken && now < this.tokenExpiresAtMs - 60_000) {
      return this.cachedToken;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1800);
    try {
      const resp = await fetch(
        'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
        {
          headers: { 'Metadata-Flavor': 'Google' },
          signal: controller.signal
        }
      );
      if (!resp.ok) throw new Error(`Metadata token HTTP ${resp.status}`);
      const data = await resp.json();
      this.cachedToken = data.access_token;
      this.tokenExpiresAtMs = now + (Number(data.expires_in) || 3000) * 1000;
      return this.cachedToken;
    } finally {
      clearTimeout(timeout);
    }
  }

  async _readFromGcs() {
    const token = await this._getMetadataAccessToken();
    const url = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(
      this.gcsBucket
    )}/o/${encodeURIComponent(GCS_OBJECT_NAME)}?alt=media`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (resp.status === 404) {
      return emptyProgressDoc();
    }
    if (!resp.ok) {
      throw new Error(`GCS read failed with HTTP ${resp.status}`);
    }
    return await resp.json();
  }

  async _writeToGcs(doc) {
    const token = await this._getMetadataAccessToken();
    const url = `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(
      this.gcsBucket
    )}/o?uploadType=media&name=${encodeURIComponent(GCS_OBJECT_NAME)}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json; charset=utf-8'
      },
      body: JSON.stringify(doc)
    });
    if (!resp.ok) {
      throw new Error(`GCS write failed with HTTP ${resp.status}`);
    }
  }

  _readFromLocalFile() {
    try {
      if (!fs.existsSync(this.localFilePath)) return emptyProgressDoc();
      const raw = fs.readFileSync(this.localFilePath, 'utf8');
      return JSON.parse(raw);
    } catch {
      return emptyProgressDoc();
    }
  }

  _writeToLocalFile(doc) {
    const dir = path.dirname(this.localFilePath);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(this.localFilePath, JSON.stringify(doc, null, 2), 'utf8');
  }

  async load() {
    if (this.gcsBucket) {
      try {
        const data = await this._readFromGcs();
        return { data, backend: 'gcs' };
      } catch (err) {
        console.warn('GCS read fallback to local file:', err.message);
      }
    }
    return { data: this._readFromLocalFile(), backend: 'local' };
  }

  saveMerged(incomingPayload) {
    const op = this.writeChain.then(async () => {
      const { data: current, backend: readBackend } = await this.load();
      const merged = mergeProgressDocuments(current, incomingPayload);

      if (this.gcsBucket && readBackend === 'gcs') {
        try {
          await this._writeToGcs(merged);
          return { data: merged, backend: 'gcs' };
        } catch (err) {
          console.warn('GCS write fallback to local file:', err.message);
        }
      }
      this._writeToLocalFile(merged);
      return { data: merged, backend: 'local' };
    });
    this.writeChain = op.catch(() => {});
    return op;
  }
}

function readJsonBody(req, maxBytes = 256 * 1024) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

export function createAppServer(options = {}) {
  const store = new CloudOrLocalProgressStore(options);

  return http.createServer(async (req, res) => {
    const reqUrl = (req.url || '/').split('?')[0];

    if (reqUrl === '/healthz' || reqUrl === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, gcsConfigured: Boolean(store.gcsBucket) }));
      return;
    }

    if (reqUrl === '/api/progress' && req.method === 'GET') {
      try {
        const result = await store.load();
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store'
        });
        res.end(JSON.stringify({ ok: true, backend: result.backend, state: result.data }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
      return;
    }

    if (reqUrl === '/api/progress' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const result = await store.saveMerged(body);
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store'
        });
        res.end(JSON.stringify({ ok: true, backend: result.backend, state: result.data }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
      return;
    }

    const relPath = reqUrl === '/' ? 'index.html' : reqUrl.replace(/^\/+/, '');
    const safePath = path.normalize(path.join(__dirname, relPath));

    if (!safePath.startsWith(__dirname)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    fs.readFile(safePath, (err, content) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const ext = path.extname(safePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache'
      });
      res.end(content);
    });
  });
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  const server = createAppServer();
  const startServer = (port, attemptsLeft = 5) => {
    const onError = (err) => {
      server.removeListener('listening', onListening);
      if (err.code === 'EADDRINUSE' && !process.env.PORT && attemptsLeft > 0) {
        startServer(port + 1, attemptsLeft - 1);
      } else {
        throw err;
      }
    };
    const onListening = () => {
      server.removeListener('error', onError);
      const actualPort = server.address().port;
      console.log(`Monster High GhoulPhonics server listening on http://${HOST}:${actualPort}`);
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, HOST);
  };
  startServer(DEFAULT_PORT);
}
