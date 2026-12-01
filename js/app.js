// Main UI Controller for Monster High GhoulPhonics
// - Scary Haunted Building + Lightning & Ominous Storm Home Page (runs on every open & logo click!)
// - Creaking Castle Door animation & sound when clicking "Enter Monster High!"
// - Clickable Monster High Logo saves current session & returns to Home Page
// - Tasks Tab: Add Users (with Monster Name Generator), Add Parent/Admin Custom Words, Save & Resume!

import {
  MONSTER_SVGS,
  TYPE_THEMES,
  MAX_LEVEL,
  LEVEL_CONFIG,
  generateMonsterHighProfile,
  autoSplitWordIntoPhonicGroups,
  buildCustomPhonicCard
} from './data.js';
import { sound } from './audio.js';
import { MonsterHighGame } from './game.js';

const STORAGE_KEY = 'monsterhigh_phonics_profiles_v4';

function loadLocalBackup() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveLocalBackup(payload) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore localStorage quota errors
  }
}

const game = new MonsterHighGame({
  savedState: loadLocalBackup(),
  autoStartSession: false
});

// Home Page & Navigation Elements
const welcomeOverlay = document.getElementById('welcome-overlay');
const homeStormSoundBtn = document.getElementById('home-storm-sound-btn');
const welcomeUserSelect = document.getElementById('welcome-user-select');
const welcomeOpenTasksBtn = document.getElementById('welcome-open-tasks-btn');
const welcomePlayerStatusEl = document.getElementById('welcome-player-status');
const welcomeLevelBox = document.getElementById('welcome-level-box');
const welcomeLevelPickerLabelEl = document.getElementById('welcome-level-picker-label');
const startingLevelBtns = document.querySelectorAll('[data-starting-level]');
const startGameBtn = document.getElementById('start-game-btn');
const brandHomeLogoBtn = document.getElementById('brand-home-logo-btn');
const confettiLayer = document.getElementById('confetti-layer');

const appTopBar = document.getElementById('app-top-bar');
const mainNavTabsEl = document.getElementById('main-nav-tabs');
const headerUserControlsEl = document.getElementById('header-user-controls');
const headerStarCounterEl = document.getElementById('header-star-counter');
const tabPlayBtn = document.getElementById('tab-play-btn');
const tabTasksBtn = document.getElementById('tab-tasks-btn');
const playTabView = document.getElementById('play-tab-view');
const tasksTabView = document.getElementById('tasks-tab-view');
const levelPillsNav = document.getElementById('level-pills-nav');

const topUserSelect = document.getElementById('top-user-select');
const topResumeBtn = document.getElementById('top-resume-btn');
const saveProgressBtn = document.getElementById('save-progress-btn');
const tasksSaveProgressBtn = document.getElementById('tasks-save-progress-btn');
const saveStatusBadge = document.getElementById('save-status-badge');

const levelBtns = document.querySelectorAll('[data-level]');
const voiceGenderBtns = document.querySelectorAll('.voice-gender-btn');

const starCountEl = document.getElementById('star-count');
const unlockedCountEl = document.getElementById('unlocked-count');
const totalCountEl = document.getElementById('total-count');
const muteBtn = document.getElementById('mute-btn');

// Tasks Tab: Add User & Custom Word Builder Elements
const addUserForm = document.getElementById('add-user-form');
const newUserNameInput = document.getElementById('new-user-name-input');
const previewMonsterIconEl = document.getElementById('preview-monster-icon');
const previewMonsterNameEl = document.getElementById('preview-monster-name');
const previewMonsterTitleEl = document.getElementById('preview-monster-title');
const remixMonsterNameBtn = document.getElementById('remix-monster-name-btn');
const tasksUsersListEl = document.getElementById('tasks-users-list');
const backToPlayTabBtn = document.getElementById('back-to-play-tab-btn');

const addCustomWordForm = document.getElementById('add-custom-word-form');
const customWordInput = document.getElementById('custom-word-input');
const customWordSplitInput = document.getElementById('custom-word-split-input');
const customWordLevelSelect = document.getElementById('custom-word-level-select');
const customWordSentenceInput = document.getElementById('custom-word-sentence-input');
const previewCustomWordSoundBtn = document.getElementById('preview-custom-word-sound-btn');
const customWordFeedbackEl = document.getElementById('custom-word-feedback');
const customWordsListEl = document.getElementById('custom-words-list');

// Trading Card Elements
const tcgCardEl = document.getElementById('tcg-card');
const cardStageEl = document.getElementById('card-level-badge');
const cardTitleEl = document.getElementById('card-character-name');
const cardPowerEl = document.getElementById('card-power');
const cardTypeIconEl = document.getElementById('card-type-icon');
const cardArtFrameEl = document.getElementById('card-art-frame');
const cardSvgHolderEl = document.getElementById('card-svg-holder');
const cardCodeEl = document.getElementById('card-code');
const cardMoveIconEl = document.getElementById('card-move-icon');
const cardMoveNameEl = document.getElementById('card-move-name');
const cardMoveDmgEl = document.getElementById('card-move-dmg');
const cardSentenceEl = document.getElementById('card-sentence');
const cardSoundFamilyEl = document.getElementById('card-sound-family');
const cardCollectedBadgeEl = document.getElementById('card-collected-badge');

// Stage Meta Elements
const levelBannerDescEl = document.getElementById('active-level-desc');
const activeGhoulPillEl = document.getElementById('active-ghoul-pill');
const levelProgressTextEl = document.getElementById('level-progress-text');
const levelProgressPipsEl = document.getElementById('level-progress-pips');
const openStoryBtn = document.getElementById('open-story-btn');

// Word Mode Elements
const wordModeViewEl = document.getElementById('word-mode-view');
const targetSoundHeroEl = document.getElementById('target-sound-hero');
const hearWordBtn = document.getElementById('hear-word-btn');
const hearGroupsBtn = document.getElementById('hear-groups-btn');
const coachMessageEl = document.getElementById('coach-message');
const phonicGroupsContainer = document.getElementById('phonic-groups-container');
const madeWordCheckBtn = document.getElementById('made-word-check-btn');
const madeWordTextEl = document.getElementById('made-word-text');
const madeWordHintEl = document.getElementById('made-word-hint');
const backspaceLetterBtn = document.getElementById('backspace-letter-btn');
const clearLettersBtn = document.getElementById('clear-letters-btn');
const choicesPanel = document.getElementById('choices-panel');
const letterBankGrid = document.getElementById('letter-bank-grid');
const celebrationPanel = document.getElementById('celebration-panel');
const celebrationTitleEl = document.getElementById('celebration-title');
const celebrationDetailEl = document.getElementById('celebration-detail');
const replayBlendBtn = document.getElementById('replay-blend-btn');
const nextCardBtn = document.getElementById('next-card-btn');

// Story Mode Elements
const storyModeViewEl = document.getElementById('story-mode-view');
const storyTitleEl = document.getElementById('story-title');
const storyCoachMessageEl = document.getElementById('story-coach-message');
const readStoryBtn = document.getElementById('read-story-btn');
const backToWordsBtn = document.getElementById('back-to-words-btn');
const storyPassageBox = document.getElementById('story-passage-box');
const storyBankPanel = document.getElementById('story-bank-panel');
const storyWordBank = document.getElementById('story-word-bank');
const storyCompletePanel = document.getElementById('story-complete-panel');
const storyCompleteTitleEl = document.getElementById('story-complete-title');
const storyCompleteDetailEl = document.getElementById('story-complete-detail');
const replayStoryAudioBtn = document.getElementById('replay-story-audio-btn');
const nextLevelBtn = document.getElementById('next-level-btn');

// Binder Modal Elements
const binderBtn = document.getElementById('binder-btn');
const binderModal = document.getElementById('binder-modal');
const closeBinderBtn = document.getElementById('close-binder-btn');
const binderGrid = document.getElementById('binder-grid');
const binderFilterBtns = document.querySelectorAll('.binder-filter-btn');

let activeAudioToken = 0;
let activeBinderFilter = 'all';
let activeMainTab = 'play';
let nameVariantOffset = 0;
let isEnteringCastle = false;
let autoSaveTimer = null;
let selectedHomeUserId = '';
let pendingStartingLevel = 1;

function scheduleAutoSave(delayMs = 550) {
  saveLocalBackup(game.exportSaveData(true));
  if (autoSaveTimer) clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => {
    autoSaveTimer = null;
    saveProgressToCloud({ showFeedback: false });
  }, delayMs);
}

function syncStageWithoutAudio(snapshot) {
  if (!snapshot) return;
  if (snapshot.mode === 'story') {
    renderStoryStage(snapshot);
  } else {
    renderWordStage(snapshot);
  }
  renderTasksUsersRoster(snapshot);
  renderCustomWordsList(snapshot);
}

