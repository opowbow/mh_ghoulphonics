import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  GHOUL_USERS,
  PHONICS_CARDS,
  MONSTER_SVGS,
  TYPE_THEMES,
  LEVEL_CONFIG,
  LEVEL_STORIES,
  generateMonsterHighProfile,
  autoSplitWordIntoPhonicGroups,
  buildCustomPhonicCard
} from '../js/data.js';
import { MonsterHighGame } from '../js/game.js';
import {
  selectBestVoiceForGender,
  SoundController,
  synthesizeRealisticPhonemeSamples,
  synthesizeCreakingDoorSamples,
  SUPPORTED_PURE_PHONEMES
} from '../js/audio.js';
import {
  PURE_PHONEME_IPA,
  buildAzureSsml,
  canonicalizeTtsSpec
} from '../js/phonics-ipa.js';
import { computeTtsCacheKey, createAppServer, mergeProgressDocuments } from '../server.js';
import { collectAllAppTtsSpecs } from '../scripts/pregenerate-azure-tts.js';

const BANNED_FAKE_SCHWA_TTS = new Set([
  'spuh', 'fluh', 'truh', 'cluh', 'sluh', 'gruh', 'druh', 'stuh', 'swuh', 'gluh',
  'chuh', 'shuh', 'thuh', 'wuh', 'cruh', 'smuh', 'bluh', 'fruh', 'snuh', 'kwuh',
  'buh', 'kuh', 'duh', 'juh', 'huh', 'sss', 'mmm', 'lll', 'rrr', 'ass',
  'ond', 'omp', 'opp', 'orch', 'unch', 'urf', 'ett', 'udd', 'ugg', 'un', 'ull', 'urr', 'vur', 'oon', 'oot'
]);

const VALID_CATEGORIES = new Set(['ghouls-pets', 'stories-places', 'spooky-lore']);

test('Supports 4 starter ghouls + adding new users with generated Monster High names + exact-level session Resume', () => {
  assert.equal(GHOUL_USERS.length, 4);
  assert.deepEqual(
    GHOUL_USERS.map((u) => u.baseName),
    ['Chilli', 'Bamboo', 'Lotus', 'Manfo']
  );

  const p0 = generateMonsterHighProfile('Ruby', 0);
  const p1 = generateMonsterHighProfile('Ruby', 1);
  assert.equal(p0.baseName, 'Ruby');
  assert.notEqual(p0.monsterName, p1.monsterName);

  const session1 = new MonsterHighGame({ userId: 'chilli', level: 1 });
  session1.setUser('lotus');
  let snap = session1.setLevel(7);
  for (const ch of snap.card.word) session1.addLetter(ch);
  assert.equal(session1.checkMadeWord().status, 'word-correct');
  snap = session1.nextRound();
  const inProgressCardId = snap.card.id;

  const { createdUser } = session1.addUserFromName('Ruby', { variantOffset: 2 });
  session1.setLevel(4);

  const savedPayload = session1.exportSaveData(true);
  const session2 = new MonsterHighGame({ savedState: savedPayload });

  assert.equal(session2.getCurrentUser().id, createdUser.id);
  assert.equal(session2.level, 4);

  const resumedLotus = session2.resumeUser('lotus');
  assert.equal(resumedLotus.user.id, 'lotus');
  assert.equal(resumedLotus.level, 7);
  assert.equal(resumedLotus.stars, 1);
  assert.equal(resumedLotus.card.id, inProgressCardId);
});

