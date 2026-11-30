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
import { createAppServer } from '../server.js';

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

test('Has 10 levels including Level 10 ominous, trajectory, hideous & lamentable + matching stories', () => {
  assert.equal(Object.keys(LEVEL_CONFIG).length, 10);
  assert.equal(PHONICS_CARDS.length, 84);

  const lvl10Words = new Set(
    PHONICS_CARDS.filter((c) => c.level === 10).map((c) => c.word.toLowerCase())
  );
  for (const requiredWord of ['ominous', 'trajectory', 'hideous', 'lamentable']) {
    assert.ok(lvl10Words.has(requiredWord), `Level 10 must include "${requiredWord}"`);
  }

  const seenIds = new Set();
  for (let lvl = 1; lvl <= 10; lvl++) {
    const lvlCards = PHONICS_CARDS.filter((c) => c.level === lvl);
    assert.equal(lvlCards.length, lvl === 10 ? 12 : 8);

    for (const card of lvlCards) {
      assert.ok(!seenIds.has(card.id), `Duplicate card ID: ${card.id}`);
      seenIds.add(card.id);
      assert.ok(VALID_CATEGORIES.has(card.category));
      assert.ok(MONSTER_SVGS[card.svgKey]);
      assert.ok(TYPE_THEMES[card.type]);

      const joined = card.parts.map((p) => p.text).join('');
      assert.equal(joined, card.word);

      for (const part of card.parts) {
        assert.ok(part.text.length > 0 && part.tts.length > 0);
        assert.ok(!BANNED_FAKE_SCHWA_TTS.has(part.tts.toLowerCase()));
        if (part.phoneme) {
          assert.ok(SUPPORTED_PURE_PHONEMES.has(part.phoneme));
        }
      }
    }

    const story = LEVEL_STORIES[lvl];
    assert.ok(story);
    const levelWordsLower = new Set(lvlCards.map((c) => c.word.toLowerCase()));
    const blanks = story.segments.filter((s) => typeof s === 'object' && s.blank);
    assert.ok(blanks.length >= 5);
    for (const b of blanks) {
      assert.ok(levelWordsLower.has(b.blank.toLowerCase()));
    }
  }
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
  assert.ok(doorSamples.length > 20000, 'Creaking door synthesizer must generate realistic multi-stage audio');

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
