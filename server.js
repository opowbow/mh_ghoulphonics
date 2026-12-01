import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { URL, fileURLToPath } from 'node:url';
import {
  AZURE_OUTPUT_FORMAT,
  DEFAULT_AZURE_REGION,
  DEFAULT_AZURE_VOICE_FEMALE,
  DEFAULT_AZURE_VOICE_MALE,
  buildAzureSsml
} from './js/phonics-ipa.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Automatically load local `.env` (gitignored) if present without overriding explicit env vars
function loadDotEnvIfPresent(envPath = path.join(__dirname, '.env')) {
  try {
    if (!fs.existsSync(envPath)) return;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore .env read errors
  }
}
loadDotEnvIfPresent();

const DEFAULT_PORT = Number(process.env.PORT) || 8080;
const HOST = '0.0.0.0'; // Mandatory for Cloud Run container healthchecks

const DEFAULT_GCS_BUCKET = process.env.GCS_BUCKET || '';
const GCS_OBJECT_NAME = process.env.GCS_OBJECT_NAME || 'monsterhigh-progress.json';
const DEFAULT_LOCAL_FILE =
  process.env.LOCAL_PROGRESS_FILE || path.join(__dirname, 'data', 'progress.json');

const DEFAULT_AZURE_SPEECH_KEY = process.env.AZURE_SPEECH_KEY || '';
const DEFAULT_AZURE_SPEECH_REGION = process.env.AZURE_SPEECH_REGION || DEFAULT_AZURE_REGION;
const DEFAULT_AZURE_SPEECH_TTS_URL = process.env.AZURE_SPEECH_TTS_URL || '';
const DEFAULT_VOICE_FEMALE = process.env.AZURE_VOICE_FEMALE || DEFAULT_AZURE_VOICE_FEMALE;
const DEFAULT_VOICE_MALE = process.env.AZURE_VOICE_MALE || DEFAULT_AZURE_VOICE_MALE;
const DEFAULT_LOCAL_TTS_CACHE_DIR =
  process.env.LOCAL_TTS_CACHE_DIR || path.join(__dirname, 'data', 'tts-cache');
const DEFAULT_STATIC_TTS_CACHE_DIR = path.join(__dirname, 'audio', 'tts-cache');
const DEFAULT_GCS_TTS_PREFIX = process.env.GCS_TTS_PREFIX || 'tts-cache/';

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