test('Supports parent/admin adding & removing custom words and persisting users + custom words via /api/progress', async () => {
  const autoSplit = autoSplitWordIntoPhonicGroups('cauldron');
  assert.equal(autoSplit.join(''), 'cauldron');
  assert.ok(autoSplit.length >= 2);

  const customBuilt = buildCustomPhonicCard({
    word: 'spectacular',
    customSplit: 'spec + tac + u + lar',
    level: 9,
    clueSentence: 'Cleo wore a spectacular cape!'
  });
  assert.deepEqual(
    customBuilt.parts.map((p) => p.text),
    ['spec', 'tac', 'u', 'lar']
  );

  const tmpFile = path.join(os.tmpdir(), `mh-progress-test-${Date.now()}.json`);
  const server = createAppServer({ gcsBucket: '', localFilePath: tmpFile });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const gameA = new MonsterHighGame({ userId: 'bamboo' });
    gameA.setLevel(6);
    const { createdUser } = gameA.addUserFromName('Peach', { variantOffset: 1 });
    gameA.setLevel(8);
    const addedWord = gameA.addCustomWord({
      word: 'broomstick',
      customSplit: 'broom + stick',
      level: 8,
      clueSentence: 'Fly high on a purple broomstick!'
    });

    const postResp = await fetch(`${baseUrl}/api/progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(gameA.exportSaveData(true))
    });
    assert.equal(postResp.status, 200);

    const getResp = await fetch(`${baseUrl}/api/progress`);
    const getJson = await getResp.json();
    assert.equal(getJson.ok, true);

    const freshClientGame = new MonsterHighGame();
    freshClientGame.importSaveData(getJson.state);

    assert.equal(freshClientGame.resumeUser('bamboo').level, 6);
    const peachSnap = freshClientGame.resumeUser(createdUser.id);
    assert.equal(peachSnap.level, 8);
    assert.ok(
      freshClientGame.getCustomWords().some((w) => w.id === addedWord.id && w.word === 'broomstick')
    );

    // Removing custom word records tombstone so it stays removed across syncs
    assert.equal(freshClientGame.removeCustomWord(addedWord.id), true);
    await fetch(`${baseUrl}/api/progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(freshClientGame.exportSaveData(true))
    });
    const afterDelJson = await (await fetch(`${baseUrl}/api/progress`)).json();
    assert.equal(afterDelJson.state.customWords.length, 0);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpFile, { force: true });
  }
});

test('Has 20 progressive levels (164 cards) including Level 10–20 advanced vocabulary + matching stories', () => {
  assert.equal(Object.keys(LEVEL_CONFIG).length, 20);
  assert.equal(PHONICS_CARDS.length, 164);

  const lvl10Words = new Set(
    PHONICS_CARDS.filter((c) => c.level === 10).map((c) => c.word.toLowerCase())
  );
  for (const requiredWord of ['ominous', 'trajectory', 'hideous', 'lamentable']) {
    assert.ok(lvl10Words.has(requiredWord), `Level 10 must include "${requiredWord}"`);
  }

  const seenIds = new Set();
  const seenWords = new Set();
  for (let lvl = 1; lvl <= 20; lvl++) {
    const lvlCfg = LEVEL_CONFIG[lvl];
    assert.ok(lvlCfg && lvlCfg.heroId, `Level ${lvl} config must define heroId`);
    const lvlCards = PHONICS_CARDS.filter((c) => c.level === lvl);
    assert.equal(lvlCards.length, lvl === 10 ? 12 : 8);
    assert.ok(lvlCards.some((c) => c.id === lvlCfg.heroId), `Level ${lvl} must contain heroId ${lvlCfg.heroId}`);

    for (const card of lvlCards) {
      assert.ok(!seenIds.has(card.id), `Duplicate card ID: ${card.id}`);
      seenIds.add(card.id);
      assert.ok(!seenWords.has(card.word.toLowerCase()), `Duplicate target word: ${card.word}`);
      seenWords.add(card.word.toLowerCase());
      assert.ok(VALID_CATEGORIES.has(card.category));
      assert.ok(MONSTER_SVGS[card.svgKey], `Missing SVG key "${card.svgKey}" on ${card.id}`);
      assert.ok(TYPE_THEMES[card.type], `Missing type theme "${card.type}" on ${card.id}`);
      assert.ok(
        new RegExp(card.word, 'i').test(card.cardSentence),
        `Card sentence on ${card.id} must include "${card.word}"`
      );

      const joined = card.parts.map((p) => p.text).join('');
      assert.equal(joined, card.word);

      for (const part of card.parts) {
        assert.ok(part.text.length > 0 && part.tts.length > 0);
        assert.ok(
          !BANNED_FAKE_SCHWA_TTS.has(part.tts.toLowerCase()),
          `Banned schwa TTS "${part.tts}" on ${card.id}`
        );
        if (part.phoneme) {
          assert.ok(SUPPORTED_PURE_PHONEMES.has(part.phoneme));
        }
      }
    }

    const story = LEVEL_STORIES[lvl];
    assert.ok(story, `Missing story for Level ${lvl}`);
    const levelWordsLower = new Set(lvlCards.map((c) => c.word.toLowerCase()));
    const blanks = story.segments.filter((s) => typeof s === 'object' && s.blank);
    assert.ok(blanks.length >= 5, `Story ${lvl} must have at least 5 blanks`);
    for (const b of blanks) {
      assert.ok(
        levelWordsLower.has(b.blank.toLowerCase()),
        `Story ${lvl} blank "${b.blank}" must belong to Level ${lvl}`
      );
    }
  }

  // Verify game supports jumping directly to Level 11..20 and story advances 10 -> 11 and ends at 20
  const highGame = new MonsterHighGame({ level: 10 });
  const story10 = highGame.startLevelStory(10);
  assert.equal(story10.storyView.level, 10);
  let lastRes = null;
  for (let i = 0; i < story10.storyView.blanks.length; i++) {
    const expected = highGame.storyRound.blanks[i].expectedWord;
    lastRes = highGame.submitStoryBlank(expected, i);
  }
  assert.equal(lastRes.status, 'story-complete');
  assert.equal(lastRes.nextLevel, 11);

  const snap20 = highGame.setLevel(20);
  assert.equal(snap20.level, 20);
  assert.equal(snap20.card.id, 'l20-phantasmagoria');
});