function getRateForCard(card) {
  const cfg = LEVEL_CONFIG[card.level];
  return cfg ? cfg.speechRate : 0.84;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function maskTargetWordInText(text, word, reveal) {
  if (reveal) return text;
  const regex = new RegExp(escapeRegExp(word), 'ig');
  return text.replace(regex, '_____');
}

// =========================================================================
// HAUNTED HOME PAGE LIGHTNING, OMINOUS STORM & CREAKING DOOR ENTRANCE
// =========================================================================
function triggerVisualLightningFlash() {
  if (!welcomeOverlay || welcomeOverlay.classList.contains('hidden')) return;
  welcomeOverlay.classList.add('lightning-burst');
  setTimeout(() => welcomeOverlay.classList.remove('lightning-burst'), 150);
  setTimeout(() => {
    if (!welcomeOverlay.classList.contains('hidden')) {
      welcomeOverlay.classList.add('lightning-burst');
      setTimeout(() => welcomeOverlay.classList.remove('lightning-burst'), 190);
    }
  }, 240);
}

function updateHomeStormButtonLabel() {
  if (!homeStormSoundBtn) return;
  homeStormSoundBtn.textContent = sound.muted
    ? '🔇 Storm Sound: MUTED'
    : '🌩️ Ominous Storm Sound: ON';
}

function activateHomeOminousScene() {
  welcomeOverlay.classList.remove('hidden', 'door-creaking-open', 'entering-castle');
  updateHomeStormButtonLabel();
  sound.startHomeOminousAmbience(triggerVisualLightningFlash);
}

// Unlock Web Audio ominous storm automatically on first touch/click on the Home Page
function unlockHomeAudioOnFirstGesture() {
  if (welcomeOverlay.classList.contains('hidden') || isEnteringCastle) return;
  if (!sound._homeAmbience) {
    sound.startHomeOminousAmbience(triggerVisualLightningFlash);
  } else if (sound.audioCtx && sound.audioCtx.state === 'suspended') {
    sound.audioCtx.resume().then(() => {
      sound.startHomeOminousAmbience(triggerVisualLightningFlash);
    }).catch(() => {});
  }
}
welcomeOverlay.addEventListener('pointerdown', unlockHomeAudioOnFirstGesture, { passive: true });

async function openCreakingCastleDoorsAndEnter(afterOpenCallback) {
  if (isEnteringCastle) return;
  isEnteringCastle = true;
  sound.stopHomeOminousAmbience();
  welcomeOverlay.classList.add('door-creaking-open');

  // Play the slow, elongated (~2.85s) creaking wooden castle door sound in sync with the door swing!
  const doorPromise = sound.playCreakingDoorOpen();
  await new Promise((r) => setTimeout(r, 2100));
  welcomeOverlay.classList.add('entering-castle');
  await Promise.all([doorPromise, new Promise((r) => setTimeout(r, 650))]);

  welcomeOverlay.classList.add('hidden');
  welcomeOverlay.classList.remove('door-creaking-open', 'entering-castle');
  isEnteringCastle = false;

  if (afterOpenCallback) {
    afterOpenCallback();
  }
}

function syncStartingLevelButtonsUI() {
  startingLevelBtns.forEach((btn) => {
    const isActive = Number(btn.dataset.startingLevel) === pendingStartingLevel;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });
}

function populateHomeUserDropdown(snapshot) {
  if (!welcomeUserSelect) return;
  const placeholder = `<option value="" ${selectedHomeUserId ? '' : 'selected'}>👾 Choose Your Ghoul User...</option>`;
  const opts = snapshot.users.map((u) => {
    const sel = u.id === selectedHomeUserId ? 'selected' : '';
    if (u.hasSavedSession) {
      const lvlLabel = u.level === 'all' ? 'All Levels' : `Lvl ${u.level}`;
      return `<option value="${u.id}" ${sel}>${u.icon} ${u.monsterName} (${u.baseName}) — Saved: ${lvlLabel} • ⭐${u.stars}</option>`;
    }
    return `<option value="${u.id}" ${sel}>${u.icon} ${u.monsterName} (${u.baseName}) — New Session</option>`;
  });
  welcomeUserSelect.innerHTML = [placeholder, ...opts].join('');
  welcomeUserSelect.value = selectedHomeUserId || '';
}

function syncHeaderForSessionState() {
  const hasSession = Boolean(game.hasActiveSession);
  if (mainNavTabsEl) mainNavTabsEl.classList.toggle('hidden', !hasSession);
  if (headerUserControlsEl) headerUserControlsEl.classList.toggle('hidden', !hasSession);
  if (headerStarCounterEl) headerStarCounterEl.classList.toggle('hidden', !hasSession);
  if (binderBtn) binderBtn.classList.toggle('hidden', !hasSession);
  if (!hasSession && levelPillsNav) {
    levelPillsNav.classList.add('hidden');
  }
  if (backToPlayTabBtn) {
    backToPlayTabBtn.textContent = hasSession ? '🎮 Back to Game' : '🏰 Back to Home Page';
  }
}

/**
 * Ensures NO previous session exists in the background when the Haunted Home Page is shown.
 */
function clearBackgroundSessionAndShowHome(preselectNewUserId = '') {
  activeAudioToken += 1;
  sound.stopSpeech();
  binderModal.classList.add('hidden');

  const snap = game.clearActiveSession();

  if (appTopBar) appTopBar.classList.add('hidden');
  playTabView.classList.add('hidden');
  tasksTabView.classList.add('hidden');

  // Wipe background stage DOM so no previous user's card or words sit behind the Home Page
  phonicGroupsContainer.innerHTML = '';
  letterBankGrid.innerHTML = '';
  storyPassageBox.innerHTML = '';
  storyWordBank.innerHTML = '';
  cardSvgHolderEl.innerHTML = '';

  selectedHomeUserId = preselectNewUserId || '';
  pendingStartingLevel = 1;
  syncStartingLevelButtonsUI();
  populateHomeUserDropdown(snap);

  if (selectedHomeUserId && !game.hasSavedSession(selectedHomeUserId)) {
    const userSummary = snap.users.find((u) => u.id === selectedHomeUserId);
    const nameLabel = userSummary ? userSummary.monsterName : 'this ghoul';
    if (welcomeLevelBox) welcomeLevelBox.classList.remove('hidden');
    if (welcomeLevelPickerLabelEl) {
      welcomeLevelPickerLabelEl.textContent = `🎓 No saved session for ${nameLabel} — Choose Starting Level (1–20):`;
    }
    if (welcomePlayerStatusEl) {
      welcomePlayerStatusEl.textContent = `✨ Choose a starting level below (Level 1: Little Fangs), then click "Enter Monster High!"`;
    }
  } else {
    if (welcomeLevelBox) welcomeLevelBox.classList.add('hidden');
    if (welcomePlayerStatusEl) {
      welcomePlayerStatusEl.textContent =
        'Select a ghoul user to automatically resume your saved session — or choose a starting level if starting fresh!';
    }
  }

  activateHomeOminousScene();
}

/**
 * Clicking the Monster High Logo saves the current session and returns to the clean Haunted Home Page!
 */
async function saveSessionAndReturnToHomePage() {
  activeAudioToken += 1;
  sound.stopSpeech();
  binderModal.classList.add('hidden');

  if (game.hasActiveSession) {
    await saveProgressToCloud({ showFeedback: true });
  }
  clearBackgroundSessionAndShowHome('');
}

// =========================================================================
// CLOUD STORAGE + LOCAL PERSISTENCE ("Save progress" & Auto-Sync)
// =========================================================================
function setSaveBadge(text, isOk = false) {
  if (!saveStatusBadge) return;
  saveStatusBadge.textContent = text;
  saveStatusBadge.classList.toggle('saved-ok', isOk);
}

async function saveProgressToCloud({ showFeedback = false } = {}) {
  const payload = game.exportSaveData(Boolean(game.hasActiveSession));
  saveLocalBackup(payload);

  if (showFeedback) {
    setSaveBadge('☁️ Saving...', false);
    saveProgressBtn.textContent = '⏳ Saving...';
    tasksSaveProgressBtn.textContent = '⏳ Saving...';
  }

  try {
    const resp = await fetch('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    const label = data.backend === 'gcs' ? '☁️ Saved to Cloud!' : '💾 Saved!';
    setSaveBadge(label, true);
  } catch {
    setSaveBadge('💾 Saved Locally', true);
  } finally {
    if (showFeedback) {
      saveProgressBtn.textContent = '✅ Saved!';
      tasksSaveProgressBtn.textContent = '✅ Saved!';
      setTimeout(() => {
        saveProgressBtn.textContent = '💾 Save progress';
        tasksSaveProgressBtn.textContent = '💾 Save progress';
      }, 1400);
    }
    const snap = game.getSnapshot();
    renderTasksUsersRoster(snap);
    renderCustomWordsList(snap);
    if (!welcomeOverlay.classList.contains('hidden')) {
      populateHomeUserDropdown(snap);
    }
  }
}

async function hydrateFromCloudOnStartup() {
  try {
    const resp = await fetch('/api/progress', { cache: 'no-store' });
    if (!resp.ok) return;
    const json = await resp.json();
    if (json?.ok && json.state) {
      const wasActive = Boolean(game.hasActiveSession);
      const snap = game.importSaveData(json.state, { resumeActive: wasActive });
      saveLocalBackup(game.exportSaveData(false));
      setSaveBadge(json.backend === 'gcs' ? '☁️ Cloud Synced' : '💾 Ready', true);

      if (wasActive && welcomeOverlay.classList.contains('hidden')) {
        if (snap.mode === 'story') {
          renderStoryStage(snap);
        } else {
          renderWordStage(snap);
        }
      } else {
        populateHomeUserDropdown(snap);
      }
      renderTasksUsersRoster(snap);
      renderCustomWordsList(snap);
    }
  } catch {
    // Offline fallback
  }
}

window.addEventListener('pagehide', () => {
  if (!game.hasActiveSession) return;
  const payload = game.exportSaveData(false);
  saveLocalBackup(payload);
  if (navigator.sendBeacon) {
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    navigator.sendBeacon('/api/progress', blob);
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && game.hasActiveSession) {
    const payload = game.exportSaveData(false);
    saveLocalBackup(payload);
    if (navigator.sendBeacon) {
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      navigator.sendBeacon('/api/progress', blob);
    }
  }
});

// =========================================================================
// MAIN NAVIGATION TABS (Play vs Tasks), USERS & CUSTOM WORDS
// =========================================================================
function switchMainTab(tabName) {
  if (tabName === 'play' && !game.hasActiveSession) {
    clearBackgroundSessionAndShowHome('');
    return;
  }

  activeMainTab = tabName === 'tasks' ? 'tasks' : 'play';
  const isTasks = activeMainTab === 'tasks';

  if (appTopBar) appTopBar.classList.remove('hidden');
  syncHeaderForSessionState();

  tabPlayBtn.classList.toggle('active', !isTasks);
  tabPlayBtn.setAttribute('aria-selected', String(!isTasks));
  tabTasksBtn.classList.toggle('active', isTasks);
  tabTasksBtn.setAttribute('aria-selected', String(isTasks));

  playTabView.classList.toggle('hidden', isTasks || !game.hasActiveSession);
  levelPillsNav.classList.toggle('hidden', isTasks || !game.hasActiveSession);
  tasksTabView.classList.toggle('hidden', !isTasks);

  if (isTasks) {
    updateMonsterPreview();
    const snap = game.getSnapshot();
    renderTasksUsersRoster(snap);
    renderCustomWordsList(snap);
  }
}

function populateUserDropdowns(snapshot) {
  populateHomeUserDropdown(snapshot);

  const activeId = snapshot.user.id;
  const activeSummary = snapshot.users.find((u) => u.id === activeId) || snapshot.users[0];

  if (topUserSelect) {
    const opts = snapshot.users.map((u) => {
      const sel = u.id === activeId ? 'selected' : '';
      if (u.hasSavedSession) {
        const lvlLabel = u.level === 'all' ? 'All Levels' : `Lvl ${u.level}`;
        return `<option value="${u.id}" ${sel}>${u.icon} ${u.monsterName} (${u.baseName}) — ${lvlLabel} • ⭐${u.stars}</option>`;
      }
      return `<option value="${u.id}" ${sel}>${u.icon} ${u.monsterName} (${u.baseName}) — New Session</option>`;
    });
    opts.push(`<option value="__add_new__">➕ Add a new user (Tasks tab)...</option>`);
    topUserSelect.innerHTML = opts.join('');
    topUserSelect.value = activeId;
  }

  const activeLvlText = snapshot.level === 'all' ? 'All' : `Lvl ${snapshot.level}`;
  if (topResumeBtn) {
    topResumeBtn.textContent = activeSummary?.hasSavedSession
      ? `▶ Resume (${activeLvlText})`
      : '🎓 Choose Level';
  }
}

function renderTasksUsersRoster(snapshot) {
  if (!tasksUsersListEl) return;
  tasksUsersListEl.innerHTML = '';

  snapshot.users.forEach((u) => {
    const row = document.createElement('div');
    row.className = `tasks-user-card ${u.isActive ? 'active-user-row' : ''}`;
    row.setAttribute('role', 'listitem');

    const lvlDisplay = u.hasSavedSession
      ? u.level === 'all'
        ? 'All Levels'
        : `Level ${u.level}: ${u.levelName}`
      : 'No saved session yet';
    const statusChip = u.statusText ? ` • 📍 ${u.statusText}` : '';
    const savedTimeText =
      u.hasSavedSession && u.updatedAt
        ? `Saved ${new Date(u.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
        : 'Choose starting level on Home Page';

    const infoDiv = document.createElement('div');
    infoDiv.className = 'tasks-user-info';
    infoDiv.innerHTML = `
      <div class="tasks-user-title">${u.icon} ${u.monsterName} <small style="color:#c4b5fd;">(${u.baseName})</small></div>
      <div class="tasks-user-meta">🎓 ${lvlDisplay}${statusChip} • ⭐ ${u.stars} • 🃏 ${u.unlockedCount}/${snapshot.totalCardsCount} • 👑 ${u.storiesCompletedCount}/${MAX_LEVEL}</div>
      <div class="tasks-user-saved">${u.isActive ? '✨ Active Session • ' : ''}${savedTimeText}</div>
    `;

    const resumeBtn = document.createElement('button');
    resumeBtn.type = 'button';
    resumeBtn.className = 'resume-pill-btn user-resume-btn';
    resumeBtn.dataset.resumeUserId = u.id;
    if (u.hasSavedSession) {
      resumeBtn.textContent = `▶ Resume (L${u.level === 'all' ? 'All' : u.level})`;
      resumeBtn.title = `Resume ${u.monsterName} at ${lvlDisplay}${statusChip}`;
      resumeBtn.addEventListener('click', () => {
        handleResumeUser(u.id, false);
      });
    } else {
      resumeBtn.textContent = '🎓 Choose Level';
      resumeBtn.title = `Choose a starting level for ${u.monsterName}`;
      resumeBtn.addEventListener('click', () => {
        sound.playPop(540);
        clearBackgroundSessionAndShowHome(u.id);
      });
    }

    row.appendChild(infoDiv);
    row.appendChild(resumeBtn);
    tasksUsersListEl.appendChild(row);
  });
}

function renderCustomWordsList(snapshot) {
  if (!customWordsListEl) return;
  const words = snapshot.customWords || [];
  customWordsListEl.innerHTML = '';

  if (words.length === 0) {
    customWordsListEl.innerHTML = `<p class="tasks-subtext" style="grid-column: 1 / -1;">No custom words added yet. Parents &amp; admins can add custom words above for any level (1–${MAX_LEVEL})!</p>`;
    return;
  }

  words.forEach((card) => {
    const row = document.createElement('div');
    row.className = 'tasks-user-card';
    row.setAttribute('role', 'listitem');

    const splitDisplay = card.parts.map((p) => p.text).join(' + ');
    const lvlCfg = LEVEL_CONFIG[card.level] || LEVEL_CONFIG[5];

    const infoDiv = document.createElement('div');
    infoDiv.className = 'tasks-user-info';
    infoDiv.innerHTML = `
      <div class="tasks-user-title">🔮 ${card.word} <small style="color:#f0abfc;">(${lvlCfg.icon} Level ${card.level})</small></div>
      <div class="tasks-user-meta">Phonic Groups: ${splitDisplay}</div>
      <div class="tasks-user-saved">${card.cardSentence}</div>
    `;

    const btnWrap = document.createElement('div');
    btnWrap.style.display = 'flex';
    btnWrap.style.flexDirection = 'column';
    btnWrap.style.gap = '6px';

    const playWordBtn = document.createElement('button');
    playWordBtn.type = 'button';
    playWordBtn.className = 'resume-pill-btn compact-resume-btn';
    playWordBtn.textContent = '▶ Practice';
    playWordBtn.addEventListener('click', () => {
      if (!game.hasActiveSession) {
        sound.playGentleTryAgain();
        customWordFeedbackEl.textContent = `👆 Return to the Home Page and select a Ghoul User first to practice "${card.word}"!`;
        return;
      }
      sound.playPop(560);
      switchMainTab('play');
      const roundSnap = game.startCardRound(card);
      presentNewState(roundSnap);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'danger-mini-btn';
    delBtn.textContent = '🗑️ Remove';
    delBtn.addEventListener('click', () => {
      sound.playPop(380);
      game.removeCustomWord(card.id);
      saveProgressToCloud({ showFeedback: true });
      const nextSnap = game.getSnapshot();
      if (game.hasActiveSession) {
        renderTopStats(nextSnap);
      }
      renderCustomWordsList(nextSnap);
    });

    btnWrap.appendChild(playWordBtn);
    btnWrap.appendChild(delBtn);
    row.appendChild(infoDiv);
    row.appendChild(btnWrap);
    customWordsListEl.appendChild(row);
  });
}

function updateMonsterPreview() {
  const raw = newUserNameInput ? newUserNameInput.value : '';
  const profile = generateMonsterHighProfile(raw || 'Spooky', nameVariantOffset);
  if (previewMonsterIconEl) previewMonsterIconEl.textContent = profile.icon;
  if (previewMonsterNameEl) previewMonsterNameEl.textContent = profile.monsterName;
  if (previewMonsterTitleEl) previewMonsterTitleEl.textContent = profile.title;
}

function startOrResumeSelectedUser(userId, startingLevel = null) {
  const snap = game.startUserSession(userId, startingLevel);
  switchMainTab('play');
  saveProgressToCloud({ showFeedback: false });
  presentNewState(snap);
}

function handleResumeUser(userId, useCreakingDoor = false) {
  if (!game.hasSavedSession(userId)) {
    clearBackgroundSessionAndShowHome(userId);
    return;
  }

  if (useCreakingDoor && !welcomeOverlay.classList.contains('hidden')) {
    openCreakingCastleDoorsAndEnter(() => startOrResumeSelectedUser(userId, null));
    return;
  }

  sound.stopHomeOminousAmbience();
  sound.playSuccessChime();
  welcomeOverlay.classList.add('hidden');
  startOrResumeSelectedUser(userId, null);
}

function syncVoiceButtonsUI() {
  const gender = sound.getVoiceGender();
  voiceGenderBtns.forEach((btn) => {
    const isActive = btn.dataset.voiceGender === gender;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });
}

function syncLevelControls(snapshot) {
  populateUserDropdowns(snapshot);
  const levelStr = String(snapshot.level);
  const beatenSet = new Set(snapshot.completedStoryLevels || []);
  levelBtns.forEach((btn) => {
    const isActive = btn.dataset.level === levelStr;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
    const numLvl = Number(btn.dataset.level);
    if (btn.classList.contains('pill-btn') && numLvl >= 1 && numLvl <= MAX_LEVEL) {
      btn.classList.toggle('story-beaten', beatenSet.has(numLvl));
    }
  });
}

function renderTopStats(snapshot) {
  syncLevelControls(snapshot);
  starCountEl.textContent = snapshot.stars;
  unlockedCountEl.textContent = snapshot.unlockedCount;
  totalCountEl.textContent = snapshot.totalCardsCount;

  if (activeGhoulPillEl) {
    activeGhoulPillEl.textContent = `${snapshot.user.icon} ${snapshot.user.monsterName}`;
  }

  const activeLvlNum =
    snapshot.mode === 'story' && snapshot.storyView
      ? snapshot.storyView.level
      : snapshot.card.level;
  const cardLvlCfg = LEVEL_CONFIG[activeLvlNum] || LEVEL_CONFIG[1];

  if (levelBannerDescEl) {
    levelBannerDescEl.textContent = `${cardLvlCfg.icon} Level ${cardLvlCfg.level}: ${cardLvlCfg.name} • ${cardLvlCfg.shortDesc}`;
  }

  if (levelProgressTextEl && levelProgressPipsEl) {
    if (snapshot.mode === 'story') {
      levelProgressTextEl.textContent = `📖 Level ${activeLvlNum} Story Finale`;
      levelProgressPipsEl.innerHTML = '';
    } else {
      const solved = snapshot.levelWordsSolved;
      const total = snapshot.levelWordsTotal;
      levelProgressTextEl.textContent = `Story Progress: ${solved}/${total}`;
      levelProgressPipsEl.innerHTML = '';
      for (let i = 0; i < total; i++) {
        const pip = document.createElement('span');
        pip.className = `progress-pip ${i < solved ? 'done' : ''}`;
        levelProgressPipsEl.appendChild(pip);
      }
    }
  }
}

function renderCard(snapshot) {
  const { card } = snapshot;
  const revealWord = snapshot.mode === 'word' ? Boolean(snapshot.wordView?.completed) : true;
  const theme = TYPE_THEMES[card.type] || TYPE_THEMES.skullette;
  const lvlCfg = LEVEL_CONFIG[card.level] || LEVEL_CONFIG[1];

  tcgCardEl.style.background = theme.cardBg;
  tcgCardEl.style.borderColor = theme.border;
  cardArtFrameEl.style.background = theme.artBg;
  cardArtFrameEl.style.borderColor = theme.border;

  cardStageEl.textContent = `${lvlCfg.icon} ${lvlCfg.badge}`;

  const wordRegex = new RegExp(escapeRegExp(card.word), 'i');
  if (!revealWord && wordRegex.test(card.characterTitle)) {
    if (card.characterTitle.toLowerCase() === card.word.toLowerCase()) {
      cardTitleEl.textContent = '??? Mystery Ghoul';
    } else {
      cardTitleEl.textContent = maskTargetWordInText(card.characterTitle, card.word, false);
    }
  } else {
    cardTitleEl.textContent = card.characterTitle;
  }

  cardPowerEl.textContent = card.charmPower;
  cardTypeIconEl.textContent = theme.icon;
  cardSvgHolderEl.innerHTML = MONSTER_SVGS[card.svgKey] || MONSTER_SVGS.skullette;
  cardCodeEl.textContent = card.cardCode;

  cardMoveIconEl.textContent = theme.icon;
  cardMoveNameEl.textContent = maskTargetWordInText(card.storyTitle, card.word, revealWord);
  cardMoveDmgEl.textContent = card.storyPoints;
  cardSentenceEl.textContent = maskTargetWordInText(card.cardSentence, card.word, revealWord);

  if (cardSoundFamilyEl) {
    cardSoundFamilyEl.textContent = `Phonic Mix: ${card.soundGroup}`;
  }

  const isUnlocked = snapshot.unlockedIds.includes(card.id);
  cardCollectedBadgeEl.classList.toggle('hidden', !isUnlocked);
  tcgCardEl.classList.toggle('card-won', revealWord && snapshot.mode === 'word');
}

function clearRetryEncourageHighlights() {
  targetSoundHeroEl.classList.remove('encourage-pulse');
  hearWordBtn.classList.remove('encourage-pulse');
  hearGroupsBtn.classList.remove('encourage-pulse');
  coachMessageEl.classList.remove('coach-retry');
}

function renderPhonicGroupsAndSpaces(snapshot, wrongGroupIndices = []) {
  const { wordView } = snapshot;
  if (!wordView) return;

  const wrongGroupSet = new Set(wrongGroupIndices);
  phonicGroupsContainer.innerHTML = '';

  wordView.groups.forEach((group) => {
    const pod = document.createElement('div');
    pod.className = 'phonic-group-pod';
    pod.dataset.groupIndex = String(group.groupIndex);
    if (wordView.needsRetry && group.slots.some((s) => s.status === 'wrong')) {
      pod.classList.add('group-needs-attention');
    }

    const groupAudioBtn = document.createElement('button');
    groupAudioBtn.type = 'button';
    groupAudioBtn.className = 'phonic-group-audio-btn';
    if (
      wordView.needsRetry &&
      (wrongGroupSet.has(group.groupIndex) || group.slots.some((s) => s.status === 'wrong'))
    ) {
      groupAudioBtn.classList.add('encourage-pulse');
    }
    groupAudioBtn.innerHTML = group.revealedText
      ? `🔊 "${group.revealedText}"`
      : `🔊 Sound ${group.groupIndex + 1} (${group.letterCount})`;
    groupAudioBtn.title = `Hear phonic group ${group.groupIndex + 1}`;
    groupAudioBtn.addEventListener('click', () => {
      const partObj = wordView.card.parts[group.groupIndex];
      pod.classList.remove('group-speaking');
      void pod.offsetWidth;
      pod.classList.add('group-speaking');
      setTimeout(() => pod.classList.remove('group-speaking'), 460);
      if (!partObj.phoneme) sound.playPop(540 + group.groupIndex * 50);
      sound.speakPart(partObj, { rate: 0.78 });
    });

    const row = document.createElement('div');
    row.className = 'group-letter-row';

    group.slots.forEach((slot) => {
      const box = document.createElement('button');
      box.type = 'button';
      box.className = 'letter-space-box';
      box.dataset.slotIndex = String(slot.flatIndex);
      if (slot.isCursor) box.classList.add('is-cursor');
      if (slot.status === 'filled') box.classList.add('is-filled');
      if (slot.status === 'correct') box.classList.add('is-correct');
      if (slot.status === 'wrong') box.classList.add('is-wrong');

      if (slot.enteredChar) {
        box.textContent = slot.enteredChar;
        box.setAttribute('aria-label', `Letter space ${slot.flatIndex + 1}: ${slot.enteredChar}`);
      } else {
        const bar = document.createElement('span');
        bar.className = 'letter-placeholder-bar';
        box.appendChild(bar);
        box.setAttribute('aria-label', `Empty letter space ${slot.flatIndex + 1}`);
      }

      box.addEventListener('click', () => {
        if (wordView.completed) return;
        sound.playPop(460);
        if (slot.isCursor && slot.enteredChar) {
          const nextSnap = game.clearSlot(slot.flatIndex);
          renderWordStage(nextSnap);
          scheduleAutoSave();
        } else {
          const nextSnap = game.setCursor(slot.flatIndex);
          renderWordStage(nextSnap);
        }
      });

      row.appendChild(box);
    });

    pod.appendChild(groupAudioBtn);
    pod.appendChild(row);
    phonicGroupsContainer.appendChild(pod);
  });

  const spacedDisplay = wordView.letterSlots
    .map((s) => (s.enteredChar ? s.enteredChar : '_'))
    .join(wordView.completed || wordView.allFilled ? '' : ' ');

  madeWordTextEl.textContent = wordView.completed ? wordView.card.word : spacedDisplay;

  madeWordCheckBtn.classList.remove(
    'incomplete',
    'ready-to-check',
    'word-wrong-shake',
    'word-verified'
  );
  if (wordView.completed) {
    madeWordCheckBtn.classList.add('word-verified');
    madeWordHintEl.textContent = '✨ Spelled Right! Tap to hear it again!';
  } else if (wordView.needsRetry) {
    madeWordCheckBtn.classList.add('word-wrong-shake');
    madeWordHintEl.textContent = wordView.allFilled
      ? '👆 Fix the highlighted letters or click your word to check again!'
      : '🎧 Sound out the word & phonic groups, fill spaces, then click here!';
  } else if (wordView.allFilled) {
    madeWordCheckBtn.classList.add('ready-to-check');
    madeWordHintEl.textContent = '👆 Click the word you made to check spelling!';
  } else {
    madeWordCheckBtn.classList.add('incomplete');
    const left = wordView.letterSlots.filter((s) => !s.enteredChar).length;
    madeWordHintEl.textContent = `Add ${left} more letter${left === 1 ? '' : 's'}, then click your word to check!`;
  }
}

function renderLetterBank(snapshot) {
  const { wordView } = snapshot;
  if (!wordView) return;

  if (wordView.completed) {
    choicesPanel.classList.add('hidden');
    celebrationPanel.classList.remove('hidden');

    const partsEq = wordView.card.parts.map((p) => `"${p.text}"`).join(' + ');
    celebrationTitleEl.textContent = `Freaky-Fab, ${snapshot.user.monsterName}! You spelled ${wordView.card.word}!`;
    celebrationDetailEl.textContent = `${partsEq} spells ${wordView.card.word}!`;

    const allLevelWordsDone =
      snapshot.level !== 'all' &&
      snapshot.levelWordsSolved >= snapshot.levelWordsTotal &&
      snapshot.levelWordsTotal > 0;
    nextCardBtn.textContent = allLevelWordsDone
      ? `📖 Play Level ${wordView.card.level} Story! ➡️`
      : 'Next Word ➡️';
    return;
  }

  choicesPanel.classList.remove('hidden');
  celebrationPanel.classList.add('hidden');

  letterBankGrid.innerHTML = '';
  wordView.letterPool.forEach((letterChar) => {
    const keyBtn = document.createElement('button');
    keyBtn.type = 'button';
    keyBtn.className = 'letter-key-btn';
    keyBtn.dataset.letter = letterChar;
    keyBtn.textContent = letterChar;
    attachLetterTapAndDrag(keyBtn, letterChar);
    letterBankGrid.appendChild(keyBtn);
  });
}

function attachLetterTapAndDrag(keyBtn, letterChar) {
  let pointerId = null;
  let startX = 0;
  let startY = 0;
  let isDragging = false;
  let ghostEl = null;

  const findHoveredLetterSlot = (clientX, clientY) => {
    const boxes = phonicGroupsContainer.querySelectorAll('.letter-space-box');
    for (const box of boxes) {
      const r = box.getBoundingClientRect();
      if (
        clientX >= r.left - 10 &&
        clientX <= r.right + 10 &&
        clientY >= r.top - 10 &&
        clientY <= r.bottom + 10
      ) {
        return box;
      }
    }
    return null;
  };

  const clearSlotHover = () => {
    phonicGroupsContainer
      .querySelectorAll('.letter-space-box.drop-ready')
      .forEach((b) => b.classList.remove('drop-ready'));
  };

  const cleanup = () => {
    if (ghostEl) {
      ghostEl.remove();
      ghostEl = null;
    }
    clearSlotHover();
    isDragging = false;
    pointerId = null;
  };

  keyBtn.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    isDragging = false;
    try {
      keyBtn.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic events
    }
  });

  keyBtn.addEventListener('pointermove', (e) => {
    if (pointerId === null || e.pointerId !== pointerId) return;
    if (!isDragging && Math.hypot(e.clientX - startX, e.clientY - startY) >= 12) {
      isDragging = true;
      ghostEl = document.createElement('div');
      ghostEl.className = 'drag-ghost-tile';
      ghostEl.textContent = letterChar;
      document.body.appendChild(ghostEl);
    }
    if (isDragging && ghostEl) {
      const lift = e.pointerType === 'touch' ? 24 : 0;
      const gy = e.clientY - lift;
      ghostEl.style.left = `${e.clientX}px`;
      ghostEl.style.top = `${gy}px`;
      clearSlotHover();
      const targetBox = findHoveredLetterSlot(e.clientX, gy);
      if (targetBox) targetBox.classList.add('drop-ready');
    }
  });

  keyBtn.addEventListener('pointerup', (e) => {
    if (pointerId === null || e.pointerId !== pointerId) return;
    if (!isDragging) {
      cleanup();
      handleAddLetter(letterChar, null);
      return;
    }
    const lift = e.pointerType === 'touch' ? 24 : 0;
    const targetBox = findHoveredLetterSlot(e.clientX, e.clientY - lift);
    const slotIdx = targetBox ? Number(targetBox.dataset.slotIndex) : null;
    cleanup();
    handleAddLetter(letterChar, slotIdx);
  });

  keyBtn.addEventListener('pointercancel', cleanup);
}

function handleAddLetter(letterChar, targetSlotIndex = null) {
  sound.playPop(540);
  clearRetryEncourageHighlights();
  const res = game.addLetter(letterChar, targetSlotIndex);
  renderWordStage(res.snapshot);
  scheduleAutoSave();
  if (res.status === 'word-ready-to-check') {
    coachMessageEl.textContent =
      'All spaces filled! Now click the glowing word you made to check if the spelling is okay!';
  }
}

function renderWordStage(snapshot, wrongGroupIndices = []) {
  wordModeViewEl.classList.remove('hidden');
  storyModeViewEl.classList.add('hidden');
  openStoryBtn.classList.remove('hidden');

  renderTopStats(snapshot);
  renderCard(snapshot);
  renderPhonicGroupsAndSpaces(snapshot, wrongGroupIndices);
  renderLetterBank(snapshot);
  if (snapshot.card) {
    sound.prefetchCard(snapshot.card);
  }
}

async function playFullWordAndPhonicGroups(card, token) {
  const rate = getRateForCard(card);
  const pods = Array.from(phonicGroupsContainer.querySelectorAll('.phonic-group-pod'));

  await sound.speakWordThenGroups(
    card.wordTts,
    card.parts,
    (step) => {
      if (token !== activeAudioToken) return;
      targetSoundHeroEl.classList.toggle('speaking-glow', step === 'full');
      pods.forEach((p) => p.classList.remove('group-speaking'));
      if (typeof step === 'number' && pods[step]) {
        pods[step].classList.add('group-speaking');
      }
    },
    rate
  );
  if (token === activeAudioToken) {
    targetSoundHeroEl.classList.remove('speaking-glow');
    pods.forEach((p) => p.classList.remove('group-speaking'));
  }
}

async function playPhonicGroupsOnly(card, token) {
  const rate = getRateForCard(card);
  const pods = Array.from(phonicGroupsContainer.querySelectorAll('.phonic-group-pod'));

  for (let i = 0; i < card.parts.length; i++) {
    if (token !== activeAudioToken) return;
    pods.forEach((p) => p.classList.remove('group-speaking'));
    if (pods[i]) pods[i].classList.add('group-speaking');
    if (!card.parts[i].phoneme) sound.playPop(480 + i * 65);
    await sound.speakPart(card.parts[i], { rate: Math.max(0.76, rate - 0.04) });
    await new Promise((r) => setTimeout(r, 150));
  }
  pods.forEach((p) => p.classList.remove('group-speaking'));
}

async function presentNewState(snapshot) {
  const token = ++activeAudioToken;
  clearRetryEncourageHighlights();

  if (snapshot.mode === 'story') {
    renderStoryStage(snapshot);
    sound.playSuccessChime();
    await sound.speak(`${snapshot.storyView.title}. Drag the right word into each blank!`, {
      rate: 0.88
    });
    return;
  }

  renderWordStage(snapshot);
  coachMessageEl.textContent = `${snapshot.user.monsterName}, listen to the whole word and each phonic sound, add the letters, then click your word to check!`;

  await playFullWordAndPhonicGroups(snapshot.card, token);
}

async function onCheckMadeWord() {
  const snapBefore = game.getSnapshot();
  if (!snapBefore || snapBefore.mode !== 'word') return;

  if (snapBefore.wordView?.completed) {
    const token = ++activeAudioToken;
    await playFullWordAndPhonicGroups(snapBefore.card, token);
    return;
  }

  const token = ++activeAudioToken;
  const result = game.checkMadeWord();

  if (result.status === 'incomplete') {
    sound.playGentleTryAgain();
    renderWordStage(result.snapshot);
    coachMessageEl.textContent = `Fill in ${result.missingCount} more letter space${result.missingCount === 1 ? '' : 's'} first, then click your word to check!`;
    return;
  }

  if (result.status === 'word-wrong') {
    sound.playGentleTryAgain();
    renderWordStage(result.snapshot, result.wrongGroupIndices);

    targetSoundHeroEl.classList.add('encourage-pulse');
    hearWordBtn.classList.add('encourage-pulse');
    hearGroupsBtn.classList.add('encourage-pulse');
    coachMessageEl.classList.add('coach-retry');
    coachMessageEl.textContent = `Not quite "${result.madeWord}", ${result.snapshot.user.monsterName}! Please try again — press "Sound Out Word & Phonic Groups" or tap each 🔊 Sound button above the boxes to hear the whole word and individual phonic groupings!`;

    await sound.speak(
      'Nice try! Press the sound button to hear the whole word and each phonic group, then try again!',
      { rate: 0.88 }
    );
    return;
  }

  if (result.status === 'word-correct') {
    clearRetryEncourageHighlights();
    sound.playBigPop();
    saveProgressToCloud({ showFeedback: false });
    renderWordStage(result.snapshot);
    coachMessageEl.textContent = result.card.cardSentence;

    const btnRect = madeWordCheckBtn.getBoundingClientRect();
    spawnBurstParticles(btnRect.left + btnRect.width / 2, btnRect.top + btnRect.height / 2);
    spawnConfetti();

    const pods = Array.from(phonicGroupsContainer.querySelectorAll('.phonic-group-pod'));
    await new Promise((r) => setTimeout(r, 320));
    if (token !== activeAudioToken) return;

    await sound.speakBlendSequence(result.card.parts, result.card.wordTts, (step) => {
      if (token !== activeAudioToken) return;
      pods.forEach((p) => p.classList.remove('group-speaking'));
      if (typeof step === 'number' && pods[step]) {
        pods[step].classList.add('group-speaking');
      }
    });
    pods.forEach((p) => p.classList.remove('group-speaking'));
  }
}

// =========================================================================
// STORY MODE UI & DRAG-AND-DROP
// =========================================================================
function renderStoryStage(snapshot) {
  wordModeViewEl.classList.add('hidden');
  storyModeViewEl.classList.remove('hidden');
  openStoryBtn.classList.add('hidden');

  renderTopStats(snapshot);
  renderCard(snapshot);

  const { storyView } = snapshot;
  if (!storyView) return;

  storyTitleEl.textContent = storyView.title;
  storyPassageBox.innerHTML = '';

  storyView.segments.forEach((seg) => {
    if (seg.type === 'text') {
      const span = document.createElement('span');
      span.textContent = seg.text;
      storyPassageBox.appendChild(span);
    } else {
      const blankInfo = storyView.blanks[seg.blankIndex];
      const slotBtn = document.createElement('button');
      slotBtn.type = 'button';
      slotBtn.className = `story-blank-slot ${blankInfo.isFilled ? 'slot-filled-story' : ''}`;
      slotBtn.dataset.blankIndex = String(seg.blankIndex);
      slotBtn.textContent = blankInfo.isFilled ? blankInfo.filledWord : '_____';

      slotBtn.addEventListener('click', () => {
        if (blankInfo.isFilled) {
          sound.speak(blankInfo.filledWord, { rate: 0.85 });
          return;
        }
        if (storyView.selectedWord) {
          const rect = slotBtn.getBoundingClientRect();
          handleStoryWordDrop(
            storyView.selectedWord,
            seg.blankIndex,
            rect.left + rect.width / 2,
            rect.top + rect.height / 2
          );
        } else {
          sound.playPop(460);
          storyCoachMessageEl.textContent =
            'Drag a word from the Word Bank below into this blank (or tap a word first)!';
        }
      });

      storyPassageBox.appendChild(slotBtn);
    }
  });

  if (storyView.completed) {
    storyBankPanel.classList.add('hidden');
    storyCompletePanel.classList.remove('hidden');

    const nextLvl = storyView.level < MAX_LEVEL ? storyView.level + 1 : null;
    storyCompleteTitleEl.textContent =
      storyView.level === MAX_LEVEL
        ? `💎 Monster High Level ${MAX_LEVEL} Supreme Champion, ${snapshot.user.monsterName}!`
        : `🎉 Level ${storyView.level} Story Complete!`;
    storyCompleteDetailEl.textContent = nextLvl
      ? `Freaky-fab reading! You unlocked +3 ⭐ Bonus Stars — ready for Level ${nextLvl}?`
      : `You conquered all ${MAX_LEVEL} Monster High levels and stories! (+3 ⭐ Bonus Stars!)`;
    nextLevelBtn.textContent = nextLvl ? `Go to Level ${nextLvl} ➡️` : 'Replay Level 1 🔄';
    nextLevelBtn.dataset.nextLevel = String(nextLvl || 1);
    return;
  }

  storyBankPanel.classList.remove('hidden');
  storyCompletePanel.classList.add('hidden');

  storyWordBank.innerHTML = '';
  storyView.wordBank.forEach((item) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'story-word-chip';
    if (item.isUsed) chip.classList.add('used-chip');
    if (item.isSelected) chip.classList.add('selected-chip');
    chip.dataset.storyWord = item.word;
    chip.textContent = item.word;

    attachStoryWordDragAndTap(chip, item);
    storyWordBank.appendChild(chip);
  });
}

function attachStoryWordDragAndTap(chip, item) {
  let pointerId = null;
  let startX = 0;
  let startY = 0;
  let isDragging = false;
  let ghostEl = null;

  const findHoveredStoryBlank = (clientX, clientY) => {
    const slots = storyPassageBox.querySelectorAll('.story-blank-slot:not(.slot-filled-story)');
    for (const s of slots) {
      const r = s.getBoundingClientRect();
      if (
        clientX >= r.left - 18 &&
        clientX <= r.right + 18 &&
        clientY >= r.top - 18 &&
        clientY <= r.bottom + 18
      ) {
        return s;
      }
    }
    return null;
  };

  const clearBlankHover = () => {
    storyPassageBox
      .querySelectorAll('.story-blank-slot.drop-ready')
      .forEach((s) => s.classList.remove('drop-ready'));
  };

  const cleanup = () => {
    if (ghostEl) {
      ghostEl.remove();
      ghostEl = null;
    }
    clearBlankHover();
    isDragging = false;
    pointerId = null;
  };

  chip.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    isDragging = false;
    try {
      chip.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic events
    }
  });

  chip.addEventListener('pointermove', (e) => {
    if (pointerId === null || e.pointerId !== pointerId) return;
    if (!isDragging && Math.hypot(e.clientX - startX, e.clientY - startY) >= 10) {
      isDragging = true;
      sound.playPop(510);
      ghostEl = document.createElement('div');
      ghostEl.className = 'drag-ghost-tile';
      ghostEl.textContent = item.word;
      document.body.appendChild(ghostEl);
    }
    if (isDragging && ghostEl) {
      const lift = e.pointerType === 'touch' ? 24 : 0;
      const gy = e.clientY - lift;
      ghostEl.style.left = `${e.clientX}px`;
      ghostEl.style.top = `${gy}px`;
      clearBlankHover();
      const hovered = findHoveredStoryBlank(e.clientX, gy);
      if (hovered) hovered.classList.add('drop-ready');
    }
  });

  chip.addEventListener('pointerup', (e) => {
    if (pointerId === null || e.pointerId !== pointerId) return;
    if (!isDragging) {
      cleanup();
      sound.playPop(540);
      sound.speak(item.wordTts, { rate: 0.84 });
      const nextSnap = game.selectStoryWord(item.word);
      renderStoryStage(nextSnap);
      return;
    }
    const lift = e.pointerType === 'touch' ? 24 : 0;
    const gy = e.clientY - lift;
    const hovered = findHoveredStoryBlank(e.clientX, gy);
    const blankIdx = hovered ? Number(hovered.dataset.blankIndex) : -1;
    cleanup();
    if (blankIdx >= 0) {
      handleStoryWordDrop(item.word, blankIdx, e.clientX, gy);
    }
  });

  chip.addEventListener('pointercancel', cleanup);
}

async function handleStoryWordDrop(wordText, blankIndex, dropX, dropY) {
  const token = ++activeAudioToken;
  const res = game.submitStoryBlank(wordText, blankIndex);

  if (res.status === 'blank-wrong') {
    sound.playGentleTryAgain();
    const slotEl = storyPassageBox.querySelector(`[data-blank-index="${blankIndex}"]`);
    if (slotEl) {
      slotEl.classList.remove('wrong-wiggle');
      void slotEl.offsetWidth;
      slotEl.classList.add('wrong-wiggle');
    }
    storyCoachMessageEl.textContent = `Hmm, "${wordText}" belongs in a different spot — read the sentence again and try another word!`;
    await sound.speak('Read the sentence closely and try another word!', { rate: 0.88 });
    return;
  }

  if (res.status === 'blank-correct') {
    sound.playBigPop();
    saveProgressToCloud({ showFeedback: false });
    renderStoryStage(res.snapshot);
    spawnBurstParticles(dropX, dropY);
    storyCoachMessageEl.textContent = `Awesome! "${res.word}" fits right into the story!`;
    await sound.speak(res.word, { rate: 0.86 });
    return;
  }

  if (res.status === 'story-complete') {
    sound.playBigPop();
    saveProgressToCloud({ showFeedback: false });
    renderStoryStage(res.snapshot);
    spawnBurstParticles(dropX, dropY);
    spawnConfetti();
    storyCoachMessageEl.textContent = 'Freaky-fab! Listen to your completed Monster High story!';

    await new Promise((r) => setTimeout(r, 320));
    if (token !== activeAudioToken) return;
    sound.playSuccessChime();
    await sound.speak(res.fullStoryText, { rate: 0.88 });
  }
}

function spawnBurstParticles(centerX, centerY) {
  const popIcons = ['💜', '✨', '🦇', '⚡', '💀', '🔮', '🌙', '💫'];
  for (let i = 0; i < 10; i++) {
    const p = document.createElement('span');
    p.className = 'pop-burst-particle';
    p.textContent = popIcons[i % popIcons.length];
    const angle = (Math.PI * 2 * i) / 10;
    const dist = 68 + Math.random() * 44;
    p.style.left = `${centerX}px`;
    p.style.top = `${centerY}px`;
    p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 700);
  }
}

function spawnConfetti() {
  confettiLayer.innerHTML = '';
  const symbols = ['💜', '✨', '🦇', '⚡', '💀', '🌙', '🔮'];
  for (let i = 0; i < 24; i++) {
    const star = document.createElement('span');
    star.className = 'confetti-star';
    star.textContent = symbols[i % symbols.length];
    star.style.left = `${Math.random() * 94 + 3}%`;
    star.style.top = `${Math.random() * 15}%`;
    star.style.animationDelay = `${Math.random() * 0.35}s`;
    confettiLayer.appendChild(star);
  }
  setTimeout(() => {
    confettiLayer.innerHTML = '';
  }, 2000);
}

function renderBinder() {
  const snap = game.getSnapshot();
  const unlockedSet = new Set(snap.unlockedIds);
  const allCards = game.getAllCards();
  binderGrid.innerHTML = '';

  const filteredCards = allCards.filter((card) => {
    if (activeBinderFilter === 'unlocked') return unlockedSet.has(card.id);
    if (activeBinderFilter === 'custom') return Boolean(card.isCustomWord);
    if (activeBinderFilter.startsWith('level-')) {
      const targetLvl = Number(activeBinderFilter.replace('level-', ''));
      return card.level === targetLvl;
    }
    return true;
  });

  if (filteredCards.length === 0) {
    binderGrid.innerHTML = `<p style="grid-column: 1 / -1; text-align:center; padding: 28px; font-weight:800; color:#c4b5fd;">No cards in this filter yet — spell mystery words or add custom words under Tasks!</p>`;
    return;
  }

  filteredCards.forEach((card) => {
    const unlocked = unlockedSet.has(card.id);
    const theme = TYPE_THEMES[card.type] || TYPE_THEMES.skullette;
    const lvlCfg = LEVEL_CONFIG[card.level] || LEVEL_CONFIG[1];
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `mini-binder-card ${unlocked ? '' : 'locked'}`;
    item.style.background = theme.cardBg;
    item.style.borderColor = theme.border;

    const splitLabel = card.parts.map((p) => p.text).join(' + ');

    item.innerHTML = `
      <div class="mini-card-top">
        <span class="mini-lvl-tag">${lvlCfg.icon} L${card.level}</span>
        <span class="mini-card-title">${unlocked ? card.characterTitle : '??? Mystery Card'}</span>
      </div>
      <div class="mini-card-svg">${MONSTER_SVGS[card.svgKey] || MONSTER_SVGS.skullette}</div>
      <div class="mini-word-pill">${unlocked ? `${splitLabel} = ${card.word}` : `🔒 ${card.word.length} Letters • Tap to Spell`}</div>
    `;

    item.addEventListener('click', () => {
      binderModal.classList.add('hidden');
      switchMainTab('play');
      const roundSnap = game.startCardRound(card);
      presentNewState(roundSnap);
    });

    binderGrid.appendChild(item);
  });
}

// =========================================================================
// EVENT LISTENERS
// =========================================================================
brandHomeLogoBtn.addEventListener('click', () => {
  sound.playPop(500);
  saveSessionAndReturnToHomePage();
});

homeStormSoundBtn.addEventListener('click', () => {
  const isMuted = sound.toggleMute();
  muteBtn.textContent = isMuted ? '🔇' : '🔊';
  updateHomeStormButtonLabel();
  if (isMuted) {
    sound.stopHomeOminousAmbience();
  } else {
    sound.startHomeOminousAmbience(triggerVisualLightningFlash);
  }
});

tabPlayBtn.addEventListener('click', () => {
  sound.playPop(540);
  switchMainTab('play');
});

tabTasksBtn.addEventListener('click', () => {
  sound.playPop(560);
  switchMainTab('tasks');
});

backToPlayTabBtn.addEventListener('click', () => {
  sound.playPop(540);
  switchMainTab('play');
});

welcomeOpenTasksBtn.addEventListener('click', () => {
  openCreakingCastleDoorsAndEnter(() => {
    switchMainTab('tasks');
    newUserNameInput.focus();
  });
});

welcomeUserSelect.addEventListener('change', () => {
  const uid = welcomeUserSelect.value;
  selectedHomeUserId = uid;

  if (!uid) {
    if (welcomeLevelBox) welcomeLevelBox.classList.add('hidden');
    if (welcomePlayerStatusEl) {
      welcomePlayerStatusEl.textContent =
        'Select a ghoul user to automatically resume your saved session — or choose a starting level if starting fresh!';
    }
    return;
  }

  const snap = game.getSnapshot();
  const userSummary = snap.users.find((u) => u.id === uid);

  if (game.hasSavedSession(uid)) {
    if (welcomeLevelBox) welcomeLevelBox.classList.add('hidden');
    if (welcomePlayerStatusEl && userSummary) {
      const lvlLabel =
        userSummary.level === 'all'
          ? 'All Levels'
          : `Level ${userSummary.level} (${userSummary.levelName})`;
      welcomePlayerStatusEl.textContent = `✨ Resuming ${userSummary.monsterName} at ${lvlLabel}...`;
    }
    openCreakingCastleDoorsAndEnter(() => {
      startOrResumeSelectedUser(uid, null);
    });
    return;
  }

  // No saved session for this user — let them choose their starting level!
  sound.playPop(560);
  pendingStartingLevel = 1;
  syncStartingLevelButtonsUI();
  if (welcomeLevelBox) welcomeLevelBox.classList.remove('hidden');
  if (welcomeLevelPickerLabelEl && userSummary) {
    welcomeLevelPickerLabelEl.textContent = `🎓 No saved session for ${userSummary.monsterName} — Choose Starting Level (1–20):`;
  }
  if (welcomePlayerStatusEl) {
    welcomePlayerStatusEl.textContent =
      '✨ Choose your starting level below (Level 1: Little Fangs), then click "Enter Monster High!"';
  }
});

startingLevelBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    pendingStartingLevel = Number(btn.dataset.startingLevel) || 1;
    sound.playPop(540);
    syncStartingLevelButtonsUI();
    const cfg = LEVEL_CONFIG[pendingStartingLevel] || LEVEL_CONFIG[1];
    if (welcomePlayerStatusEl) {
      welcomePlayerStatusEl.textContent = `🎓 Starting at Level ${cfg.level} (${cfg.name}) — click "Enter Monster High!" to begin!`;
    }
  });
});

topUserSelect.addEventListener('change', () => {
  const uid = topUserSelect.value;
  if (uid === '__add_new__') {
    topUserSelect.value = game.getCurrentUser().id;
    sound.playPop(580);
    switchMainTab('tasks');
    newUserNameInput.focus();
    return;
  }
  handleResumeUser(uid, false);
});

topResumeBtn.addEventListener('click', () => {
  const uid = topUserSelect.value;
  if (uid && uid !== '__add_new__') {
    handleResumeUser(uid, false);
  }
});

saveProgressBtn.addEventListener('click', () => {
  sound.playPop(620);
  saveProgressToCloud({ showFeedback: true });
});

tasksSaveProgressBtn.addEventListener('click', () => {
  sound.playPop(620);
  saveProgressToCloud({ showFeedback: true });
});

newUserNameInput.addEventListener('input', () => {
  nameVariantOffset = 0;
  updateMonsterPreview();
});

remixMonsterNameBtn.addEventListener('click', () => {
  sound.playPop(590);
  nameVariantOffset += 1;
  updateMonsterPreview();
});

addUserForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const rawName = newUserNameInput.value.trim();
  if (!rawName) return;

  const chosenMonsterName = previewMonsterNameEl.textContent;
  const { createdUser } = game.addUserFromName(rawName, {
    variantOffset: nameVariantOffset,
    customMonsterName: chosenMonsterName,
    autoStart: false
  });

  newUserNameInput.value = '';
  nameVariantOffset = 0;
  updateMonsterPreview();
  sound.playSuccessChime();
  spawnConfetti();
  saveProgressToCloud({ showFeedback: true });

  // Return to Haunted Home Page with the new user selected so they can choose their starting level!
  clearBackgroundSessionAndShowHome(createdUser.id);
});

// Parent & Admin Custom Word Builder Events
customWordInput.addEventListener('input', () => {
  const clean = customWordInput.value.replace(/[^a-zA-Z]/g, '');
  if (clean.length >= 2) {
    customWordSplitInput.value = autoSplitWordIntoPhonicGroups(clean).join(' + ');
  } else {
    customWordSplitInput.value = '';
  }
});

previewCustomWordSoundBtn.addEventListener('click', async () => {
  try {
    const tempCard = buildCustomPhonicCard({
      word: customWordInput.value,
      customSplit: customWordSplitInput.value,
      level: Number(customWordLevelSelect.value) || 10,
      clueSentence: customWordSentenceInput.value
    });
    customWordFeedbackEl.textContent = `🔊 Previewing "${tempCard.word}": ${tempCard.parts.map((p) => p.text).join(' + ')}`;
    await sound.speakWordThenGroups(tempCard.wordTts, tempCard.parts, null, 0.84);
  } catch (err) {
    sound.playGentleTryAgain();
    customWordFeedbackEl.textContent = err.message;
  }
});

addCustomWordForm.addEventListener('submit', (e) => {
  e.preventDefault();
  try {
    const addedCard = game.addCustomWord({
      word: customWordInput.value,
      customSplit: customWordSplitInput.value,
      level: Number(customWordLevelSelect.value) || 10,
      clueSentence: customWordSentenceInput.value
    });

    customWordInput.value = '';
    customWordSplitInput.value = '';
    customWordSentenceInput.value = '';
    customWordFeedbackEl.textContent = `✅ Added "${addedCard.word}" (${addedCard.parts.map((p) => p.text).join(' + ')}) to Level ${addedCard.level} and saved to Cloud Storage!`;

    sound.playSuccessChime();
    spawnConfetti();
    saveProgressToCloud({ showFeedback: true });

    const snap = game.getSnapshot();
    if (game.hasActiveSession) {
      renderTopStats(snap);
    }
    renderCustomWordsList(snap);
  } catch (err) {
    sound.playGentleTryAgain();
    customWordFeedbackEl.textContent = err.message;
  }
});

levelBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!game.hasActiveSession) return;
    const rawLvl = btn.dataset.level;
    const nextLevel = rawLvl === 'all' ? 'all' : Number(rawLvl);
    sound.playPop(560);
    const snap = game.setLevel(nextLevel);
    saveProgressToCloud({ showFeedback: false });

    switchMainTab('play');
    presentNewState(snap);
  });
});

voiceGenderBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const gender = btn.dataset.voiceGender;
    sound.setVoiceGender(gender);
    syncVoiceButtonsUI();
    sound.playPop(gender === 'female' ? 640 : 440);
    const snap = game.getSnapshot();
    if (game.hasActiveSession && snap && snap.card) {
      sound.prefetchCard(snap.card);
    }
    if (welcomeOverlay.classList.contains('hidden')) {
      sound.speak(
        gender === 'female'
          ? 'Freaky fab! Listen closely and spell each Monster High word!'
          : 'Welcome to Monster High! Listen closely and spell each word!',
        { rate: 0.88 }
      );
    }
  });
});

startGameBtn.addEventListener('click', () => {
  const uid = welcomeUserSelect.value;
  if (!uid) {
    sound.playGentleTryAgain();
    if (welcomePlayerStatusEl) {
      welcomePlayerStatusEl.textContent =
        '👆 Please select your Ghoul User above first (or click Tasks to add a new ghoul)!';
    }
    welcomeUserSelect.focus();
    return;
  }

  if (game.hasSavedSession(uid)) {
    openCreakingCastleDoorsAndEnter(() => {
      startOrResumeSelectedUser(uid, null);
    });
    return;
  }

  const chosenLvl = pendingStartingLevel || 1;
  openCreakingCastleDoorsAndEnter(() => {
    startOrResumeSelectedUser(uid, chosenLvl);
  });
});

targetSoundHeroEl.addEventListener('click', () => {
  const snap = game.getSnapshot();
  if (!snap) return;
  const token = ++activeAudioToken;
  playFullWordAndPhonicGroups(snap.card, token);
});

hearWordBtn.addEventListener('click', () => {
  const snap = game.getSnapshot();
  if (!snap) return;
  sound.playPop(520);
  sound.speak(snap.card.wordTts, { rate: getRateForCard(snap.card) });
});

hearGroupsBtn.addEventListener('click', () => {
  const snap = game.getSnapshot();
  if (!snap) return;
  const token = ++activeAudioToken;
  playPhonicGroupsOnly(snap.card, token);
});

madeWordCheckBtn.addEventListener('click', () => {
  onCheckMadeWord();
});

backspaceLetterBtn.addEventListener('click', () => {
  sound.playPop(420);
  clearRetryEncourageHighlights();
  const snap = game.backspace();
  renderWordStage(snap);
  scheduleAutoSave();
});

clearLettersBtn.addEventListener('click', () => {
  sound.playPop(390);
  clearRetryEncourageHighlights();
  const snap = game.clearAllLetters();
  renderWordStage(snap);
  scheduleAutoSave();
});

replayBlendBtn.addEventListener('click', () => {
  const snap = game.getSnapshot();
  if (!snap) return;
  const token = ++activeAudioToken;
  playFullWordAndPhonicGroups(snap.card, token);
});

nextCardBtn.addEventListener('click', () => {
  sound.playPop(600);
  const snap = game.nextRound();
  saveProgressToCloud({ showFeedback: false });
  presentNewState(snap);
});

openStoryBtn.addEventListener('click', () => {
  sound.playPop(580);
  const currentSnap = game.getSnapshot();
  const targetLvl = currentSnap.level === 'all' ? currentSnap.card.level : currentSnap.level;
  const storySnap = game.startLevelStory(targetLvl);
  saveProgressToCloud({ showFeedback: false });
  presentNewState(storySnap);
});

readStoryBtn.addEventListener('click', () => {
  sound.playPop(520);
  const text = game.getFullStoryPlainText(true);
  if (text) {
    sound.speak(text, { rate: 0.86 });
  }
});

backToWordsBtn.addEventListener('click', () => {
  sound.playPop(480);
  const snap = game.nextRound();
  presentNewState(snap);
});

replayStoryAudioBtn.addEventListener('click', () => {
  sound.playPop(540);
  const text = game.getFullStoryPlainText(false);
  if (text) {
    sound.speak(text, { rate: 0.88 });
  }
});

nextLevelBtn.addEventListener('click', () => {
  const target = Number(nextLevelBtn.dataset.nextLevel) || 1;
  sound.playSuccessChime();
  const snap = game.setLevel(target);
  saveProgressToCloud({ showFeedback: false });
  presentNewState(snap);
});

window.addEventListener('keydown', (e) => {
  if (!welcomeOverlay.classList.contains('hidden')) return;
  if (activeMainTab !== 'play') return;
  if (
    document.activeElement &&
    ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)
  ) {
    return;
  }
  if (!binderModal.classList.contains('hidden')) {
    if (e.key === 'Escape') binderModal.classList.add('hidden');
    return;
  }

  const snap = game.getSnapshot();
  if (!snap || snap.mode !== 'word' || !snap.wordView) return;

  if (snap.wordView.completed) {
    if (e.key === 'Enter') {
      e.preventDefault();
      nextCardBtn.click();
    }
    return;
  }

  if (/^[a-zA-Z]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    handleAddLetter(e.key.toLowerCase(), null);
  } else if (e.key === 'Backspace' || e.key === 'Delete') {
    e.preventDefault();
    sound.playPop(420);
    clearRetryEncourageHighlights();
    renderWordStage(game.backspace());
    scheduleAutoSave();
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    renderWordStage(game.setCursor(Math.max(0, snap.wordView.cursorIndex - 1)));
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    renderWordStage(
      game.setCursor(Math.min(snap.wordView.letterSlots.length - 1, snap.wordView.cursorIndex + 1))
    );
  } else if (e.key === 'Enter') {
    e.preventDefault();
    onCheckMadeWord();
  }
});

muteBtn.addEventListener('click', () => {
  const isMuted = sound.toggleMute();
  muteBtn.textContent = isMuted ? '🔇' : '🔊';
  updateHomeStormButtonLabel();
  if (isMuted) {
    sound.stopHomeOminousAmbience();
  }
});

binderBtn.addEventListener('click', () => {
  sound.playPop(520);
  renderBinder();
  binderModal.classList.remove('hidden');
});

binderFilterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    binderFilterBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    activeBinderFilter = btn.dataset.binderFilter;
    sound.playPop(540);
    renderBinder();
  });
});

closeBinderBtn.addEventListener('click', () => {
  binderModal.classList.add('hidden');
});

binderModal.addEventListener('click', (e) => {
  if (e.target === binderModal) {
    binderModal.classList.add('hidden');
  }
});

// Initialize Startup State & Run Clean Haunted Home Page Scene (No Background Session)!
syncVoiceButtonsUI();
updateMonsterPreview();
clearBackgroundSessionAndShowHome('');
hydrateFromCloudOnStartup();