function inferHasSavedSession(prof = {}) {
  if (!prof || typeof prof !== 'object') return false;
  if (typeof prof.hasSavedSession === 'boolean') return prof.hasSavedSession;
  if ((Number(prof.stars) || 0) > 0) return true;
  if (Array.isArray(prof.unlockedIds) && prof.unlockedIds.length > 0) return true;
  if (Array.isArray(prof.completedStoryLevels) && prof.completedStoryLevels.length > 0) return true;
  if (Array.isArray(prof.levelProgressIds) && prof.levelProgressIds.length > 0) return true;
  if (prof.lastMode === 'story') return true;
  if (Array.isArray(prof.partialLetters) && prof.partialLetters.some(Boolean)) return true;
  if (Array.isArray(prof.storyFilledWords) && prof.storyFilledWords.some(Boolean)) return true;
  const lvl = prof.level;
  if (lvl === 'all' || (Number.isFinite(Number(lvl)) && Number(lvl) > 1)) return true;
  return false;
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
      const nextTs = incomingProf.updatedAt ? Date.parse(incomingProf.updatedAt) || 0 : 0;

      // Union unlocked cards & completed stories, while taking latest level/session cursor
      const unlockedSet = new Set([
        ...(Array.isArray(prevProf.unlockedIds) ? prevProf.unlockedIds : []),
        ...(Array.isArray(incomingProf.unlockedIds) ? incomingProf.unlockedIds : [])
      ]);
      const storiesSet = new Set([
        ...(Array.isArray(prevProf.completedStoryLevels) ? prevProf.completedStoryLevels : []),
        ...(Array.isArray(incomingProf.completedStoryLevels) ? incomingProf.completedStoryLevels : [])
      ]);

      const prevHasSession = inferHasSavedSession(prevProf);
      const nextHasSession = inferHasSavedSession(incomingProf);
      const newer =
        prevHasSession && !nextHasSession
          ? prevProf
          : nextHasSession && !prevHasSession
            ? incomingProf
            : nextTs >= prevTs
              ? incomingProf
              : prevProf;
      const maxTs = Math.max(prevTs, nextTs);
      mergedProfiles[uid] = {
        ...prevProf,
        ...newer,
        hasSavedSession: Boolean(prevHasSession || nextHasSession),
        stars: Math.max(Number(prevProf.stars) || 0, Number(incomingProf.stars) || 0),
        unlockedIds: Array.from(unlockedSet),
        completedStoryLevels: Array.from(storiesSet),
        updatedAt: maxTs > 0 ? new Date(maxTs).toISOString() : null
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

class GcpMetadataTokenProvider {
  constructor(fetchImpl = globalThis.fetch) {
    this.fetchImpl = fetchImpl;
    this.cachedToken = null;
    this.tokenExpiresAtMs = 0;
  }

  async getAccessToken() {
    const now = Date.now();
    if (this.cachedToken && now < this.tokenExpiresAtMs - 60_000) {
      return this.cachedToken;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1800);
    try {
      const resp = await this.fetchImpl(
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
}

class CloudOrLocalProgressStore {
  constructor({
    gcsBucket = DEFAULT_GCS_BUCKET,
    localFilePath = DEFAULT_LOCAL_FILE,
    tokenProvider = new GcpMetadataTokenProvider(),
    fetchImpl = globalThis.fetch
  } = {}) {
    this.gcsBucket = gcsBucket;
    this.localFilePath = localFilePath;
    this.tokenProvider = tokenProvider;
    this.fetchImpl = fetchImpl;
    this.writeChain = Promise.resolve();
  }

  async _readFromGcs() {
    const token = await this.tokenProvider.getAccessToken();
    const url = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(
      this.gcsBucket
    )}/o/${encodeURIComponent(GCS_OBJECT_NAME)}?alt=media`;
    const resp = await this.fetchImpl(url, {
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
    const token = await this.tokenProvider.getAccessToken();
    const url = `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(
      this.gcsBucket
    )}/o?uploadType=media&name=${encodeURIComponent(GCS_OBJECT_NAME)}`;
    const resp = await this.fetchImpl(url, {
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

export function computeTtsCacheKey(cacheIdentity) {
  return crypto.createHash('sha256').update(String(cacheIdentity)).digest('hex').slice(0, 28);
}

/**
 * Multi-tier Azure AI Speech TTS synthesizer + cache:
 *  1. Static bundled cache (`audio/tts-cache/<key>.mp3`)
 *  2. Local disk cache (`data/tts-cache/<key>.mp3`)
 *  3. Google Cloud Storage cache (`gs://<bucket>/tts-cache/<key>.mp3`)
 *  4. Live Azure AI Speech synthesis on cache miss (with concurrent request deduplication)
 */
export class AzureTtsCacheStore {
  constructor({
    azureSpeechKey = DEFAULT_AZURE_SPEECH_KEY,
    azureSpeechRegion = DEFAULT_AZURE_SPEECH_REGION,
    azureSpeechTtsUrl = DEFAULT_AZURE_SPEECH_TTS_URL,
    azureVoiceFemale = DEFAULT_VOICE_FEMALE,
    azureVoiceMale = DEFAULT_VOICE_MALE,
    localTtsCacheDir = DEFAULT_LOCAL_TTS_CACHE_DIR,
    staticTtsCacheDir = DEFAULT_STATIC_TTS_CACHE_DIR,
    gcsBucket = DEFAULT_GCS_BUCKET,
    gcsTtsPrefix = DEFAULT_GCS_TTS_PREFIX,
    tokenProvider = new GcpMetadataTokenProvider(),
    fetchImpl = globalThis.fetch
  } = {}) {
    this.azureSpeechKey = azureSpeechKey;
    this.azureSpeechRegion = azureSpeechRegion;
    this.azureSpeechTtsUrl = azureSpeechTtsUrl;
    this.azureVoiceFemale = azureVoiceFemale;
    this.azureVoiceMale = azureVoiceMale;
    this.localTtsCacheDir = localTtsCacheDir;
    this.staticTtsCacheDir = staticTtsCacheDir;
    this.gcsBucket = gcsBucket;
    this.gcsTtsPrefix = gcsTtsPrefix;
    this.tokenProvider = tokenProvider;
    this.fetchImpl = fetchImpl;
    this.inFlight = new Map();
  }

  _dirHasMp3Files(dirPath) {
    try {
      if (!dirPath || !fs.existsSync(dirPath)) return false;
      return fs.readdirSync(dirPath).some((name) => name.endsWith('.mp3'));
    } catch {
      return false;
    }
  }

  hasCachedAssets() {
    return (
      this._dirHasMp3Files(this.staticTtsCacheDir) ||
      this._dirHasMp3Files(this.localTtsCacheDir) ||
      Boolean(this.gcsBucket)
    );
  }

  isEnabled() {
    return Boolean(this.azureSpeechKey) || this.hasCachedAssets();
  }

  getStatusSummary() {
    return {
      provider: 'azure',
      enabled: this.isEnabled(),
      azureConfigured: Boolean(this.azureSpeechKey),
      hasStaticCache: this._dirHasMp3Files(this.staticTtsCacheDir),
      hasLocalCache: this._dirHasMp3Files(this.localTtsCacheDir),
      gcsCacheConfigured: Boolean(this.gcsBucket),
      region: this.azureSpeechRegion,
      voices: {
        female: this.azureVoiceFemale,
        male: this.azureVoiceMale
      }
    };
  }

  _readCachedFile(filePath) {
    try {
      if (!fs.existsSync(filePath)) return null;
      const buf = fs.readFileSync(filePath);
      return buf.length > 0 ? buf : null;
    } catch {
      return null;
    }
  }

  _writeLocalCacheAtomic(fileName, buffer) {
    try {
      fs.mkdirSync(this.localTtsCacheDir, { recursive: true });
      const targetPath = path.join(this.localTtsCacheDir, fileName);
      const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, buffer);
      fs.renameSync(tmpPath, targetPath);
    } catch (err) {
      console.warn('Local TTS cache write warning:', err.message);
    }
  }

  async _readFromGcsCache(fileName) {
    if (!this.gcsBucket) return null;
    try {
      const token = await this.tokenProvider.getAccessToken();
      const objectName = `${this.gcsTtsPrefix}${fileName}`;
      const url = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(
        this.gcsBucket
      )}/o/${encodeURIComponent(objectName)}?alt=media`;
      const resp = await this.fetchImpl(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (resp.status === 404 || !resp.ok) return null;
      const buf = Buffer.from(await resp.arrayBuffer());
      return buf.length > 0 ? buf : null;
    } catch {
      return null;
    }
  }

  async _writeToGcsCache(fileName, buffer) {
    if (!this.gcsBucket) return;
    try {
      const token = await this.tokenProvider.getAccessToken();
      const objectName = `${this.gcsTtsPrefix}${fileName}`;
      const url = `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(
        this.gcsBucket
      )}/o?uploadType=media&name=${encodeURIComponent(objectName)}`;
      const resp = await this.fetchImpl(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'audio/mpeg'
        },
        body: buffer
      });
      if (!resp.ok) {
        console.warn(`GCS TTS cache write HTTP ${resp.status}`);
      }
    } catch (err) {
      console.warn('GCS TTS cache write skipped:', err.message);
    }
  }

  async _synthesizeFromAzure(ssml) {
    if (!this.azureSpeechKey) {
      const err = new Error('AZURE_SPEECH_KEY is not configured and audio is not in cache');
      err.statusCode = 503;
      err.fallback = true;
      throw err;
    }

    const endpoint =
      this.azureSpeechTtsUrl ||
      `https://${this.azureSpeechRegion}.tts.speech.microsoft.com/cognitiveservices/v1`;

    for (let attempt = 0; attempt < 6; attempt++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const resp = await this.fetchImpl(endpoint, {
          method: 'POST',
          headers: {
            'Ocp-Apim-Subscription-Key': this.azureSpeechKey,
            'Content-Type': 'application/ssml+xml',
            'X-Microsoft-OutputFormat': AZURE_OUTPUT_FORMAT,
            'User-Agent': 'mh-ghoulphonics'
          },
          body: ssml,
          signal: controller.signal
        });

        // Respect Azure F0 free-tier burst rate limits (HTTP 429) automatically
        if (resp.status === 429 && attempt < 5) {
          const retryHeader = Number(resp.headers?.get?.('retry-after'));
          const waitMs =
            Number.isFinite(retryHeader) && retryHeader > 0
              ? Math.min(retryHeader * 1000, 32000)
              : Math.min(2000 * (attempt + 1), 15000);
          await new Promise((r) => setTimeout(r, waitMs));
          continue;
        }

        if (!resp.ok) {
          const detail = await resp.text().catch(() => '');
          const err = new Error(`Azure TTS HTTP ${resp.status}: ${detail.slice(0, 180)}`);
          err.statusCode = 502;
          err.fallback = true;
          throw err;
        }

        const audioBuffer = Buffer.from(await resp.arrayBuffer());
        if (audioBuffer.length === 0) {
          const err = new Error('Azure TTS returned empty audio');
          err.statusCode = 502;
          err.fallback = true;
          throw err;
        }
        return audioBuffer;
      } finally {
        clearTimeout(timeout);
      }
    }
  }

  async getOrSynthesize({ mode = 'text', phonemeId = '', text = '', gender = 'female' } = {}) {
    const cleanMode = mode === 'phoneme' || mode === 'part' ? mode : 'text';
    const cleanId = String(phonemeId || '').trim();
    const cleanText = String(text || '').trim();

    if (cleanMode === 'phoneme' && !cleanId) {
      const err = new Error('Missing phoneme id');
      err.statusCode = 400;
      throw err;
    }
    if (cleanMode !== 'phoneme' && !cleanText && !cleanId) {
      const err = new Error('Missing text to synthesize');
      err.statusCode = 400;
      throw err;
    }
    if (cleanText.length > 1800) {
      const err = new Error('TTS text exceeds maximum length (1800 chars)');
      err.statusCode = 400;
      throw err;
    }

    const { ssml, spec } = buildAzureSsml({
      mode: cleanMode,
      phonemeId: cleanId,
      text: cleanText,
      gender,
      voiceFemale: this.azureVoiceFemale,
      voiceMale: this.azureVoiceMale
    });

    const cacheKey = computeTtsCacheKey(spec.cacheIdentity);
    const fileName = `${cacheKey}.mp3`;

    // 1. Check static bundled directory (`audio/tts-cache/`)
    if (this.staticTtsCacheDir) {
      const staticHit = this._readCachedFile(path.join(this.staticTtsCacheDir, fileName));
      if (staticHit) {
        return { audioBuffer: staticHit, cacheSource: 'HIT-STATIC', cacheKey, spec };
      }
    }

    // 2. Check local runtime cache directory (`data/tts-cache/`)
    const localHit = this._readCachedFile(path.join(this.localTtsCacheDir, fileName));
    if (localHit) {
      return { audioBuffer: localHit, cacheSource: 'HIT-LOCAL', cacheKey, spec };
    }

    // Deduplicate concurrent misses for the exact same clip
    if (this.inFlight.has(cacheKey)) {
      return this.inFlight.get(cacheKey);
    }

    const task = (async () => {
      // 3. Check Google Cloud Storage cache (`gs://<bucket>/tts-cache/`)
      const gcsHit = await this._readFromGcsCache(fileName);
      if (gcsHit) {
        this._writeLocalCacheAtomic(fileName, gcsHit);
        return { audioBuffer: gcsHit, cacheSource: 'HIT-GCS', cacheKey, spec };
      }

      // 4. Synthesize once via Azure AI Speech and persist to local disk + GCS
      const synthesized = await this._synthesizeFromAzure(ssml);
      this._writeLocalCacheAtomic(fileName, synthesized);
      await this._writeToGcsCache(fileName, synthesized);
      return { audioBuffer: synthesized, cacheSource: 'MISS', cacheKey, spec };
    })();

    this.inFlight.set(cacheKey, task);
    try {
      return await task;
    } finally {
      this.inFlight.delete(cacheKey);
    }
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
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const tokenProvider = options.tokenProvider || new GcpMetadataTokenProvider(fetchImpl);
  const store = new CloudOrLocalProgressStore({ ...options, tokenProvider, fetchImpl });
  const ttsStore = new AzureTtsCacheStore({ ...options, tokenProvider, fetchImpl });

  return http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    const reqUrl = parsedUrl.pathname;

    if (reqUrl === '/healthz' || reqUrl === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          ok: true,
          gcsConfigured: Boolean(store.gcsBucket),
          tts: ttsStore.getStatusSummary()
        })
      );
      return;
    }

    if (reqUrl === '/api/tts/status' && req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      res.end(JSON.stringify({ ok: true, ...ttsStore.getStatusSummary() }));
      return;
    }

    if (reqUrl === '/api/tts' && (req.method === 'GET' || req.method === 'POST')) {
      try {
        const params =
          req.method === 'POST'
            ? await readJsonBody(req, 32 * 1024)
            : {
                mode: parsedUrl.searchParams.get('mode') || 'text',
                phonemeId: parsedUrl.searchParams.get('id') || parsedUrl.searchParams.get('phonemeId') || '',
                text: parsedUrl.searchParams.get('text') || '',
                gender: parsedUrl.searchParams.get('gender') || 'female'
              };

        const result = await ttsStore.getOrSynthesize(params);
        res.writeHead(200, {
          'Content-Type': 'audio/mpeg',
          'Content-Length': result.audioBuffer.length,
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-TTS-Cache': result.cacheSource,
          'X-TTS-Key': result.cacheKey
        });
        res.end(result.audioBuffer);
      } catch (err) {
        const code = err.statusCode || 500;
        res.writeHead(code, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store'
        });
        res.end(
          JSON.stringify({
            ok: false,
            fallback: Boolean(err.fallback),
            error: err.message
          })
        );
      }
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