test('Hides visual spelling, maps letter spaces to phonic groups, checks clicked made word, and handles retries', () => {
  const game = new MonsterHighGame({ level: 6 });
  const snap = game.nextRound();

  assert.equal(snap.card.id, 'l6-fright');
  assert.deepEqual(
    snap.wordView.groups.map((g) => g.letterCount),
    [2, 3, 1]
  );
  assert.ok(snap.wordView.groups.every((g) => g.revealedText === null));

  game.addLetter('f');
  game.addLetter('r');
  assert.equal(game.checkMadeWord().status, 'incomplete');

  game.addLetter('i');
  game.addLetter('t');
  game.addLetter('h');
  game.addLetter('t');
  let check = game.checkMadeWord();
  assert.equal(check.status, 'word-wrong');
  assert.deepEqual(check.wrongGroupIndices, [1]);
  assert.equal(check.snapshot.wordView.cursorIndex, 3);

  game.addLetter('g');
  check = game.checkMadeWord();
  assert.equal(check.status, 'word-correct');
  assert.equal(check.madeWord, 'fright');
});

test('Verifies scary Haunted Home Page, creaking door sound, clickable logo save-home, and custom word UI', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const appJs = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

  assert.ok(html.includes('id="haunted-mansion-svg"') && html.includes('id="svg-lightning-bolts"'));
  assert.ok(html.includes('scary-building-silhouette'));
  assert.ok(html.includes('id="brand-home-logo-btn"'), 'Logo must be a clickable button');
  assert.ok(html.includes('id="add-custom-word-form"'), 'Tasks tab must include custom word builder form');
  assert.ok(appJs.includes('saveSessionAndReturnToHomePage'));
  assert.ok(appJs.includes('openCreakingCastleDoorsAndEnter'));

  const doorSamples = synthesizeCreakingDoorSamples(22050);
  assert.ok(doorSamples.length > 58000, 'Elongated creaking door synthesizer must generate >2.6s multi-stage audio');

  const controller = new SoundController();
  assert.equal(typeof controller.playCreakingDoorOpen, 'function');
  assert.equal(typeof controller.startHomeOminousAmbience, 'function');
  assert.equal(typeof controller.playThunderStrike, 'function');

  const mockVoices = [
    { name: 'Google UK English Female', lang: 'en-GB' },
    { name: 'Google UK English Male', lang: 'en-GB' }
  ];
  assert.equal(selectBestVoiceForGender(mockVoices, 'female').voice.name, 'Google UK English Female');

  for (const ph of SUPPORTED_PURE_PHONEMES) {
    const samples = synthesizeRealisticPhonemeSamples(ph, 22050, 'female');
    assert.ok(samples.length > 2000);
  }
});

