// Pure Game Engine & State Machine for Monster High GhoulPhonics (Levels 1–10)
// - Built-in + Custom Monster High User Profiles (with Monster Name Generation)
// - Built-in (84 Cards incl. Level 10 ominous, trajectory, hideous, lamentable) + Parent/Admin Custom Words
// - Per-User Session Persistence & Exact-Level Resume Support
// - Audio-first Phonetic Group + Letter-Space Spelling Builder & End-of-Level Drag-and-Drop Stories

import {
  GHOUL_USERS,
  PHONICS_CARDS,
  LEVEL_CONFIG,
  LEVEL_STORIES,
  generateMonsterHighProfile,
  buildCustomPhonicCard
} from './data.js';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');
const WORDS_PER_STORY_CYCLE = 8;

export function shuffleArray(items, rng = Math.random) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export class MonsterHighGame {
  constructor({
    userId = 'chilli',
    level = 1,
    category = 'all',
    rng = Math.random,
    savedState = null
  } = {}) {
    this.rng = rng;
    this.category = category;
    this.users = [...GHOUL_USERS.map((u) => ({ ...u }))];
    this.customWords = [];
    this.deletedWordIds = new Set();
    this.profiles = {};

    this._hydrateUsersWordsAndProfiles(savedState, level);

    const requestedId = savedState?.activeUserId || userId;
    this.currentUserId = this.profiles[requestedId] ? requestedId : this.users[0].id;

    this.mode = 'word'; // 'word' | 'story'
    this.deck = [];
    this.deckCursor = 0;
    this.roundCount = 0;
    this.currentRound = null;
    this.storyRound = null;

    this._loadActiveProfileIntoRuntime(true);
  }

  getAllCards() {
    return [...PHONICS_CARDS, ...this.customWords];
  }

  getCustomWords() {
    return [...this.customWords];
  }

  _normalizeLevel(val, fallback = 1) {
    if (val === 'all') return 'all';
    const num = Number(val);
    if (Number.isFinite(num) && num >= 1 && num <= 10) return Math.floor(num);
    return fallback === 'all' ? 'all' : Math.min(10, Math.max(1, Number(fallback) || 1));
  }

  _createProfileRecord(uid, raw = {}, fallbackLevel = 1) {
    return {
      userId: uid,
      level: this._normalizeLevel(raw.level, fallbackLevel),
      stars: Number(raw.stars) || 0,
      streak: 0,
      unlockedCardIds: new Set(Array.isArray(raw.unlockedIds) ? raw.unlockedIds : []),
      completedStoryLevels: new Set(
        Array.isArray(raw.completedStoryLevels) ? raw.completedStoryLevels : []
      ),
      levelProgressIds: new Set(Array.isArray(raw.levelProgressIds) ? raw.levelProgressIds : []),
      lastCardId: typeof raw.lastCardId === 'string' ? raw.lastCardId : null,
      lastMode: raw.lastMode === 'story' ? 'story' : 'word',
      updatedAt: raw.updatedAt || null
    };
  }

  _hydrateUsersWordsAndProfiles(savedState, fallbackLevel = 1) {
    const customList = Array.isArray(savedState?.customUsers) ? savedState.customUsers : [];
    for (const cu of customList) {
      if (cu && cu.id && !this.users.some((u) => u.id === cu.id)) {
        this.users.push({ ...cu, isCustom: true });
      }
    }

    for (const delId of Array.isArray(savedState?.deletedWordIds) ? savedState.deletedWordIds : []) {
      this.deletedWordIds.add(delId);
    }

    const savedWords = Array.isArray(savedState?.customWords) ? savedState.customWords : [];
    for (const cw of savedWords) {
      if (cw && cw.id && Array.isArray(cw.parts) && !this.deletedWordIds.has(cw.id)) {
        if (!this.customWords.some((existing) => existing.id === cw.id)) {
          this.customWords.push({ ...cw, isCustomWord: true });
        }
      }
    }

    for (const u of this.users) {
      const raw = savedState?.profiles?.[u.id] || {};
      this.profiles[u.id] = this._createProfileRecord(u.id, raw, fallbackLevel);
    }
  }

  /**
   * Parent / Admin Custom Word Builder: adds a word to the chosen level (1–10)!
   */
  addCustomWord({ word, customSplit = '', level = 5, clueSentence = '' }) {
    const newCard = buildCustomPhonicCard({ word, customSplit, level, clueSentence });
    let uniqueId = newCard.id;
    let suffix = 2;
    while (
      this.customWords.some((w) => w.id === uniqueId) ||
      this.deletedWordIds.has(uniqueId)
    ) {
      uniqueId = `${newCard.id}-${suffix}`;
      suffix += 1;
    }
    newCard.id = uniqueId;
    this.customWords.push(newCard);
    this._rebuildDeck(false);
    this._syncRuntimeToProfile(true);
    return newCard;
  }

  removeCustomWord(wordId) {
    const idx = this.customWords.findIndex((w) => w.id === wordId);
    if (idx === -1) return false;
    this.customWords.splice(idx, 1);
    this.deletedWordIds.add(wordId);
    this._rebuildDeck(false);
    if (this.currentRound?.card?.id === wordId) {
      this.nextRound();
    }
    this._syncRuntimeToProfile(true);
    return true;
  }

  /**
   * Merges cloud-loaded progress state into the live game instance without losing newer local work.
   */
  importSaveData(cloudState) {
    if (!cloudState || typeof cloudState !== 'object') return this.getSnapshot();
    this._syncRuntimeToProfile(false);

    const customList = Array.isArray(cloudState.customUsers) ? cloudState.customUsers : [];
    for (const cu of customList) {
      if (cu && cu.id && !this.users.some((u) => u.id === cu.id)) {
        this.users.push({ ...cu, isCustom: true });
      }
    }

    for (const delId of Array.isArray(cloudState.deletedWordIds) ? cloudState.deletedWordIds : []) {
      this.deletedWordIds.add(delId);
    }
    this.customWords = this.customWords.filter((w) => !this.deletedWordIds.has(w.id));

    for (const cw of Array.isArray(cloudState.customWords) ? cloudState.customWords : []) {
      if (cw && cw.id && Array.isArray(cw.parts) && !this.deletedWordIds.has(cw.id)) {
        if (!this.customWords.some((existing) => existing.id === cw.id)) {
          this.customWords.push({ ...cw, isCustomWord: true });
        }
      }
    }

    for (const u of this.users) {
      const incoming = cloudState.profiles?.[u.id];
      if (!incoming) {
        if (!this.profiles[u.id]) {
          this.profiles[u.id] = this._createProfileRecord(u.id, {}, 1);
        }
        continue;
      }

      const existing = this.profiles[u.id];
      if (!existing) {
        this.profiles[u.id] = this._createProfileRecord(u.id, incoming, 1);
        continue;
      }

      const prevTs = existing.updatedAt ? Date.parse(existing.updatedAt) || 0 : 0;
      const nextTs = incoming.updatedAt ? Date.parse(incoming.updatedAt) || 0 : 0;

      for (const id of Array.isArray(incoming.unlockedIds) ? incoming.unlockedIds : []) {
        existing.unlockedCardIds.add(id);
      }
      for (const lvl of Array.isArray(incoming.completedStoryLevels)
        ? incoming.completedStoryLevels
        : []) {
        existing.completedStoryLevels.add(lvl);
      }
      existing.stars = Math.max(existing.stars, Number(incoming.stars) || 0);

      if (nextTs >= prevTs) {
        existing.level = this._normalizeLevel(incoming.level, existing.level);
        existing.levelProgressIds = new Set(
          Array.isArray(incoming.levelProgressIds) ? incoming.levelProgressIds : []
        );
        existing.lastCardId =
          typeof incoming.lastCardId === 'string' ? incoming.lastCardId : existing.lastCardId;
        existing.lastMode = incoming.lastMode === 'story' ? 'story' : 'word';
        existing.updatedAt = incoming.updatedAt || existing.updatedAt;
      }
    }

    if (cloudState.activeUserId && this.profiles[cloudState.activeUserId]) {
      this.currentUserId = cloudState.activeUserId;
    }

    return this.resumeUser(this.currentUserId);
  }

  _activeProfile() {
    return this.profiles[this.currentUserId];
  }

  _loadActiveProfileIntoRuntime(prioritizeHero = true) {
    const p = this._activeProfile();
    this.level = p.level;
    this.stars = p.stars;
    this.streak = p.streak;
    this.unlockedCardIds = p.unlockedCardIds;
    this.completedStoryLevels = p.completedStoryLevels;
    this.levelProgressIds = p.levelProgressIds;
    this.mode = 'word';
    this.storyRound = null;
    this._rebuildDeck(prioritizeHero);
  }

  _syncRuntimeToProfile(touchTimestamp = false) {
    const p = this._activeProfile();
    if (!p) return;
    p.level = this.level;
    p.stars = this.stars;
    p.streak = this.streak;
    p.lastMode = this.mode;
    if (this.currentRound?.card?.id) {
      p.lastCardId = this.currentRound.card.id;
    }
    if (touchTimestamp) {
      p.updatedAt = new Date().toISOString();
    }
  }

  exportSaveData(touchTimestamp = true) {
    this._syncRuntimeToProfile(touchTimestamp);
    const out = {
      activeUserId: this.currentUserId,
      customUsers: this.users.filter((u) => u.isCustom),
      customWords: [...this.customWords],
      deletedWordIds: Array.from(this.deletedWordIds),
      profiles: {},
      updatedAt: new Date().toISOString()
    };
    for (const u of this.users) {
      const p = this.profiles[u.id];
      out.profiles[u.id] = {
        level: p.level,
        stars: p.stars,
        unlockedIds: Array.from(p.unlockedCardIds),
        completedStoryLevels: Array.from(p.completedStoryLevels),
        levelProgressIds: Array.from(p.levelProgressIds),
        lastCardId: p.lastCardId || null,
        lastMode: p.lastMode || 'word',
        updatedAt: p.updatedAt || out.updatedAt
      };
    }
    return out;
  }

  getCurrentUser() {
    return this.users.find((u) => u.id === this.currentUserId) || this.users[0];
  }

  getAllUsersSummary() {
    this._syncRuntimeToProfile(false);
    return this.users.map((u) => {
      const p = this.profiles[u.id];
      const lvlNum = p.level === 'all' ? null : p.level;
      const lvlCfg = lvlNum ? LEVEL_CONFIG[lvlNum] : null;
      return {
        ...u,
        isActive: u.id === this.currentUserId,
        level: p.level,
        levelName: lvlCfg ? lvlCfg.name : 'All Levels',
        stars: p.stars,
        unlockedCount: p.unlockedCardIds.size,
        levelWordsSolved: p.levelProgressIds.size,
        storiesCompletedCount: p.completedStoryLevels.size,
        lastMode: p.lastMode || 'word',
        lastCardId: p.lastCardId || null,
        updatedAt: p.updatedAt || null
      };
    });
  }

  addUserFromName(rawName, { variantOffset = 0, customMonsterName = null } = {}) {
    this._syncRuntimeToProfile(true);
    const generated = generateMonsterHighProfile(rawName, variantOffset);
    if (customMonsterName && String(customMonsterName).trim()) {
      generated.monsterName = String(customMonsterName).trim();
      generated.greeting = `Freaky-fab to meet you, ${generated.monsterName}! Let us spell some spooky words!`;
    }

    let uniqueId = generated.id;
    let suffix = 2;
    while (this.profiles[uniqueId]) {
      uniqueId = `${generated.id}-${suffix}`;
      suffix += 1;
    }
    generated.id = uniqueId;

    this.users.push(generated);
    this.profiles[generated.id] = this._createProfileRecord(
      generated.id,
      { level: 1, updatedAt: new Date().toISOString() },
      1
    );
    this.currentUserId = generated.id;
    this._loadActiveProfileIntoRuntime(true);
    const snapshot = this.nextRound();
    return { createdUser: generated, snapshot };
  }

  setUser(userId) {
    return this.resumeUser(userId);
  }

  resumeUser(userId) {
    if (!this.profiles[userId]) return this.getSnapshot();
    if (userId !== this.currentUserId) {
      this._syncRuntimeToProfile(false);
      this.currentUserId = userId;
    }

    const p = this._activeProfile();
    const resumeMode = p.lastMode;
    const resumeCardId = p.lastCardId;

    this._loadActiveProfileIntoRuntime(true);

    if (resumeMode === 'story' && this.level !== 'all') {
      return this.startLevelStory(this.level);
    }

    if (resumeCardId) {
      const savedCard = this.getAllCards().find((c) => c.id === resumeCardId);
      const matchesLevel = this.level === 'all' || (savedCard && savedCard.level === this.level);
      if (savedCard && matchesLevel && !this.levelProgressIds.has(savedCard.id)) {
        return this.startCardRound(savedCard);
      }
    }

    return this.nextRound();
  }

  setLevel(level) {
    const normalized = this._normalizeLevel(level, 1);
    this.level = normalized;
    this.levelProgressIds.clear();
    this.mode = 'word';
    this.storyRound = null;
    this._syncRuntimeToProfile(true);
    this._rebuildDeck(true);
    return this.nextRound();
  }

  setCategory(category) {
    this.category = category;
    this.mode = 'word';
    this.storyRound = null;
    this._rebuildDeck(false);
    return this.nextRound();
  }

  getFilteredCards() {
    return this.getAllCards().filter((c) => {
      const levelOk = this.level === 'all' || c.level === this.level;
      const catOk = this.category === 'all' || c.category === this.category;
      return levelOk && catOk;
    });
  }

  getCardsForLevelNumber(levelNum) {
    return this.getAllCards().filter((c) => c.level === levelNum);
  }

  _storyGoalForLevel(levelNum) {
    const levelCards = this.getCardsForLevelNumber(levelNum);
    return Math.min(WORDS_PER_STORY_CYCLE, levelCards.length);
  }

  _solvedInLevelCount(levelNum) {
    const levelCards = this.getCardsForLevelNumber(levelNum);
    return levelCards.filter((c) => this.levelProgressIds.has(c.id)).length;
  }

  _rebuildDeck(prioritizeHero = false) {
    let pool = this.getFilteredCards();
    if (pool.length === 0) {
      pool = this.getAllCards();
    }

    const unsolved = pool.filter((c) => !this.levelProgressIds.has(c.id));
    const solved = pool.filter((c) => this.levelProgressIds.has(c.id));
    const shuffled = [...shuffleArray(unsolved, this.rng), ...shuffleArray(solved, this.rng)];

    if (prioritizeHero && this.levelProgressIds.size === 0) {
      const heroId =
        this.level !== 'all' && LEVEL_CONFIG[this.level]
          ? LEVEL_CONFIG[this.level].heroId
          : 'l1-fang';
      const heroIdx = shuffled.findIndex((c) => c.id === heroId);
      if (heroIdx > 0) {
        const [heroCard] = shuffled.splice(heroIdx, 1);
        shuffled.unshift(heroCard);
      }
    }

    this.deck = shuffled;
    this.deckCursor = 0;
  }

  nextRound() {
    this.mode = 'word';
    this.storyRound = null;

    if (this.level !== 'all' && this.category === 'all') {
      const goal = this._storyGoalForLevel(this.level);
      if (goal > 0 && this._solvedInLevelCount(this.level) >= goal) {
        return this.startLevelStory(this.level);
      }
    }

    if (this.deckCursor >= this.deck.length) {
      this._rebuildDeck(false);
    }
    const card = this.deck[this.deckCursor++];
    return this.startCardRound(card);
  }

  startCardRound(card) {
    this.mode = 'word';
    this.storyRound = null;
    this.roundCount += 1;

    const letterSlots = [];
    let flatIndex = 0;
    card.parts.forEach((part, groupIndex) => {
      for (let i = 0; i < part.text.length; i++) {
        letterSlots.push({
          flatIndex,
          groupIndex,
          indexInGroup: i,
          expectedChar: part.text[i],
          enteredChar: '',
          status: 'empty'
        });
        flatIndex += 1;
      }
    });

    const letterPool = this._buildLetterPool(card);

    this.currentRound = {
      card,
      letterSlots,
      cursorIndex: 0,
      letterPool,
      completed: false,
      needsRetry: false,
      mistakesThisRound: 0
    };

    this._syncRuntimeToProfile(false);
    return this.getSnapshot();
  }

  _buildLetterPool(card) {
    const lvlCfg = LEVEL_CONFIG[card.level] || LEVEL_CONFIG[1];
    const desiredSize = lvlCfg.letterPoolSize || 16;

    if (desiredSize >= 26) {
      return [...ALPHABET];
    }

    const letters = new Set();
    for (const ch of card.word.toLowerCase()) {
      if (/[a-z]/.test(ch)) letters.add(ch);
    }

    for (const distractor of card.confusableLetters || []) {
      if (letters.size >= desiredSize) break;
      const lower = distractor.toLowerCase();
      if (/[a-z]/.test(lower)) letters.add(lower);
    }

    if (letters.size < desiredSize) {
      const extras = shuffleArray(ALPHABET, this.rng);
      for (const ch of extras) {
        if (letters.size >= desiredSize) break;
        letters.add(ch);
      }
    }

    return Array.from(letters).sort();
  }

  setCursor(slotIndex) {
    if (!this.currentRound || this.currentRound.completed) return this.getSnapshot();
    const n = this.currentRound.letterSlots.length;
    if (slotIndex >= 0 && slotIndex < n) {
      this.currentRound.cursorIndex = slotIndex;
    }
    return this.getSnapshot();
  }

  addLetter(rawChar, targetSlotIndex = null) {
    if (!this.currentRound || this.currentRound.completed || this.mode !== 'word') {
      return { status: 'ignored', snapshot: this.getSnapshot() };
    }

    const clean = String(rawChar || '').trim().toLowerCase();
    if (!/^[a-z]$/.test(clean)) {
      return { status: 'invalid-letter', snapshot: this.getSnapshot() };
    }

    const { letterSlots } = this.currentRound;
    let idx =
      targetSlotIndex !== null && targetSlotIndex >= 0 && targetSlotIndex < letterSlots.length
        ? targetSlotIndex
        : this.currentRound.cursorIndex;

    if (
      targetSlotIndex === null &&
      letterSlots[idx] &&
      letterSlots[idx].enteredChar !== '' &&
      letterSlots[idx].status !== 'wrong'
    ) {
      const nextOpen = letterSlots.findIndex((s) => s.enteredChar === '' || s.status === 'wrong');
      if (nextOpen !== -1) {
        idx = nextOpen;
      }
    }

    if (idx < 0 || idx >= letterSlots.length) {
      return { status: 'full', snapshot: this.getSnapshot() };
    }

    letterSlots[idx].enteredChar = clean;
    letterSlots[idx].status = 'filled';
    this.currentRound.needsRetry = letterSlots.some((s) => s.status === 'wrong');

    let nextCursor = -1;
    for (let step = 1; step <= letterSlots.length; step++) {
      const candidate = (idx + step) % letterSlots.length;
      if (letterSlots[candidate].enteredChar === '' || letterSlots[candidate].status === 'wrong') {
        nextCursor = candidate;
        break;
      }
    }
    this.currentRound.cursorIndex =
      nextCursor !== -1 ? nextCursor : Math.min(idx + 1, letterSlots.length - 1);

    const allFilled = letterSlots.every((s) => s.enteredChar !== '');
    return {
      status: allFilled ? 'word-ready-to-check' : 'letter-added',
      slotIndex: idx,
      allFilled,
      snapshot: this.getSnapshot()
    };
  }

  backspace() {
    if (!this.currentRound || this.currentRound.completed || this.mode !== 'word') {
      return this.getSnapshot();
    }
    const { letterSlots, cursorIndex } = this.currentRound;
    if (letterSlots[cursorIndex] && letterSlots[cursorIndex].enteredChar !== '') {
      letterSlots[cursorIndex].enteredChar = '';
      letterSlots[cursorIndex].status = 'empty';
    } else if (cursorIndex > 0) {
      const prev = cursorIndex - 1;
      letterSlots[prev].enteredChar = '';
      letterSlots[prev].status = 'empty';
      this.currentRound.cursorIndex = prev;
    } else {
      for (let i = letterSlots.length - 1; i >= 0; i--) {
        if (letterSlots[i].enteredChar !== '') {
          letterSlots[i].enteredChar = '';
          letterSlots[i].status = 'empty';
          this.currentRound.cursorIndex = i;
          break;
        }
      }
    }
    this.currentRound.needsRetry = letterSlots.some((s) => s.status === 'wrong');
    return this.getSnapshot();
  }

  clearSlot(slotIndex) {
    if (!this.currentRound || this.currentRound.completed || this.mode !== 'word') {
      return this.getSnapshot();
    }
    const slot = this.currentRound.letterSlots[slotIndex];
    if (slot) {
      slot.enteredChar = '';
      slot.status = 'empty';
      this.currentRound.cursorIndex = slotIndex;
      this.currentRound.needsRetry = this.currentRound.letterSlots.some((s) => s.status === 'wrong');
    }
    return this.getSnapshot();
  }

  clearAllLetters() {
    if (!this.currentRound || this.currentRound.completed || this.mode !== 'word') {
      return this.getSnapshot();
    }
    for (const slot of this.currentRound.letterSlots) {
      slot.enteredChar = '';
      slot.status = 'empty';
    }
    this.currentRound.cursorIndex = 0;
    this.currentRound.needsRetry = false;
    return this.getSnapshot();
  }

  checkMadeWord() {
    if (!this.currentRound || this.currentRound.completed || this.mode !== 'word') {
      return { status: 'ignored', snapshot: this.getSnapshot() };
    }

    const { card, letterSlots } = this.currentRound;
    const missingCount = letterSlots.filter((s) => s.enteredChar === '').length;
    if (missingCount > 0) {
      const firstEmpty = letterSlots.findIndex((s) => s.enteredChar === '');
      if (firstEmpty !== -1) this.currentRound.cursorIndex = firstEmpty;
      return {
        status: 'incomplete',
        missingCount,
        snapshot: this.getSnapshot()
      };
    }

    const madeWord = letterSlots.map((s) => s.enteredChar).join('');
    if (madeWord.toLowerCase() === card.word.toLowerCase()) {
      letterSlots.forEach((s) => {
        s.enteredChar = s.expectedChar;
        s.status = 'correct';
      });
      this.currentRound.completed = true;
      this.currentRound.needsRetry = false;
      this.stars += 1;
      this.streak += 1;

      const newlyUnlocked = !this.unlockedCardIds.has(card.id);
      this.unlockedCardIds.add(card.id);
      if (this.level === card.level || this.level === 'all') {
        this.levelProgressIds.add(card.id);
      }
      this._syncRuntimeToProfile(true);

      const goal = this._storyGoalForLevel(card.level);
      const storyReady =
        this.level !== 'all' && goal > 0 && this._solvedInLevelCount(card.level) >= goal;

      return {
        status: 'word-correct',
        card,
        madeWord: card.word,
        newlyUnlocked,
        storyReady,
        snapshot: this.getSnapshot()
      };
    }

    this.currentRound.mistakesThisRound += 1;
    this.currentRound.needsRetry = true;
    this.streak = 0;
    this._syncRuntimeToProfile(false);

    const wrongGroupSet = new Set();
    let firstWrongIdx = -1;
    letterSlots.forEach((s, idx) => {
      if (s.enteredChar.toLowerCase() === s.expectedChar.toLowerCase()) {
        s.status = 'correct';
      } else {
        s.status = 'wrong';
        wrongGroupSet.add(s.groupIndex);
        if (firstWrongIdx === -1) firstWrongIdx = idx;
      }
    });

    if (firstWrongIdx !== -1) {
      this.currentRound.cursorIndex = firstWrongIdx;
    }

    return {
      status: 'word-wrong',
      madeWord,
      wrongGroupIndices: Array.from(wrongGroupSet),
      mistakesThisRound: this.currentRound.mistakesThisRound,
      snapshot: this.getSnapshot()
    };
  }

  startLevelStory(levelNum = this.level) {
    const targetLevel = typeof levelNum === 'number' && LEVEL_STORIES[levelNum] ? levelNum : 1;
    const storyDef = LEVEL_STORIES[targetLevel];
    const levelCards = this.getCardsForLevelNumber(targetLevel);

    const blanks = [];
    const parsedSegments = storyDef.segments.map((seg) => {
      if (typeof seg === 'string') {
        return { type: 'text', text: seg };
      }
      const blankIndex = blanks.length;
      blanks.push({
        blankIndex,
        expectedWord: seg.blank,
        filledWord: null
      });
      return { type: 'blank', blankIndex };
    });

    // Build draggable word bank with all story blank words + sibling level words (up to 9 tiles)
    const blankWordSet = new Set(blanks.map((b) => b.expectedWord.toLowerCase()));
    const requiredBankCards = levelCards.filter((c) => blankWordSet.has(c.word.toLowerCase()));
    const siblingCards = shuffleArray(
      levelCards.filter((c) => !blankWordSet.has(c.word.toLowerCase())),
      this.rng
    ).slice(0, Math.max(2, 9 - requiredBankCards.length));

    const wordBank = shuffleArray(
      [...requiredBankCards, ...siblingCards].map((c) => ({
        word: c.word,
        wordTts: c.wordTts,
        cardId: c.id
      })),
      this.rng
    );

    this.mode = 'story';
    this.storyRound = {
      level: targetLevel,
      title: storyDef.title,
      parsedSegments,
      blanks,
      wordBank,
      selectedWord: null,
      completed: false,
      mistakes: 0
    };

    this._syncRuntimeToProfile(true);
    return this.getSnapshot();
  }

  selectStoryWord(wordText) {
    if (this.mode !== 'story' || !this.storyRound || this.storyRound.completed) {
      return this.getSnapshot();
    }
    this.storyRound.selectedWord =
      this.storyRound.selectedWord === wordText ? null : wordText;
    return this.getSnapshot();
  }

  submitStoryBlank(wordText, blankIndex) {
    if (this.mode !== 'story' || !this.storyRound || this.storyRound.completed) {
      return { status: 'ignored', snapshot: this.getSnapshot() };
    }

    const blank = this.storyRound.blanks[blankIndex];
    if (!blank || blank.filledWord !== null) {
      return { status: 'already-filled', snapshot: this.getSnapshot() };
    }

    const picked = String(wordText || '').trim();
    if (!picked) {
      return { status: 'invalid', snapshot: this.getSnapshot() };
    }

    if (picked.toLowerCase() === blank.expectedWord.toLowerCase()) {
      blank.filledWord = blank.expectedWord;
      this.storyRound.selectedWord = null;

      const allDone = this.storyRound.blanks.every((b) => b.filledWord !== null);
      if (allDone) {
        this.storyRound.completed = true;
        this.stars += 3;
        this.streak += 1;
        this.completedStoryLevels.add(this.storyRound.level);
        this.levelProgressIds.clear();
        this._syncRuntimeToProfile(true);

        const nextLevel = this.storyRound.level < 10 ? this.storyRound.level + 1 : null;
        return {
          status: 'story-complete',
          blankIndex,
          word: blank.expectedWord,
          nextLevel,
          fullStoryText: this.getFullStoryPlainText(),
          snapshot: this.getSnapshot()
        };
      }

      return {
        status: 'blank-correct',
        blankIndex,
        word: blank.expectedWord,
        snapshot: this.getSnapshot()
      };
    }

    this.storyRound.mistakes += 1;
    this.streak = 0;
    this._syncRuntimeToProfile(false);
    return {
      status: 'blank-wrong',
      blankIndex,
      pickedWord: picked,
      snapshot: this.getSnapshot()
    };
  }

  getFullStoryPlainText(useBlankPlaceholder = false) {
    if (!this.storyRound) return '';
    return this.storyRound.parsedSegments
      .map((seg) => {
        if (seg.type === 'text') return seg.text;
        const b = this.storyRound.blanks[seg.blankIndex];
        if (b.filledWord) return b.filledWord;
        return useBlankPlaceholder ? 'blank' : b.expectedWord;
      })
      .join('');
  }

  getSnapshot() {
    const activeUser = this.getCurrentUser();
    const allCards = this.getAllCards();
    const targetLevelNum =
      this.mode === 'story' && this.storyRound
        ? this.storyRound.level
        : this.currentRound?.card?.level || (this.level === 'all' ? 1 : this.level);

    const levelCards = this.getCardsForLevelNumber(targetLevelNum);
    const storyGoalCount = this._storyGoalForLevel(targetLevelNum);
    const solvedInLevelCount = Math.min(storyGoalCount, this._solvedInLevelCount(targetLevelNum));

    let wordView = null;
    if (this.currentRound) {
      const { card, letterSlots, cursorIndex, letterPool, completed, needsRetry, mistakesThisRound } =
        this.currentRound;
      const groups = card.parts.map((part, groupIndex) => {
        const groupSlots = letterSlots
          .filter((s) => s.groupIndex === groupIndex)
          .map((s) => ({
            flatIndex: s.flatIndex,
            groupIndex: s.groupIndex,
            indexInGroup: s.indexInGroup,
            enteredChar: s.enteredChar,
            status: s.status,
            isCursor: !completed && s.flatIndex === cursorIndex
          }));
        return {
          groupIndex,
          letterCount: part.text.length,
          phoneme: part.phoneme || null,
          tts: part.tts,
          revealedText: completed ? part.text : null,
          slots: groupSlots
        };
      });

      const allFilled = letterSlots.every((s) => s.enteredChar !== '');
      const madeWord = completed
        ? card.word
        : letterSlots.map((s) => (s.enteredChar ? s.enteredChar : '_')).join('');

      wordView = {
        card,
        groups,
        letterSlots: letterSlots.map((s) => ({
          flatIndex: s.flatIndex,
          groupIndex: s.groupIndex,
          enteredChar: s.enteredChar,
          status: s.status,
          isCursor: !completed && s.flatIndex === cursorIndex
        })),
        cursorIndex,
        letterPool,
        allFilled,
        madeWord,
        completed,
        needsRetry,
        mistakesThisRound
      };
    }

    let storyView = null;
    if (this.storyRound) {
      const filledWordsLower = new Set(
        this.storyRound.blanks
          .filter((b) => b.filledWord !== null)
          .map((b) => b.filledWord.toLowerCase())
      );
      storyView = {
        level: this.storyRound.level,
        title: this.storyRound.title,
        segments: this.storyRound.parsedSegments,
        blanks: this.storyRound.blanks.map((b) => ({
          blankIndex: b.blankIndex,
          filledWord: b.filledWord,
          isFilled: b.filledWord !== null
        })),
        wordBank: this.storyRound.wordBank.map((w) => ({
          ...w,
          isUsed: filledWordsLower.has(w.word.toLowerCase()),
          isSelected: this.storyRound.selectedWord === w.word
        })),
        selectedWord: this.storyRound.selectedWord,
        completed: this.storyRound.completed,
        mistakes: this.storyRound.mistakes
      };
    }

    return {
      mode: this.mode,
      user: activeUser,
      users: this.getAllUsersSummary(),
      customWords: this.getCustomWords(),
      card: this.currentRound ? this.currentRound.card : levelCards[0] || allCards[0],
      wordView,
      storyView,
      completed: this.mode === 'story' ? Boolean(storyView?.completed) : Boolean(wordView?.completed),
      stars: this.stars,
      streak: this.streak,
      unlockedCount: this.unlockedCardIds.size,
      totalCardsCount: allCards.length,
      filteredCardsCount: this.getFilteredCards().length,
      unlockedIds: Array.from(this.unlockedCardIds),
      completedStoryLevels: Array.from(this.completedStoryLevels),
      level: this.level,
      levelWordsTotal: storyGoalCount,
      levelWordsSolved: solvedInLevelCount,
      category: this.category
    };
  }
}
