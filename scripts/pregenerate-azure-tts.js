#!/usr/bin/env node
// Pre-generates and caches all built-in Monster High GhoulPhonics phonemes,
// syllable chunks, 84 words, and 10 level stories via Azure AI Speech into
// `audio/tts-cache/` (and `GCS_BUCKET` if configured).
//
// Usage:
//   AZURE_SPEECH_KEY=... AZURE_SPEECH_REGION=eastus npm run pregenerate-audio

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GHOUL_USERS, LEVEL_STORIES, PHONICS_CARDS } from '../js/data.js';
import { SUPPORTED_PURE_PHONEMES } from '../js/audio.js';
import { canonicalizeTtsSpec } from '../js/phonics-ipa.js';
import { AzureTtsCacheStore } from '../server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outputDir = process.env.STATIC_TTS_OUTPUT_DIR || path.join(rootDir, 'audio', 'tts-cache');
const delayMs = Number(process.env.AZURE_PREGEN_DELAY_MS ?? 400);
const concurrency = Math.max(1, Number(process.env.AZURE_PREGEN_CONCURRENCY ?? 2));

function buildFullStoryPassage(story) {
  return story.segments
    .map((seg) => (typeof seg === 'string' ? seg : seg.blank))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

export function collectAllAppTtsSpecs() {
  const uniqueByIdentity = new Map();

  const addReq = (req) => {
    for (const gender of ['female', 'male']) {
      const item = { ...req, gender };
      const spec = canonicalizeTtsSpec(item);
      if (!uniqueByIdentity.has(spec.cacheIdentity)) {
        uniqueByIdentity.set(spec.cacheIdentity, item);
      }
    }
  };

  for (const ph of SUPPORTED_PURE_PHONEMES) {
    addReq({ mode: 'phoneme', phonemeId: ph, text: ph });
  }

  for (const card of PHONICS_CARDS) {
    addReq({ mode: 'text', text: card.wordTts || card.word });
    for (const part of card.parts) {
      addReq({
        mode: part.phoneme ? 'phoneme' : 'part',
        phonemeId: part.phoneme || '',
        text: part.tts || part.text || ''
      });
    }
  }

  for (const story of Object.values(LEVEL_STORIES)) {
    addReq({ mode: 'text', text: `${story.title}. Drag the right word into each blank!` });
    addReq({ mode: 'text', text: buildFullStoryPassage(story) });
  }

  for (const user of GHOUL_USERS) {
    if (user.greeting) addReq({ mode: 'text', text: user.greeting });
  }

  return Array.from(uniqueByIdentity.values());
}

async function main() {
  if (!process.env.AZURE_SPEECH_KEY) {
    console.error(
      'Missing AZURE_SPEECH_KEY environment variable.\n' +
        'Run with: AZURE_SPEECH_KEY="<your-key>" AZURE_SPEECH_REGION="eastus" npm run pregenerate-audio'
    );
    process.exit(1);
  }
  const store = new AzureTtsCacheStore({
    localTtsCacheDir: outputDir,
    staticTtsCacheDir: outputDir
  });

  const items = collectAllAppTtsSpecs();
  console.log(`Preparing ${items.length} unique phonics/word/story clips -> ${outputDir}`);

  let hits = 0;
  let misses = 0;
  let cursor = 0;

  async function synthesizeWithCooldown(item) {
    for (let retry = 0; retry < 8; retry++) {
      try {
        return await store.getOrSynthesize(item);
      } catch (err) {
        if (/429|Throttled/i.test(err.message) && retry < 7) {
          const waitSec = 15 + retry * 10;
          console.log(`  [429 rate-limit] Cooling down ${waitSec}s before continuing...`);
          await new Promise((r) => setTimeout(r, waitSec * 1000));
          continue;
        }
        throw err;
      }
    }
  }

  async function worker() {
    while (cursor < items.length) {
      const idx = cursor++;
      const item = items[idx];
      const res = await synthesizeWithCooldown(item);
      if (res.cacheSource === 'MISS') {
        misses += 1;
        if (misses % 25 === 0 || idx === items.length - 1) {
          console.log(
            `[${idx + 1}/${items.length}] Synthesized ${misses} clips (latest: ${item.gender} ${
              item.mode
            } "${item.phonemeId || item.text.slice(0, 28)}")`
          );
        }
        if (delayMs > 0) {
          await new Promise((r) => setTimeout(r, delayMs));
        }
      } else {
        hits += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));

  console.log(`Done! Newly synthesized: ${misses}, already cached: ${hits}.`);
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  main().catch((err) => {
    console.error('Pregeneration failed:', err.message);
    process.exit(1);
  });
}