test('Maps all supported pure phonemes to Azure en-US IPA and caches /api/tts across local, GCS, and client layers', async () => {
  // Every supported pure phoneme must have an official Azure en-US IPA entry
  for (const ph of SUPPORTED_PURE_PHONEMES) {
    assert.ok(PURE_PHONEME_IPA[ph], `Missing IPA mapping for phoneme "${ph}"`);
  }

  const fangSh = buildAzureSsml({ mode: 'phoneme', phonemeId: 'sh', text: 'sh', gender: 'female' });
  assert.ok(fangSh.ssml.includes('<phoneme alphabet="ipa" ph="ʃ">sh</phoneme>'));
  assert.ok(fangSh.ssml.includes('en-US-AriaNeural'));

  const maleTr = buildAzureSsml({ mode: 'phoneme', phonemeId: 'tr', text: 'tr', gender: 'male' });
  assert.ok(maleTr.ssml.includes('<phoneme alphabet="ipa" ph="tɹ">tr</phoneme>'));
  assert.ok(maleTr.ssml.includes('en-US-GuyNeural'));

  const pregenSpecs = collectAllAppTtsSpecs();
  assert.ok(pregenSpecs.length > 200, 'Pregeneration collector should gather all unique phonemes, words, and stories');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mh-tts-cache-'));
  const localCacheDir = path.join(tmpDir, 'local');
  const staticCacheDir = path.join(tmpDir, 'static');
  const tmpProgress = path.join(tmpDir, 'progress.json');

  let azureCallCount = 0;
  const gcsObjects = new Map();
  const fakeMp3Bytes = Buffer.from('ID3-FAKE-AZURE-MP3-AUDIO-PAYLOAD');

  const mockFetch = async (url, opts = {}) => {
    const urlStr = String(url);
    if (urlStr.includes('storage.googleapis.com/storage/v1/b/')) {
      const m = urlStr.match(/\/o\/([^?]+)/);
      const objName = decodeURIComponent(m[1]);
      if (gcsObjects.has(objName)) {
        const buf = gcsObjects.get(objName);
        return new Response(buf, { status: 200 });
      }
      return new Response('Not Found', { status: 404 });
    }
    if (urlStr.includes('storage.googleapis.com/upload/storage/v1/b/')) {
      const u = new URL(urlStr);
      const objName = u.searchParams.get('name');
      gcsObjects.set(objName, Buffer.from(opts.body));
      return new Response(JSON.stringify({ name: objName }), { status: 200 });
    }
    if (urlStr.includes('.tts.speech.microsoft.com/cognitiveservices/v1')) {
      azureCallCount += 1;
      assert.equal(opts.headers['Ocp-Apim-Subscription-Key'], 'test-azure-key');
      assert.equal(opts.headers['Content-Type'], 'application/ssml+xml');
      await new Promise((r) => setTimeout(r, 25));
      return new Response(fakeMp3Bytes, {
        status: 200,
        headers: { 'Content-Type': 'audio/mpeg' }
      });
    }
    throw new Error(`Unexpected URL in mockFetch: ${urlStr}`);
  };

  const mockTokenProvider = { getAccessToken: async () => 'fake-gcp-token' };

  const server = createAppServer({
    gcsBucket: 'test-mh-bucket',
    localFilePath: tmpProgress,
    azureSpeechKey: 'test-azure-key',
    azureSpeechRegion: 'eastus',
    localTtsCacheDir: localCacheDir,
    staticTtsCacheDir: staticCacheDir,
    tokenProvider: mockTokenProvider,
    fetchImpl: mockFetch
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const statusJson = await (await fetch(`${baseUrl}/api/tts/status`)).json();
    assert.equal(statusJson.enabled, true);
    assert.equal(statusJson.azureConfigured, true);

    // 1. Concurrent identical requests should deduplicate to a SINGLE Azure synthesis call (MISS)
    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/api/tts?mode=phoneme&id=sh&gender=female`),
      fetch(`${baseUrl}/api/tts?mode=phoneme&id=sh&gender=female`)
    ]);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(azureCallCount, 1, 'Concurrent misses must share a single Azure API call');
    assert.equal(r1.headers.get('x-tts-cache'), 'MISS');
    assert.equal(Buffer.from(await r1.arrayBuffer()).toString(), fakeMp3Bytes.toString());
    assert.equal(gcsObjects.size, 1, 'Synthesized MP3 must also be persisted to GCS');

    // 2. Subsequent request hits local disk cache without calling Azure
    const r3 = await fetch(`${baseUrl}/api/tts?mode=phoneme&id=sh&gender=female`);
    assert.equal(r3.status, 200);
    assert.equal(r3.headers.get('x-tts-cache'), 'HIT-LOCAL');
    assert.equal(azureCallCount, 1);

    // 3. Simulating a fresh Cloud Run instance (wiping local disk): hits GCS cache & rehydrates local disk!
    fs.rmSync(localCacheDir, { recursive: true, force: true });
    const r4 = await fetch(`${baseUrl}/api/tts?mode=phoneme&id=sh&gender=female`);
    assert.equal(r4.status, 200);
    assert.equal(r4.headers.get('x-tts-cache'), 'HIT-GCS');
    assert.equal(azureCallCount, 1, 'GCS hit must not consume Azure characters');

    // 4. Client SoundController caches bytes in memory across repeated calls
    const clientSound = new SoundController({ baseUrl });
    const b1 = await clientSound.fetchNeuralTtsBytes({ mode: 'phoneme', phonemeId: 'sh', gender: 'female' });
    const b2 = await clientSound.fetchNeuralTtsBytes({ mode: 'phoneme', phonemeId: 'sh', gender: 'female' });
    assert.ok(b1 && b1.byteLength === fakeMp3Bytes.length);
    assert.equal(b1, b2, 'SoundController must return cached ArrayBuffer in memory');
    assert.equal(
      canonicalizeTtsSpec({ mode: 'phoneme', phonemeId: 'f', text: 'f' }).cacheIdentity,
      canonicalizeTtsSpec({ mode: 'part', text: 'f' }).cacheIdentity
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Pronounces "fang" with IPA /ˈfæŋ/ (never "fong") and captures exact per-player status, partial progress, and non-clobbering resume', () => {
  // 1. Verify "fang" standalone and inline in greetings/stories uses explicit IPA /ˈfæŋ/
  const fangWordSsml = buildAzureSsml({ mode: 'text', text: 'fang', gender: 'female' }).ssml;
  assert.ok(
    fangWordSsml.includes('<phoneme alphabet="ipa" ph="ˈfæŋ">fang</phoneme>'),
    'Standalone "fang" must use explicit IPA /ˈfæŋ/ so G2P never says "fong"'
  );

  const greetingSsml = buildAzureSsml({
    mode: 'text',
    text: 'Fangs out, Chilli Fang! Ready for spooky spelling?',
    gender: 'female'
  }).ssml;
  assert.ok(greetingSsml.includes('<phoneme alphabet="ipa" ph="ˈfæŋz">Fangs</phoneme>'));
  assert.ok(greetingSsml.includes('<phoneme alphabet="ipa" ph="ˈfæŋ">Fang</phoneme>'));

  const shortASsml = buildAzureSsml({ mode: 'phoneme', phonemeId: 'short_a', text: 'a', gender: 'female' }).ssml;
  assert.ok(shortASsml.includes('<phoneme alphabet="ipa" ph="ˈæ">a</phoneme>'));

  // 2. Verify untouched player profiles on a fresh client never clobber saved higher-level players!
  const clientA = new MonsterHighGame({ userId: 'lotus' });
  clientA.setLevel(14);
  const snapLotus = clientA.getSnapshot();
  // Lotus types 3 letters mid-word on Level 14
  clientA.addLetter(snapLotus.card.word[0]);
  clientA.addLetter(snapLotus.card.word[1]);
  clientA.addLetter(snapLotus.card.word[2]);
  const savedOnServer = mergeProgressDocuments(null, clientA.exportSaveData(true));

  // Fresh client B starts on 'chilli' (never touching 'lotus') and saves its session
  const clientB = new MonsterHighGame({ userId: 'chilli' });
  clientB.setLevel(3);
  const mergedAfterB = mergeProgressDocuments(savedOnServer, clientB.exportSaveData(true));

  assert.equal(mergedAfterB.profiles.lotus.level, 14, 'Untouched lotus on client B must not clobber Level 14');
  assert.equal(mergedAfterB.profiles.chilli.level, 3);

  // 3. Verify resuming Lotus restores Level 14, exact card, AND the 3 partially typed letters!
  const clientC = new MonsterHighGame();
  clientC.importSaveData(mergedAfterB);
  const resumedLotus = clientC.resumeUser('lotus');
  assert.equal(resumedLotus.level, 14);
  assert.equal(resumedLotus.card.id, snapLotus.card.id);
  assert.equal(
    resumedLotus.wordView.letterSlots.slice(0, 3).map((s) => s.enteredChar).join(''),
    snapLotus.card.word.slice(0, 3).toLowerCase()
  );
  const lotusSummary = resumedLotus.users.find((u) => u.id === 'lotus');
  assert.ok(lotusSummary.statusText.includes('3 letters typed'));

  // 4. Verify mid-story filled blanks AND post-story next-level advancement are captured on resume
  clientC.setUser('bamboo');
  clientC.setLevel(5);
  clientC.startLevelStory(5);
  const firstBlankWord = clientC.storyRound.blanks[0].expectedWord;
  clientC.submitStoryBlank(firstBlankWord, 0);

  const midStorySave = clientC.exportSaveData(true);
  const clientD = new MonsterHighGame({ savedState: midStorySave });
  const resumedBambooMidStory = clientD.resumeUser('bamboo');
  assert.equal(resumedBambooMidStory.mode, 'story');
  assert.equal(resumedBambooMidStory.storyView.level, 5);
  assert.equal(resumedBambooMidStory.storyView.blanks[0].filledWord, firstBlankWord);

  // Complete rest of Level 5 story -> next session resume should advance Bamboo cleanly to Level 6
  for (let i = 1; i < clientD.storyRound.blanks.length; i++) {
    clientD.submitStoryBlank(clientD.storyRound.blanks[i].expectedWord, i);
  }
  const postStorySave = clientD.exportSaveData(true);
  const clientE = new MonsterHighGame({ savedState: postStorySave });
  const resumedBambooNextLvl = clientE.resumeUser('bamboo');
  assert.equal(resumedBambooNextLvl.level, 6);
  assert.equal(resumedBambooNextLvl.mode, 'word');
});

test('Sounds "ow" in "prowl" with explicit /w/ glide (ˈaʊw) and keeps Home Page clean with no background session, auto-resume, and starting-level picker', async () => {
  // 1. Verify "ow" in "prowl" maps to `au` -> `ˈaʊw` (with audible /w/ off-glide) and is cached for both voices
  const prowlCard = PHONICS_CARDS.find((c) => c.id === 'l4-prowl');
  assert.ok(prowlCard);
  assert.deepEqual(
    prowlCard.parts.map((p) => ({ text: p.text, phoneme: p.phoneme })),
    [
      { text: 'pr', phoneme: 'pr' },
      { text: 'ow', phoneme: 'au' },
      { text: 'l', phoneme: 'l' }
    ]
  );

  for (const gender of ['female', 'male']) {
    const { ssml, spec } = buildAzureSsml({
      mode: 'phoneme',
      phonemeId: 'au',
      text: 'ow',
      gender
    });
    assert.ok(
      ssml.includes('<phoneme alphabet="ipa" ph="ˈaʊw">ow</phoneme>'),
      `Diphthong "ow" (${gender}) must include explicit /w/ glide in IPA`
    );
    const cachedFile = path.join(
      path.dirname(new URL('../server.js', import.meta.url).pathname),
      'audio',
      'tts-cache',
      `${computeTtsCacheKey(spec.cacheIdentity)}.mp3`
    );
    assert.ok(fs.existsSync(cachedFile) && fs.statSync(cachedFile).size > 8000);
  }

  // Also verify custom words with oi/oy split & map cleanly to `oy` -> `ˈɔɪj`
  assert.deepEqual(autoSplitWordIntoPhonicGroups('boil'), ['b', 'oi', 'l']);
  const boilCard = buildCustomPhonicCard({ word: 'boil', level: 4 });
  assert.equal(boilCard.parts[1].phoneme, 'oy');
  assert.ok(
    buildAzureSsml({ mode: 'phoneme', phonemeId: 'oy', text: 'oi' }).ssml.includes('ph="ˈɔɪj"')
  );

  // 2. Verify Home Page markup hides level grid & background session on open, keeping Haunted Mansion & Tasks
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="welcome-level-box" class="welcome-level-box hidden"'));
  assert.ok(html.includes('id="app-top-bar" class="top-bar hidden"'));
  assert.ok(html.includes('id="play-tab-view" class="game-layout hidden"'));
  assert.ok(html.includes('id="tasks-tab-view" class="tasks-layout hidden"'));
  assert.ok(html.includes('<option value="" selected>'));
  assert.ok(html.includes('id="welcome-open-tasks-btn"'));
  assert.ok(html.includes('id="start-game-btn"'));
  assert.ok(html.includes('id="home-storm-sound-btn"'));
  assert.ok(!html.includes('id="welcome-resume-btn"'));
  assert.ok(!html.includes('class="welcome-voice-box"'));

  // 3. Verify opening app (`autoStartSession: false`) starts no background session, tracks saved vs new users,
  //    auto-resumes saved users, and lets users without a saved session choose their starting level!
  const prevServerState = {
    activeUserId: 'lotus',
    customUsers: [],
    customWords: [],
    deletedWordIds: [],
    profiles: {
      chilli: { level: 1, stars: 0, unlockedIds: [], completedStoryLevels: [], levelProgressIds: [] },
      lotus: {
        hasSavedSession: true,
        level: 9,
        stars: 5,
        unlockedIds: ['l9-vampire'],
        completedStoryLevels: [1, 2],
        levelProgressIds: ['l9-vampire'],
        lastCardId: 'l9-amulet',
        lastMode: 'word',
        updatedAt: '2026-12-01T09:00:00.000Z'
      }
    }
  };

  const homeGame = new MonsterHighGame({
    savedState: prevServerState,
    autoStartSession: false
  });
  const idleSnap = homeGame.getSnapshot();
  assert.equal(idleSnap.hasActiveSession, false, 'No previous session may run in background on open');
  assert.equal(idleSnap.mode, 'idle');
  assert.equal(idleSnap.wordView, null);
  assert.equal(idleSnap.storyView, null);

  assert.equal(homeGame.hasSavedSession('lotus'), true);
  assert.equal(homeGame.hasSavedSession('chilli'), false);
  assert.equal(homeGame.hasSavedSession('bamboo'), false);

  // Cloud hydration while on Home Page (`resumeActive: false`) must keep background idle
  homeGame.importSaveData(prevServerState, { resumeActive: false });
  assert.equal(homeGame.hasActiveSession, false);

  // Selecting Lotus (saved session) automatically resumes Level 9 at l9-amulet
  const lotusSnap = homeGame.startUserSession('lotus', null);
  assert.equal(lotusSnap.hasActiveSession, true);
  assert.equal(lotusSnap.user.id, 'lotus');
  assert.equal(lotusSnap.level, 9);
  assert.equal(lotusSnap.card.id, 'l9-amulet');

  // Returning to Home Page clears active background session while keeping Lotus saved
  homeGame.clearActiveSession();
  assert.equal(homeGame.hasActiveSession, false);
  assert.equal(homeGame.hasSavedSession('lotus'), true);

  // Selecting Bamboo (no saved session) and choosing starting Level 12 starts at Level 12 and saves session
  assert.equal(homeGame.hasSavedSession('bamboo'), false);
  const bambooStart = homeGame.startUserSession('bamboo', 12);
  assert.equal(bambooStart.hasActiveSession, true);
  assert.equal(bambooStart.user.id, 'bamboo');
  assert.equal(bambooStart.level, 12);
  assert.equal(homeGame.hasSavedSession('bamboo'), true);

  // Even a new user choosing Level 1 retains `hasSavedSession: true` after saving & reopening
  homeGame.clearActiveSession();
  homeGame.startUserSession('chilli', 1);
  const exported = homeGame.exportSaveData(true);
  assert.equal(exported.profiles.chilli.hasSavedSession, true);
  assert.equal(exported.profiles.manfo.hasSavedSession, false);
});
