// Monster High GhoulPhonics! 10-Level Spelling, Phonic-Group & Story App
// - 4 Monster High-themed User Profiles (Chilli, Bamboo, Lotus, Manfo/Mango)
// - 10 Progressive Complexity Levels (80 Collectible Cards, 8 per level)
// - Words in each level mix similar spellings & confusable sounds
// - End-of-Level Monster High Stories where players drag the right words into the blanks!

import { MONSTER_SVGS } from './art.js';
export { MONSTER_SVGS };

// 4 Selectable Monster High-Themed User Profiles
export const GHOUL_USERS = [
  {
    id: 'chilli',
    baseName: 'Chilli',
    monsterName: 'Chilli Fang',
    title: 'Fiery Vampire Ghoul',
    icon: '🌶️🦇',
    svgKey: 'draculaura',
    accent: '#f43f5e',
    greeting: 'Fangs out, Chilli Fang! Ready for spooky spelling?'
  },
  {
    id: 'bamboo',
    baseName: 'Bamboo',
    monsterName: 'Bam-Boo!',
    title: 'Haunted Grove Phantom',
    icon: '🎍👻',
    svgKey: 'spectra',
    accent: '#4ade80',
    greeting: 'Boo-tiful energy, Bam-Boo! Let us sound it out!'
  },
  {
    id: 'lotus',
    baseName: 'Lotus',
    monsterName: 'Lotus de Nile',
    title: 'Mystic Lagoon Royal',
    icon: '🪷🐍',
    svgKey: 'cleo',
    accent: '#e879f9',
    greeting: 'Royal focus, Lotus de Nile! Listen closely to each sound!'
  },
  {
    id: 'manfo',
    baseName: 'Manfo',
    aliases: ['Manfo', 'Mango'],
    monsterName: 'Manghoul',
    title: 'Voltage Fruit Monster',
    icon: '🥭⚡',
    svgKey: 'frankie',
    accent: '#facc15',
    greeting: 'Voltageous, Manghoul! Spark up those letters!'
  }
];

const MONSTER_ARCHETYPES = [
  {
    makeName: (clean) => {
      const lower = clean.toLowerCase();
      if (lower.endsWith('o')) return `${clean.slice(0, -1)}ghoul`;
      if (lower.endsWith('a')) return `${clean.slice(0, -1)}laura`;
      if (lower.includes('boo')) return `${clean}!`;
      return `${clean} Fang`;
    },
    title: 'Midnight Vampire Ghoul',
    icon: '🦇💜',
    svgKey: 'draculaura',
    accent: '#d946ef'
  },
  {
    makeName: (clean) => `${clean}-stein`,
    title: 'Voltage Lab Monster',
    icon: '⚡🔩',
    svgKey: 'frankie',
    accent: '#8b5cf6'
  },
  {
    makeName: (clean) => `${clean}-Boo!`,
    title: 'Spectral Haunt Phantom',
    icon: '👻🔮',
    svgKey: 'spectra',
    accent: '#e879f9'
  },
  {
    makeName: (clean) => `${clean} Wolf`,
    title: 'Full Moon Howler',
    icon: '🌙🐺',
    svgKey: 'clawdeen',
    accent: '#c084fc'
  },
  {
    makeName: (clean) => `${clean} de Nile`,
    title: 'Royal Dynasty Mummy',
    icon: '🐍👑',
    svgKey: 'cleo',
    accent: '#facc15'
  },
  {
    makeName: (clean) => `${clean} Bominable`,
    title: 'Glacier Frost Yeti',
    icon: '❄️💎',
    svgKey: 'abbey',
    accent: '#38bdf8'
  },
  {
    makeName: (clean) => `${clean} Blue`,
    title: 'Scarrier Reef Swimmer',
    icon: '🌊🐚',
    svgKey: 'lagoona',
    accent: '#2dd4bf'
  },
  {
    makeName: (clean) => `Count ${clean}`,
    title: 'Gothic Belfry Legend',
    icon: '💀🎀',
    svgKey: 'countfab',
    accent: '#f43f5e'
  }
];

/**
 * Generates a Monster High-themed user profile from any entered player name!
 */
export function generateMonsterHighProfile(rawName, variantOffset = 0) {
  const trimmed = String(rawName || '').replace(/[^a-zA-Z0-9 '\-]/g, '').trim();
  const baseName = trimmed
    ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
    : 'Spooky';

  let hash = 0;
  for (let i = 0; i < baseName.length; i++) {
    hash = (hash * 31 + baseName.charCodeAt(i)) >>> 0;
  }

  const idx = (hash + Math.max(0, Number(variantOffset) || 0)) % MONSTER_ARCHETYPES.length;
  const archetype = MONSTER_ARCHETYPES[idx];
  const monsterName = archetype.makeName(baseName);
  const slug = baseName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ghoul';

  return {
    id: `custom-${slug}-${hash.toString(36).slice(0, 4)}`,
    baseName,
    monsterName,
    title: archetype.title,
    icon: archetype.icon,
    svgKey: archetype.svgKey,
    accent: archetype.accent,
    isCustom: true,
    greeting: `Freaky-fab to meet you, ${monsterName}! Let us spell some spooky words!`
  };
}

export const LEVEL_CONFIG = {
  1: {
    level: 1,
    name: 'Little Fangs',
    badge: 'LVL 1',
    icon: '🦇',
    shortDesc: 'Nasal rhymes (-ang, -ank, -ink, -ing)',
    letterPoolSize: 12,
    speechRate: 0.8,
    heroId: 'l1-fang'
  },
  2: {
    level: 2,
    name: 'Digraph Sparks',
    badge: 'LVL 2',
    icon: '⚡',
    shortDesc: 'Digraphs & doubles (sh, ch, -ck, -ll)',
    letterPoolSize: 13,
    speechRate: 0.81,
    heroId: 'l2-shock'
  },
  3: {
    level: 3,
    name: 'Velvet Shadows',
    badge: 'LVL 3',
    icon: '🌙',
    shortDesc: 'Long A mix (Magic-E vs ai)',
    letterPoolSize: 14,
    speechRate: 0.82,
    heroId: 'l3-cape'
  },
  4: {
    level: 4,
    name: 'Moon Howlers',
    badge: 'LVL 4',
    icon: '🐺',
    shortDesc: 'Night vowels (ow, ou, oo)',
    letterPoolSize: 15,
    speechRate: 0.82,
    heroId: 'l4-howl'
  },
  5: {
    level: 5,
    name: 'Scarrier Reef',
    badge: 'LVL 5',
    icon: '🌊',
    shortDesc: 'R-controlled mix (ar, or, ur, ir)',
    letterPoolSize: 16,
    speechRate: 0.83,
    heroId: 'l5-spark'
  },
  6: {
    level: 6,
    name: 'Haunted Knights',
    badge: 'LVL 6',
    icon: '👻',
    shortDesc: 'Silent letters & -igh- (kn, gh, wr)',
    letterPoolSize: 18,
    speechRate: 0.84,
    heroId: 'l6-fright'
  },
  7: {
    level: 7,
    name: 'Monster Crew',
    badge: 'LVL 7',
    icon: '💀',
    shortDesc: '2-syllable doubles & -er/-ey endings',
    letterPoolSize: 20,
    speechRate: 0.85,
    heroId: 'l7-coffin'
  },
  8: {
    level: 8,
    name: 'Mad Science',
    badge: 'LVL 8',
    icon: '🧪',
    shortDesc: 'Tricky ph, -tion, -sion & -tch',
    letterPoolSize: 22,
    speechRate: 0.85,
    heroId: 'l8-potion'
  },
  9: {
    level: 9,
    name: 'Catacombs Lore',
    badge: 'LVL 9',
    icon: '🔮',
    shortDesc: '3-syllable lore (-ire, -cal, compounds)',
    letterPoolSize: 26,
    speechRate: 0.86,
    heroId: 'l9-vampire'
  },
  10: {
    level: 10,
    name: 'Headmistress',
    badge: 'LVL 10',
    icon: '👑',
    shortDesc: '3–4 syllable Monster High epics',
    letterPoolSize: 26,
    speechRate: 0.86,
    heroId: 'l10-draculaura'
  }
};

// Gothic Monster High Purple & Blacks Card Themes
export const TYPE_THEMES = {
  vampire: {
    label: 'Vampire Velvet',
    icon: '🦇',
    cardBg: 'linear-gradient(145deg, #2e1065 0%, #4c1d95 48%, #12051e 100%)',
    border: '#a855f7',
    accent: '#d946ef',
    artBg: 'radial-gradient(circle at 50% 38%, #4c1d95 0%, #2e1065 62%, #090412 100%)'
  },
  voltage: {
    label: 'Electric Stitch',
    icon: '⚡',
    cardBg: 'linear-gradient(145deg, #1e1b4b 0%, #5b21b6 50%, #090514 100%)',
    border: '#8b5cf6',
    accent: '#c084fc',
    artBg: 'radial-gradient(circle at 50% 38%, #3b0764 0%, #1e1b4b 62%, #070312 100%)'
  },
  werewolf: {
    label: 'Full Moon',
    icon: '🌙',
    cardBg: 'linear-gradient(145deg, #3b0764 0%, #6b21a8 50%, #11061f 100%)',
    border: '#c084fc',
    accent: '#e879f9',
    artBg: 'radial-gradient(circle at 50% 38%, #581c87 0%, #270e45 62%, #090412 100%)'
  },
  royal: {
    label: 'Royal Nile',
    icon: '🐍',
    cardBg: 'linear-gradient(145deg, #271142 0%, #581c87 52%, #0b0514 100%)',
    border: '#d8b4fe',
    accent: '#c084fc',
    artBg: 'radial-gradient(circle at 50% 38%, #4c1d95 0%, #1f0d38 64%, #090412 100%)'
  },
  lagoon: {
    label: 'Abyssal Reef',
    icon: '🌊',
    cardBg: 'linear-gradient(145deg, #17153b 0%, #4c1d95 50%, #080514 100%)',
    border: '#9333ea',
    accent: '#a855f7',
    artBg: 'radial-gradient(circle at 50% 38%, #312e81 0%, #1e103d 64%, #080412 100%)'
  },
  frost: {
    label: 'Shadow Frost',
    icon: '❄️',
    cardBg: 'linear-gradient(145deg, #311b54 0%, #7e22ce 50%, #110821 100%)',
    border: '#ddd6fe',
    accent: '#c4b5fd',
    artBg: 'radial-gradient(circle at 50% 38%, #5b21b6 0%, #261247 64%, #0a0514 100%)'
  },
  phantom: {
    label: 'Spectral Haunt',
    icon: '👻',
    cardBg: 'linear-gradient(145deg, #4a044e 0%, #6b21a8 50%, #0c0416 100%)',
    border: '#d946ef',
    accent: '#e879f9',
    artBg: 'radial-gradient(circle at 50% 38%, #581c87 0%, #29093b 64%, #080310 100%)'
  },
  skullette: {
    label: 'Skullette Crest',
    icon: '💀',
    cardBg: 'linear-gradient(145deg, #1f0933 0%, #7e22ce 52%, #07030e 100%)',
    border: '#e879f9',
    accent: '#d946ef',
    artBg: 'radial-gradient(circle at 50% 38%, #6b21a8 0%, #270b42 64%, #07030e 100%)'
  }
};

// Pure Klatt-synthesized phoneme/grapheme group
const P = (text, phoneme) => ({ text, tts: text, phoneme });
// Spoken syllable / vowel-team / rime phonic group
const S = (text, tts) => ({ text, tts });

function card(
  id,
  level,
  soundGroup,
  category,
  characterTitle,
  cardCode,
  svgKey,
  type,
  charmPower,
  storyTitle,
  storyPoints,
  cardSentence,
  word,
  wordTts,
  parts,
  confusableLetters = []
) {
  return {
    id,
    level,
    soundGroup,
    category,
    characterTitle,
    cardCode,
    svgKey,
    type,
    charmPower,
    storyTitle,
    storyPoints,
    cardSentence,
    word,
    wordTts,
    parts,
    confusableLetters
  };
}

export const PHONICS_CARDS = [
  // =========================================================================
  // LEVEL 1: LITTLE FANGS (-ang / -ank & -ink / -ing Mixed Sound Families)
  // =========================================================================
  card(
    'l1-fang', 1, '-ang / -ank', 'ghouls-pets', 'Draculaura', '#MH-01', 'draculaura', 'vampire', 80,
    'Sweet Smile Fang', 40, 'Draculaura flashes a cute vampire FANG!', 'fang', 'fang',
    [P('f', 'f'), P('a', 'short_a'), P('ng', 'ng')],
    ['k', 'i', 's', 'b', 'w', 'p', 'e', 'o']
  ),
  card(
    'l1-bang', 1, '-ang / -ank', 'spooky-lore', 'Lab Cauldron', '#MH-02', 'potion', 'voltage', 80,
    'Cauldron Bang', 40, 'The bubbling purple cauldron goes BANG!', 'bang', 'bang',
    [P('b', 'b'), P('a', 'short_a'), P('ng', 'ng')],
    ['k', 'i', 'f', 'd', 'p', 's', 'e', 'w']
  ),
  card(
    'l1-sang', 1, '-ang / -ank', 'stories-places', 'Operetta', '#MH-03', 'operetta', 'phantom', 80,
    'Phantom Encore', 45, 'Operetta SANG a spooky rockabilly tune!', 'sang', 'sang',
    [P('s', 's'), P('a', 'short_a'), P('ng', 'ng')],
    ['k', 'i', 'z', 'c', 'f', 'b', 'w', 'p']
  ),
  card(
    'l1-bank', 1, '-ang / -ank', 'stories-places', 'Monster Lockers', '#MH-04', 'coffin', 'skullette', 75,
    'Locker Bank', 35, 'Ghouls gather beside the coffin locker BANK!', 'bank', 'bank',
    [P('b', 'b'), P('a', 'short_a'), P('nk', 'nk')],
    ['g', 'i', 'd', 'p', 'f', 's', 'w', 'c']
  ),
  card(
    'l1-pink', 1, '-ink / -ing', 'spooky-lore', 'Skullette Bow', '#MH-05', 'skullette', 'skullette', 80,
    'Bright Pink Bow', 40, 'The Monster High Skullette wears a PINK bow!', 'pink', 'pink',
    [P('p', 'p'), P('i', 'short_i'), P('nk', 'nk')],
    ['g', 'a', 'b', 'w', 's', 'f', 'e', 'c']
  ),
  card(
    'l1-wink', 1, '-ink / -ing', 'ghouls-pets', 'Count Fabulous', '#MH-06', 'countfab', 'vampire', 75,
    'Playful Wink', 35, 'Count Fabulous gives a cheeky bat WINK!', 'wink', 'wink',
    [P('w', 'w'), P('i', 'short_i'), P('nk', 'nk')],
    ['g', 'a', 'v', 'p', 's', 'b', 'e', 'f']
  ),
  card(
    'l1-sink', 1, '-ink / -ing', 'stories-places', 'Potion Basin', '#MH-07', 'potion', 'lagoon', 75,
    'Lab Sink', 35, 'Green slime bubbles inside the science SINK!', 'sink', 'sink',
    [P('s', 's'), P('i', 'short_i'), P('nk', 'nk')],
    ['g', 'a', 'z', 'c', 'w', 'p', 'e', 'b']
  ),
  card(
    'l1-wing', 1, '-ink / -ing', 'ghouls-pets', 'Rochelle Goyle', '#MH-08', 'rochelle', 'phantom', 85,
    'Stone Wing', 45, 'Rochelle spreads her sculpted gargoyle WING!', 'wing', 'wing',
    [P('w', 'w'), P('i', 'short_i'), P('ng', 'ng')],
    ['k', 'a', 'v', 'p', 's', 'b', 'e', 'f']
  ),

  // =========================================================================
  // LEVEL 2: DIGRAPH SPARKS (sh / ch / Blends + -ock / -ill / -ell)
  // =========================================================================
  card(
    'l2-shock', 2, '-ock', 'spooky-lore', 'Frankie Stein', '#MH-09', 'frankie', 'voltage', 85,
    'Static Shock', 50, 'Frankie and her silver bolts zap a static SHOCK!', 'shock', 'shock',
    [P('sh', 'sh'), P('o', 'short_o'), P('ck', 'k')],
    ['c', 'l', 'f', 'i', 'e', 'a', 't', 'p']
  ),
  card(
    'l2-clock', 2, '-ock', 'stories-places', 'Belfry Tower', '#MH-10', 'castle', 'werewolf', 85,
    'Midnight Clock', 45, 'The Monster High tower CLOCK chimes twelve!', 'clock', 'clock',
    [P('cl', 'cl'), P('o', 'short_o'), P('ck', 'k')],
    ['s', 'h', 'f', 'i', 'e', 'a', 'r', 't']
  ),
  card(
    'l2-flock', 2, '-ock', 'ghouls-pets', 'Belfry Bats', '#MH-11', 'countfab', 'vampire', 80,
    'Bat Flock', 45, 'A swooping FLOCK of bats circles the moon!', 'flock', 'flock',
    [P('fl', 'fl'), P('o', 'short_o'), P('ck', 'k')],
    ['s', 'h', 'b', 'i', 'e', 'a', 'r', 'p']
  ),
  card(
    'l2-chill', 2, '-ill / -ell', 'spooky-lore', 'Abbey Bominable', '#MH-12', 'abbey', 'frost', 90,
    'Mountain Chill', 50, 'Abbey Bominable brings a frosty winter CHILL!', 'chill', 'chill',
    [P('ch', 'ch'), P('i', 'short_i'), P('ll', 'l')],
    ['s', 't', 'e', 'o', 'k', 'p', 'a', 'f']
  ),
  card(
    'l2-still', 2, '-ill / -ell', 'stories-places', 'Shadow Hall', '#MH-13', 'twyla', 'phantom', 80,
    'Quiet Night', 45, 'The catacomb shadows stay quiet and STILL!', 'still', 'still',
    [P('st', 'st'), P('i', 'short_i'), P('ll', 'l')],
    ['c', 'h', 'e', 'o', 'p', 'k', 'm', 'f']
  ),
  card(
    'l2-shell', 2, '-ill / -ell', 'ghouls-pets', 'Lagoona Blue', '#MH-14', 'lagoona', 'lagoon', 85,
    'Ocean Shell', 45, 'Lagoona treasures a glowing purple sea SHELL!', 'shell', 'shell',
    [P('sh', 'sh'), P('e', 'short_e'), P('ll', 'l')],
    ['c', 'p', 'i', 'o', 't', 'm', 'k', 'a']
  ),
  card(
    'l2-spell', 2, '-ill / -ell', 'stories-places', 'Witchcraft Diary', '#MH-15', 'spellbook', 'skullette', 90,
    'Secret Spell', 50, 'Draculaura casts a sparkly purple SPELL!', 'spell', 'spell',
    [P('sp', 'sp'), P('e', 'short_e'), P('ll', 'l')],
    ['h', 'c', 'i', 'o', 't', 'm', 'b', 'a']
  ),
  card(
    'l2-smell', 2, '-ill / -ell', 'ghouls-pets', 'Venus McFlytrap', '#MH-16', 'venus', 'lagoon', 85,
    'Sweet Bloom', 45, 'Jungle vines fill the hall with a sweet SMELL!', 'smell', 'smell',
    [P('sm', 'sm'), P('e', 'short_e'), P('ll', 'l')],
    ['p', 'h', 'i', 'n', 't', 'c', 'o', 'k']
  ),

  // =========================================================================
  // LEVEL 3: VELVET SHADOWS (Long A Contrasts: Magic-E vs ai)
  // =========================================================================
  card(
    'l3-cape', 3, 'a_e Magic-E', 'spooky-lore', 'Vampire Cloak', '#MH-17', 'cape', 'vampire', 90,
    'Velvet Cape', 50, 'Count Fabulous swoops beside a purple CAPE!', 'cape', 'cape',
    [P('c', 'k'), S('ape', 'ape')],
    ['k', 'i', 's', 'h', 'd', 't', 'l', 'n', 'r']
  ),
  card(
    'l3-shade', 3, 'a_e Magic-E', 'ghouls-pets', 'Twyla Boogeyman', '#MH-18', 'twyla', 'phantom', 90,
    'Velvet Shade', 50, 'Kind Twyla tiptoes through the purple SHADE!', 'shade', 'shade',
    [P('sh', 'sh'), S('ade', 'aid')],
    ['c', 'i', 'g', 't', 'p', 'm', 'n', 'l']
  ),
  card(
    'l3-stage', 3, 'a_e Magic-E', 'stories-places', 'Boo York Musical', '#MH-19', 'catty', 'skullette', 95,
    'Concert Stage', 55, 'Catty Noir sparkles on the Boo York STAGE!', 'stage', 'stage',
    [P('st', 'st'), S('age', 'age')],
    ['j', 'i', 'd', 'h', 'p', 'c', 'n', 'l']
  ),
  card(
    'l3-flame', 3, 'a_e Magic-E', 'spooky-lore', 'Jinafire Long', '#MH-20', 'jinafire', 'royal', 95,
    'Dragon Flame', 55, 'Jinafire breathes a shimmering golden FLAME!', 'flame', 'flame',
    [P('fl', 'fl'), S('ame', 'aim')],
    ['i', 'n', 'c', 'r', 's', 't', 'd', 'p']
  ),
  card(
    'l3-chain', 3, 'ai Vowel Team', 'spooky-lore', 'Spectra Vondergeist', '#MH-21', 'spectra', 'phantom', 95,
    'Ghostly Chain', 55, 'Spectra floats effortlessly in a silver CHAIN!', 'chain', 'chain',
    [P('ch', 'ch'), S('ai', 'ay'), P('n', 'n')],
    ['e', 's', 't', 'm', 'l', 'r', 'p', 'd']
  ),
  card(
    'l3-brain', 3, 'ai Vowel Team', 'ghouls-pets', 'Ghoulia Yelps', '#MH-22', 'ghoulia', 'lagoon', 95,
    'Genius Brain', 55, 'Honor-roll zombie Ghoulia has the sharpest BRAIN!', 'brain', 'brain',
    [P('br', 'br'), S('ai', 'ay'), P('n', 'n')],
    ['e', 'd', 'p', 'm', 'l', 't', 's', 'c']
  ),
  card(
    'l3-trail', 3, 'ai Vowel Team', 'stories-places', 'Secret Map', '#MH-23', 'cobweb', 'werewolf', 90,
    'Moonlit Trail', 50, 'Clawdeen follows the glowing forest TRAIL!', 'trail', 'trail',
    [P('tr', 'tr'), S('ai', 'ay'), P('l', 'l')],
    ['e', 'd', 'n', 'm', 'p', 's', 'c', 'h']
  ),
  card(
    'l3-paint', 3, 'ai Vowel Team', 'spooky-lore', 'Skelita Art', '#MH-24', 'skelita', 'skullette', 90,
    'Festival Paint', 50, 'Skelita swirls bright marigold festival PAINT!', 'paint', 'paint',
    [P('p', 'p'), S('ai', 'ay'), P('nt', 'nt')],
    ['e', 'b', 'd', 'm', 'l', 'r', 's', 'c']
  ),

  // =========================================================================
  // LEVEL 4: MOON HOWLERS (ow vs ou vs oo Vowel Teams)
  // =========================================================================
  card(
    'l4-howl', 4, 'ow / ou', 'ghouls-pets', 'Clawdeen Wolf', '#MH-25', 'clawdeen', 'werewolf', 100,
    'Full Moon Howl', 60, 'Clawdeen Wolf lets out a fierce moon HOWL!', 'howl', 'howl',
    [P('h', 'h'), P('ow', 'au'), P('l', 'l')],
    ['u', 'a', 'r', 'p', 'c', 'n', 't', 'm', 'd']
  ),
  card(
    'l4-prowl', 4, 'ow / ou', 'ghouls-pets', 'Toralei Stripe', '#MH-26', 'toralei', 'werewolf', 100,
    'Werecat Prowl', 60, 'Clever werecats PROWL softly down the hall!', 'prowl', 'prowl',
    [P('pr', 'pr'), P('ow', 'au'), P('l', 'l')],
    ['u', 'a', 'b', 'h', 'c', 'n', 't', 'm']
  ),
  card(
    'l4-crown', 4, 'ow / ou', 'spooky-lore', 'Cleo de Nile', '#MH-27', 'cleo', 'royal', 100,
    'Golden Crown', 60, 'Princess Cleo polishes her royal Nile CROWN!', 'crown', 'crown',
    [P('cr', 'cr'), P('ow', 'au'), P('n', 'n')],
    ['u', 'k', 'a', 'l', 'm', 't', 'd', 'p']
  ),
  card(
    'l4-hound', 4, 'ow / ou', 'ghouls-pets', 'Shadow Pup', '#MH-28', 'watzit', 'voltage', 95,
    'Loyal Hound', 55, 'Watzit barks bravely like a trusty monster HOUND!', 'hound', 'hound',
    [P('h', 'h'), P('ou', 'au'), P('nd', 'nd')],
    ['w', 'a', 't', 'c', 'l', 'm', 'r', 'b']
  ),
  card(
    'l4-count', 4, 'ow / ou', 'ghouls-pets', 'Count Fabulous', '#MH-29', 'countfab', 'vampire', 100,
    'Dapper Count', 60, 'Draculaura dresses COUNT Fabulous in velvet!', 'count', 'count',
    [P('c', 'k'), P('ou', 'au'), P('nt', 'nt')],
    ['w', 'k', 'a', 'd', 'h', 'l', 'm', 'r']
  ),
  card(
    'l4-hoot', 4, 'oo Long Moon', 'ghouls-pets', 'Sir Hoots A Lot', '#MH-30', 'sirhoots', 'phantom', 95,
    'Wise Night Hoot', 55, 'Ghoulia and her owl share a wise night HOOT!', 'hoot', 'hoot',
    [P('h', 'h'), P('oo', 'long_oo'), P('t', 't')],
    ['u', 'w', 'e', 'm', 'l', 'd', 'b', 'r', 'g']
  ),
  card(
    'l4-gloom', 4, 'oo Long Moon', 'stories-places', 'Haunted Attic', '#MH-31', 'castle', 'phantom', 100,
    'Purple Gloom', 60, 'Lanterns glow brightly through the purple GLOOM!', 'gloom', 'gloom',
    [P('gl', 'gl'), P('oo', 'long_oo'), P('m', 'm')],
    ['u', 'w', 'b', 'r', 'n', 't', 'c', 'h']
  ),
  card(
    'l4-broom', 4, 'oo Long Moon', 'spooky-lore', 'Salem Flight', '#MH-32', 'hat', 'skullette', 95,
    'Witch Broom', 55, 'A purple witch zooms high on a magic BROOM!', 'broom', 'broom',
    [P('br', 'br'), P('oo', 'long_oo'), P('m', 'm')],
    ['u', 'w', 'g', 'l', 'n', 't', 'd', 'p']
  ),

  // =========================================================================
  // LEVEL 5: SCARRIER REEF (R-Controlled Mix: ar, or, ur, ir)
  // =========================================================================
  card(
    'l5-spark', 5, 'ar / or / ur / ir', 'spooky-lore', 'Frankie Stein', '#MH-33', 'frankie', 'voltage', 105,
    'Voltage Spark', 65, 'Frankie Stein sends a bright electric SPARK!', 'spark', 'spark',
    [P('sp', 'sp'), S('ar', 'are'), P('k', 'k')],
    ['c', 'o', 'u', 'i', 'e', 'h', 't', 'm']
  ),
  card(
    'l5-shark', 5, 'ar / or / ur / ir', 'ghouls-pets', 'Reef Swimmer', '#MH-34', 'neptuna', 'lagoon', 105,
    'Reef Shark', 65, 'A friendly reef SHARK waves a fin at Lagoona!', 'shark', 'shark',
    [P('sh', 'sh'), S('ar', 'are'), P('k', 'k')],
    ['c', 'p', 'o', 'u', 'i', 'e', 't', 'm']
  ),
  card(
    'l5-charm', 5, 'ar / or / ur / ir', 'spooky-lore', 'Cleo de Nile', '#MH-35', 'amulet', 'royal', 105,
    'Royal Gold Charm', 65, 'Cleo de Nile wears a royal golden CHARM!', 'charm', 'charm',
    [P('ch', 'ch'), S('ar', 'are'), P('m', 'm')],
    ['s', 'o', 'u', 'i', 'n', 'k', 't', 'f']
  ),
  card(
    'l5-scarf', 5, 'ar / or / ur / ir', 'spooky-lore', 'Yeti Fashion', '#MH-36', 'abbey', 'frost', 100,
    'Frosty Scarf', 60, 'Abbey wraps up warm in a sparkly fur SCARF!', 'scarf', 'scarf',
    [P('sc', 'sk'), S('ar', 'are'), P('f', 'f')],
    ['k', 'h', 'o', 'u', 'i', 'v', 't', 'm']
  ),
  card(
    'l5-storm', 5, 'ar / or / ur / ir', 'stories-places', 'Lightning Lab', '#MH-37', 'castle', 'voltage', 105,
    'Thunder Storm', 65, 'Purple lightning flashes in the midnight STORM!', 'storm', 'storm',
    [P('st', 'st'), S('or', 'or'), P('m', 'm')],
    ['a', 'u', 'i', 'e', 'n', 'k', 'c', 'h']
  ),
  card(
    'l5-thorn', 5, 'ar / or / ur / ir', 'ghouls-pets', 'Venus Vine', '#MH-38', 'venus', 'lagoon', 100,
    'Rose Thorn', 60, 'Venus guards a black rose with a sharp THORN!', 'thorn', 'thorn',
    [P('th', 'th'), S('or', 'or'), P('n', 'n')],
    ['a', 'u', 'i', 'f', 's', 'm', 'k', 'c']
  ),
  card(
    'l5-surf', 5, 'ar / or / ur / ir', 'stories-places', 'Scarrier Beach', '#MH-39', 'lagoona', 'lagoon', 105,
    'Ocean Surf', 65, 'Lagoona rides the Great Scarrier Reef SURF!', 'surf', 'surf',
    [P('s', 's'), S('ur', 'err'), P('f', 'f')],
    ['i', 'e', 'a', 'o', 'c', 'h', 'v', 'l', 'w']
  ),
  card(
    'l5-swirl', 5, 'ar / or / ur / ir', 'spooky-lore', 'Magic Portal', '#MH-40', 'potion', 'phantom', 105,
    'Mystic Swirl', 65, 'Silver sparkles SWIRL inside the magic mirror!', 'swirl', 'swirl',
    [P('sw', 'sw'), S('ir', 'err'), P('l', 'l')],
    ['u', 'e', 'a', 'o', 'f', 'h', 't', 'm']
  ),

  // =========================================================================
  // LEVEL 6: HAUNTED KNIGHTS (-igh- Trigraph & Silent Letters kn, gh, wr)
  // =========================================================================
  card(
    'l6-fright', 6, '-igh- & Silent Letters', 'stories-places', 'Hauntlywood', '#MH-41', 'camera', 'vampire', 110,
    'Camera Fright', 70, 'Lights, camera, FRIGHT! Strike a monster pose!', 'fright', 'fright',
    [P('fr', 'fr'), S('igh', 'eye'), P('t', 't')],
    ['e', 'y', 'l', 'b', 'k', 'n', 's', 'o', 'c']
  ),
  card(
    'l6-flight', 6, '-igh- & Silent Letters', 'ghouls-pets', 'Rochelle Wings', '#MH-42', 'rochelle', 'phantom', 110,
    'Moonlit Flight', 70, 'Count Fabulous and Rochelle soar in midnight FLIGHT!', 'flight', 'flight',
    [P('fl', 'fl'), S('igh', 'eye'), P('t', 't')],
    ['e', 'y', 'r', 'b', 'k', 'n', 's', 'o', 'c']
  ),
  card(
    'l6-bright', 6, '-igh- & Silent Letters', 'spooky-lore', 'Neck Bolts', '#MH-43', 'frankie', 'voltage', 110,
    'Bright Spark', 70, 'Frankie lights the dark hall with a BRIGHT glow!', 'bright', 'bright',
    [P('br', 'br'), S('igh', 'eye'), P('t', 't')],
    ['e', 'y', 'f', 'l', 'k', 'n', 's', 'o', 'd']
  ),
  card(
    'l6-knight', 6, '-igh- & Silent Letters', 'stories-places', 'Haunted Armor', '#MH-44', 'castle', 'royal', 115,
    'Armor Knight', 75, 'A Suit of Armor KNIGHT guards the secret hall!', 'knight', 'knight',
    [P('kn', 'n'), S('igh', 'eye'), P('t', 't')],
    ['e', 'y', 'f', 'r', 'l', 'c', 's', 'o', 'w']
  ),
  card(
    'l6-knock', 6, '-igh- & Silent Letters', 'stories-places', 'Crypt Door', '#MH-45', 'coffin', 'werewolf', 110,
    'Spooky Knock', 70, 'Three taps KNOCK softly on the catacomb door!', 'knock', 'knock',
    [P('kn', 'n'), P('o', 'short_o'), P('ck', 'k')],
    ['g', 'h', 'i', 't', 'r', 'w', 's', 'e', 'a']
  ),
  card(
    'l6-ghost', 6, '-igh- & Silent Letters', 'ghouls-pets', 'Spectra Vondergeist', '#MH-46', 'spectra', 'phantom', 115,
    'Floating Ghost', 75, 'Friendly GHOST Spectra glides right through walls!', 'ghost', 'ghost',
    [P('gh', 'g'), S('o', 'oh'), P('st', 'st')],
    ['u', 'l', 'k', 'n', 'i', 'w', 'r', 'a', 'e']
  ),
  card(
    'l6-ghoul', 6, '-igh- & Silent Letters', 'ghouls-pets', 'Monster High', '#MH-47', 'skullette', 'skullette', 115,
    'Best Ghoulfriend', 75, 'Every GHOUL brings a unique talent to school!', 'ghoul', 'ghoul',
    [P('gh', 'g'), P('ou', 'long_oo'), P('l', 'l')],
    ['s', 't', 'k', 'n', 'w', 'i', 'e', 'a', 'r']
  ),
  card(
    'l6-wreath', 6, '-igh- & Silent Letters', 'spooky-lore', 'Gothic Door', '#MH-48', 'cobweb', 'vampire', 115,
    'Velvet Wreath', 75, 'A purple rose WREATH hangs on the ballroom door!', 'wreath', 'wreath',
    [P('wr', 'r'), S('ea', 'ee'), P('th', 'th')],
    ['k', 'n', 'g', 'i', 'o', 'f', 's', 'l', 'c']
  ),

  // =========================================================================
  // LEVEL 7: MONSTER CREW (2-Syllable Doubles & -er / -ey Endings)
  // =========================================================================
  card(
    'l7-coffin', 7, '2-Syllable Doubles', 'stories-places', 'Coffin Bean', '#MH-49', 'coffin', 'vampire', 115,
    'Hallway Locker', 75, 'Friends chat after class at the COFFIN Bean!', 'coffin', 'coffin',
    [S('cof', 'coff'), S('fin', 'fin')],
    ['k', 't', 'e', 'm', 'u', 'y', 's', 'r', 'l', 'a']
  ),
  card(
    'l7-kitten', 7, '2-Syllable Doubles', 'ghouls-pets', 'Crescent', '#MH-50', 'crescent', 'werewolf', 115,
    'Moon Kitten', 75, 'Purple KITTEN Crescent wears a golden moon collar!', 'kitten', 'kitten',
    [S('kit', 'kit'), S('ten', 'ten')],
    ['c', 'o', 'f', 'm', 'u', 'y', 's', 'r', 'a', 'l']
  ),
  card(
    'l7-mummy', 7, '2-Syllable Doubles', 'spooky-lore', 'Cleo de Nile', '#MH-51', 'cleo', 'royal', 115,
    'Golden Mummy', 75, 'Cleo de Nile shimmers in royal MUMMY wraps!', 'mummy', 'mummy',
    [S('mum', 'mum'), S('my', 'mee')],
    ['i', 'e', 'c', 'a', 't', 'b', 's', 'r', 'n', 'o']
  ),
  card(
    'l7-catty', 7, '2-Syllable Doubles', 'ghouls-pets', 'Catty Noir', '#MH-52', 'catty', 'skullette', 115,
    'Pop Idol', 75, 'Werecat pop star CATTY Noir dazzles the crowd!', 'Catty', 'Cat-tee',
    [S('Cat', 'cat'), S('ty', 'tee')],
    ['k', 'i', 'e', 'b', 'm', 'u', 's', 'r', 'o', 'n']
  ),
  card(
    'l7-abbey', 7, '2-Syllable Doubles', 'ghouls-pets', 'Abbey Bominable', '#MH-53', 'abbey', 'frost', 120,
    'Frost Crystal', 80, 'Snowy yeti ghoul ABBEY sparkles like glacier ice!', 'Abbey', 'Ab-bee',
    [S('Ab', 'ab'), S('bey', 'bee')],
    ['i', 'c', 't', 'm', 'u', 's', 'r', 'v', 'l', 'n']
  ),
  card(
    'l7-monster', 7, '-er Endings', 'stories-places', 'School Motto', '#MH-54', 'castle', 'skullette', 120,
    'Be Unique', 80, 'Be yourself, be unique, be a MONSTER!', 'monster', 'monster',
    [S('mon', 'mon'), S('ster', 'sturr')],
    ['a', 'u', 'i', 'l', 'v', 'h', 'c', 'f', 'y', 'b']
  ),
  card(
    'l7-shiver', 7, '-er Endings', 'ghouls-pets', 'Shiver Mammoth', '#MH-55', 'shiver', 'frost', 115,
    'Frosty Hug', 75, 'Baby mammoth SHIVER gives the coolest frosty hugs!', 'shiver', 'shiver',
    [S('shi', 'shih'), S('ver', 'vurr')],
    ['l', 'u', 'a', 'o', 'c', 't', 'm', 'n', 'f', 'y']
  ),
  card(
    'l7-silver', 7, '-er Endings', 'spooky-lore', 'Voltage Bolts', '#MH-56', 'frankie', 'voltage', 115,
    'Silver Sparkle', 75, 'Spectra and Frankie shine in gleaming SILVER!', 'silver', 'silver',
    [S('sil', 'sill'), S('ver', 'vurr')],
    ['h', 'u', 'a', 'o', 'c', 't', 'm', 'n', 'f', 'y']
  ),

  // =========================================================================
  // LEVEL 8: MAD SCIENCE (ph, -tion vs -sion, and -tch)
  // =========================================================================
  card(
    'l8-phantom', 8, 'ph & -tch', 'ghouls-pets', 'Music Vault', '#MH-57', 'operetta', 'phantom', 120,
    'Opera Mask', 80, 'Operetta is the musical daughter of the PHANTOM!', 'phantom', 'phantom',
    [P('ph', 'f'), S('an', 'an'), S('tom', 'tum')],
    ['f', 'u', 'i', 'e', 's', 'c', 'r', 'y', 'w']
  ),
  card(
    'l8-trophy', 8, 'ph & -tch', 'stories-places', 'Varsity Case', '#MH-58', 'casketball', 'royal', 120,
    'Gold Trophy', 80, 'The Casketball team lifts the gleaming gold TROPHY!', 'trophy', 'trophy',
    [S('tro', 'troh'), P('ph', 'f'), S('y', 'ee')],
    ['f', 'i', 'e', 'a', 's', 'n', 'm', 'c', 'w']
  ),
  card(
    'l8-potion', 8, '-tion vs -sion', 'stories-places', 'Mad Science Lab', '#MH-59', 'potion', 'voltage', 120,
    'Fizzing Brew', 80, 'Violet bubbles glow inside the magic POTION!', 'potion', 'potion',
    [S('po', 'poh'), S('tion', 'shun')],
    ['s', 'h', 'u', 'a', 'e', 'm', 'v', 'c', 'r', 'l']
  ),
  card(
    'l8-motion', 8, '-tion vs -sion', 'spooky-lore', 'Robecca Gears', '#MH-60', 'robecca', 'voltage', 120,
    'Clockwork Motion', 80, 'Robecca leaps in rocket-powered slow MOTION!', 'motion', 'motion',
    [S('mo', 'moh'), S('tion', 'shun')],
    ['s', 'h', 'u', 'a', 'e', 'p', 'v', 'c', 'r', 'l']
  ),
  card(
    'l8-mansion', 8, '-tion vs -sion', 'stories-places', 'Vampire Estate', '#MH-61', 'chandelier', 'vampire', 125,
    'Gothic Mansion', 85, 'Bats roost high atop the spooky purple MANSION!', 'mansion', 'mansion',
    [S('man', 'man'), S('sion', 'shun')],
    ['t', 'h', 'u', 'e', 'p', 'v', 'c', 'r', 'l', 'w']
  ),
  card(
    'l8-vision', 8, '-tion vs -sion', 'spooky-lore', 'Oracle Ball', '#MH-62', 'spellbook', 'phantom', 125,
    'Crystal Vision', 85, 'The crystal ball reveals a glowing future VISION!', 'vision', 'vision',
    [S('vi', 'vih'), S('sion', 'zhun')],
    ['t', 'z', 'h', 'u', 'a', 'e', 'm', 'p', 'c', 'r']
  ),
  card(
    'l8-stitch', 8, 'ph & -tch', 'spooky-lore', 'Patchwork Seam', '#MH-63', 'watzit', 'voltage', 120,
    'Neat Stitch', 80, 'Watzit wags his tail with a neat patchwork STITCH!', 'stitch', 'stitch',
    [P('st', 'st'), P('i', 'short_i'), P('tch', 'ch')],
    ['w', 'e', 'a', 'o', 'n', 'm', 'p', 'r', 'l']
  ),
  card(
    'l8-switch', 8, 'ph & -tch', 'stories-places', 'Secret Lever', '#MH-64', 'frankie', 'voltage', 120,
    'Lab Switch', 80, 'Pull the secret bookcase SWITCH to open the vault!', 'switch', 'switch',
    [P('sw', 'sw'), P('i', 'short_i'), P('tch', 'ch')],
    ['e', 'a', 'o', 'n', 'm', 'p', 'r', 'l', 'f']
  ),

  // =========================================================================
  // LEVEL 9: CATACOMBS LORE (3-Syllable Lore, -ire, -cal & Compounds)
  // =========================================================================
  card(
    'l9-vampire', 9, '-ire & 3-Syllables', 'spooky-lore', 'Night Royalty', '#MH-65', 'draculaura', 'vampire', 125,
    'Vegan Vampire', 85, 'Draculaura is a friendly fruit-loving VAMPIRE!', 'vampire', 'vampire',
    [S('vam', 'vam'), S('pire', 'pyre')],
    []
  ),
  card(
    'l9-bonfire', 9, '-ire & 3-Syllables', 'stories-places', 'Beach Pep Rally', '#MH-66', 'jinafire', 'werewolf', 125,
    'Moonlit Bonfire', 85, 'Ghouls roast treats around a purple beach BONFIRE!', 'bonfire', 'bonfire',
    [S('bon', 'bon'), S('fire', 'fire')],
    []
  ),
  card(
    'l9-skeleton', 9, '-ire & 3-Syllables', 'spooky-lore', 'Skelita Calaveras', '#MH-67', 'skelita', 'skullette', 125,
    'Painted Bones', 85, 'Skelita twirls proudly in her colorful SKELETON!', 'skeleton', 'skeleton',
    [S('ske', 'skeh'), S('le', 'leh'), S('ton', 'tun')],
    []
  ),
  card(
    'l9-amulet', 9, '-ire & 3-Syllables', 'spooky-lore', 'Nile Treasure', '#MH-68', 'amulet', 'royal', 125,
    'Royal Gem', 85, 'Cleo guards a glowing purple desert AMULET!', 'amulet', 'amulet',
    [S('am', 'am'), S('u', 'you'), S('let', 'let')],
    []
  ),
  card(
    'l9-magical', 9, '-cal & Compounds', 'stories-places', '13 Wishes', '#MH-69', 'potion', 'skullette', 130,
    'Genie Lantern', 90, 'Howleen discovers a MAGICAL gold lantern in the attic!', 'magical', 'magical',
    [S('ma', 'mah'), S('gi', 'jih'), S('cal', 'kull')],
    []
  ),
  card(
    'l9-musical', 9, '-cal & Compounds', 'stories-places', 'Catacombs Stage', '#MH-70', 'operetta', 'phantom', 130,
    'Phantom Encore', 90, 'Operetta hosts a thrilling MUSICAL show underground!', 'musical', 'musical',
    [S('mu', 'myoo'), S('si', 'zih'), S('cal', 'kull')],
    []
  ),
  card(
    'l9-catacombs', 9, '-cal & Compounds', 'stories-places', 'Freaky Fusion', '#MH-71', 'castle', 'phantom', 130,
    'Hidden Tunnels', 90, 'Secret stone stairs lead down to the CATACOMBS!', 'catacombs', 'catacombs',
    [S('ca', 'kah'), S('ta', 'tah'), S('combs', 'kohmz')],
    []
  ),
  card(
    'l9-casketball', 9, '-cal & Compounds', 'stories-places', 'Varsity Court', '#MH-72', 'casketball', 'werewolf', 130,
    'Slam Dunk', 90, 'Monster High cheers loud at the big CASKETBALL game!', 'casketball', 'casketball',
    [S('cas', 'kass'), S('ket', 'ket'), S('ball', 'ball')],
    []
  ),

  // =========================================================================
  // LEVEL 10: HEADMISTRESS (3–4 Syllable Epics, -ous, -ier & Legends)
  // =========================================================================
  card(
    'l10-chandelier', 10, '3–4 Syllable Epics', 'stories-places', 'Gothic Ballroom', '#MH-73', 'chandelier', 'vampire', 135,
    'Crystal Glow', 95, 'Purple candles gleam on the Monster Ball CHANDELIER!', 'chandelier', 'chandelier',
    [S('chan', 'shan'), S('de', 'deh'), S('lier', 'leer')],
    []
  ),
  card(
    'l10-fabulous', 10, '3–4 Syllable Epics', 'ghouls-pets', 'Count Fabulous', '#MH-74', 'countfab', 'vampire', 135,
    'Dapper Bat', 95, 'Draculaura dresses Count FABULOUS in a cute bow!', 'fabulous', 'fabulous',
    [S('fab', 'fab'), S('u', 'you'), S('lous', 'luss')],
    []
  ),
  card(
    'l10-mysterious', 10, '3–4 Syllable Epics', 'spooky-lore', 'Haunted Diary', '#MH-75', 'spellbook', 'phantom', 140,
    'Secret Riddle', 95, 'Twyla unlocks a MYSTERIOUS riddle in the library!', 'mysterious', 'mysterious',
    [S('mys', 'miss'), S('te', 'tee'), S('ri', 'ree'), S('ous', 'uss')],
    []
  ),
  card(
    'l10-labyrinth', 10, '3–4 Syllable Epics', 'stories-places', 'Ancient Maze', '#MH-76', 'cobweb', 'werewolf', 135,
    'Twisting Passages', 95, 'Ghouls map the winding LABYRINTH beneath the school!', 'labyrinth', 'labyrinth',
    [S('lab', 'lab'), S('y', 'ih'), S('rinth', 'rinth')],
    []
  ),
  card(
    'l10-headmistress', 10, '3–4 Syllable Epics', 'ghouls-pets', 'Bloodgood', '#MH-77', 'bloodgood', 'phantom', 140,
    'School Leader', 100, 'HEADMISTRESS Bloodgood guides every student with care!', 'Headmistress', 'Headmistress',
    [S('Head', 'hed'), S('mis', 'miss'), S('tress', 'tress')],
    []
  ),
  card(
    'l10-frankenstein', 10, '3–4 Syllable Epics', 'spooky-lore', 'Lab Legacy', '#MH-78', 'frankie', 'voltage', 140,
    'Lightning Heritage', 100, 'Frankie carries on the famous FRANKENSTEIN spark!', 'Frankenstein', 'Frankenstein',
    [S('Fran', 'fran'), S('ken', 'ken'), S('stein', 'stine')],
    []
  ),
  card(
    'l10-creepateria', 10, '3–4 Syllable Epics', 'stories-places', 'School Dining', '#MH-79', 'coffin', 'skullette', 140,
    'Lunchtime Hangout', 100, 'All the ghouls grab spooky snacks in the CREEPATERIA!', 'Creepateria', 'Cree-pah-teh-ree-ah',
    [S('Cree', 'cree'), S('pa', 'pah'), S('te', 'teh'), S('ria', 'ree-ah')],
    []
  ),
  card(
    'l10-draculaura', 10, '3–4 Syllable Epics', 'ghouls-pets', 'Draculaura', '#MH-80', 'draculaura', 'vampire', 145,
    'Sweet 1600 Star', 100, 'Sweet 1600 birthday ghoul DRACULAURA loves her friends!', 'Draculaura', 'Draculaura',
    [S('Dra', 'drah'), S('cu', 'cue'), S('lau', 'lore'), S('ra', 'rah')],
    []
  ),
  card(
    'l10-ominous', 10, '-ous & Gothic Vocab', 'stories-places', 'Stormy Belfry', '#MH-81', 'castle', 'phantom', 145,
    'Dark Thundercloud', 100, 'An OMINOUS purple storm rumbles above the Monster High spires!', 'ominous', 'ominous',
    [S('om', 'om'), S('i', 'ih'), S('nous', 'nuss')],
    []
  ),
  card(
    'l10-trajectory', 10, '-ous & Gothic Vocab', 'spooky-lore', 'Robecca & Ghoulia', '#MH-82', 'robecca', 'voltage', 145,
    'Rocket Flight Path', 100, 'Ghoulia calculates the exact sky TRAJECTORY for Robecca!', 'trajectory', 'trajectory',
    [S('tra', 'trah'), S('jec', 'jek'), S('to', 'tor'), S('ry', 'ree')],
    []
  ),
  card(
    'l10-hideous', 10, '-ous & Gothic Vocab', 'ghouls-pets', 'Belfry Gargoyle', '#MH-83', 'rochelle', 'werewolf', 140,
    'Stone Scowl', 95, 'Even a spooky HIDEOUS stone gargoyle has a friendly smile inside!', 'hideous', 'hideous',
    [S('hid', 'hid'), S('e', 'ee'), S('ous', 'uss')],
    []
  ),
  card(
    'l10-lamentable', 10, '-ous & Gothic Vocab', 'stories-places', 'Spilled Potion', '#MH-84', 'potion', 'royal', 145,
    'Royal Mishap', 100, 'Cleo sighs that spilling glitter potion on gold wraps is LAMENTABLE!', 'lamentable', 'lamentable',
    [S('la', 'lah'), S('men', 'men'), S('ta', 'tah'), S('ble', 'bull')],
    []
  )
];

// 10 Level-Matched Monster High Stories!
// Segments alternate plain text and `{ blank: 'word' }` slots where every blank is one of that level's words.
export const LEVEL_STORIES = {
  1: {
    level: 1,
    title: '🦇 Level 1 Story: Count Fabulous & the Pink Bow',
    segments: [
      'Draculaura gave a cute ',
      { blank: 'wink' },
      ' and showed one tiny white ',
      { blank: 'fang' },
      '. Count Fabulous flapped his bat ',
      { blank: 'wing' },
      ' in a bright ',
      { blank: 'pink' },
      ' bow while Operetta ',
      { blank: 'sang' },
      '!'
    ]
  },
  2: {
    level: 2,
    title: '⚡ Level 2 Story: The Midnight Bell',
    segments: [
      'When the tower ',
      { blank: 'clock' },
      ' struck twelve, Frankie sent a bright ',
      { blank: 'shock' },
      '. A ',
      { blank: 'flock' },
      ' of bats felt the icy ',
      { blank: 'chill' },
      ' as Draculaura read a magic ',
      { blank: 'spell' },
      '!'
    ]
  },
  3: {
    level: 3,
    title: '🌙 Level 3 Story: Backstage in Boo York',
    segments: [
      'Twyla hid in the velvet ',
      { blank: 'shade' },
      ' behind the concert ',
      { blank: 'stage' },
      '. Draculaura swirled her dark ',
      { blank: 'cape' },
      ', Spectra rattled her silver ',
      { blank: 'chain' },
      ', and Ghoulia used her smart ',
      { blank: 'brain' },
      '!'
    ]
  },
  4: {
    level: 4,
    title: '🐺 Level 4 Story: Moonrise Over Monster High',
    segments: [
      'Clawdeen let out a fierce ',
      { blank: 'howl' },
      ' as werecats began to ',
      { blank: 'prowl' },
      ' in the purple ',
      { blank: 'gloom' },
      '. Sir Hoots gave a wise ',
      { blank: 'hoot' },
      ' beside a flying witch ',
      { blank: 'broom' },
      '!'
    ]
  },
  5: {
    level: 5,
    title: '🌊 Level 5 Story: Waves at Scarrier Reef',
    segments: [
      'Lagoona rode the ocean ',
      { blank: 'surf' },
      ' past a friendly reef ',
      { blank: 'shark' },
      '. When a dark ',
      { blank: 'storm' },
      ' rolled in, Frankie sent a bright ',
      { blank: 'spark' },
      ' and Cleo held her gold ',
      { blank: 'charm' },
      '!'
    ]
  },
  6: {
    level: 6,
    title: '👻 Level 6 Story: A Knock in the Hall',
    segments: [
      'Every brave ',
      { blank: 'ghoul' },
      ' heard a spooky ',
      { blank: 'knock' },
      ' on the door, giving them a tiny ',
      { blank: 'fright' },
      '! Friendly ',
      { blank: 'ghost' },
      ' Spectra floated right past an armor ',
      { blank: 'knight' },
      '!'
    ]
  },
  7: {
    level: 7,
    title: '💀 Level 7 Story: Locker Hall Friends',
    segments: [
      'Every ',
      { blank: 'monster' },
      ' met by the ',
      { blank: 'coffin' },
      ' lockers after class! Cleo wore royal ',
      { blank: 'mummy' },
      ' wraps, Clawdeen hugged her purple ',
      { blank: 'kitten' },
      ', and frosty hugs made everyone ',
      { blank: 'shiver' },
      '!'
    ]
  },
  8: {
    level: 8,
    title: '🧪 Level 8 Story: Inside the Mad Science Lab',
    segments: [
      'Deep in the gothic ',
      { blank: 'mansion' },
      ', Frankie flipped a lab ',
      { blank: 'switch' },
      ' and fixed a neat ',
      { blank: 'stitch' },
      '. Ghoulia mixed a fizzing ',
      { blank: 'potion' },
      ' while the ',
      { blank: 'phantom' },
      ' polished a gold ',
      { blank: 'trophy' },
      '!'
    ]
  },
  9: {
    level: 9,
    title: '🔮 Level 9 Story: Secrets Beneath the School',
    segments: [
      'After the big ',
      { blank: 'casketball' },
      ' win, the sweet ',
      { blank: 'vampire' },
      ' led her pals into the deep ',
      { blank: 'catacombs' },
      '. Skelita danced like a ',
      { blank: 'skeleton' },
      ' while a ',
      { blank: 'magical' },
      ' ',
      { blank: 'amulet' },
      ' lit the dark!'
    ]
  },
  10: {
    level: 10,
    title: '👑 Level 10 Story: Storm at the Monster Ball',
    segments: [
      'Under an ',
      { blank: 'ominous' },
      ' sky, ',
      { blank: 'Draculaura' },
      ' watched Robecca chart her flight ',
      { blank: 'trajectory' },
      ' past a ',
      { blank: 'hideous' },
      ' gargoyle! Missing the grand ',
      { blank: 'chandelier' },
      ' dance would be ',
      { blank: 'lamentable' },
      '!'
    ]
  }
};

// Map common grapheme chunks to clean pure phonemes or natural pronunciation strings
const PURE_PHONEME_CHUNK_MAP = {
  b: 'b',
  c: 'k',
  ck: 'k',
  ch: 'ch',
  tch: 'ch',
  d: 'd',
  f: 'f',
  ff: 'f',
  ph: 'f',
  g: 'g',
  gh: 'g',
  h: 'h',
  k: 'k',
  kn: 'n',
  l: 'l',
  ll: 'l',
  m: 'm',
  mm: 'm',
  n: 'n',
  nn: 'n',
  ng: 'ng',
  nk: 'nk',
  nd: 'nd',
  nt: 'nt',
  mp: 'mp',
  p: 'p',
  pp: 'p',
  r: 'r',
  rr: 'r',
  wr: 'r',
  s: 's',
  ss: 's',
  sh: 'sh',
  t: 't',
  tt: 't',
  th: 'th',
  v: 'v',
  w: 'w',
  z: 'z',
  zz: 'z',
  sp: 'sp',
  st: 'st',
  sk: 'sk',
  sc: 'sk',
  sl: 'sl',
  sm: 'sm',
  sn: 'sn',
  sw: 'sw',
  fl: 'fl',
  fr: 'fr',
  cl: 'cl',
  cr: 'cr',
  br: 'br',
  dr: 'dr',
  tr: 'tr',
  gl: 'gl',
  gr: 'gr',
  pl: 'pl',
  pr: 'pr',
  a: 'short_a',
  e: 'short_e',
  i: 'short_i',
  o: 'short_o',
  u: 'short_u',
  oo: 'long_oo',
  ow: 'au',
  ou: 'au'
};

const SPOKEN_CHUNK_TTS_MAP = {
  igh: 'eye',
  ai: 'ay',
  ay: 'ay',
  ee: 'ee',
  ea: 'ee',
  oa: 'oh',
  ar: 'are',
  or: 'or',
  er: 'err',
  ir: 'err',
  ur: 'err',
  tion: 'shun',
  sion: 'shun',
  ous: 'uss',
  ble: 'bull',
  tle: 'tull',
  dle: 'dull'
};

/**
 * Automatically splits an English word into smart contiguous phonic/syllable chunks
 * so parents/admins can add any custom word effortlessly!
 */
export function autoSplitWordIntoPhonicGroups(rawWord) {
  const word = String(rawWord || '').replace(/[^a-zA-Z]/g, '');
  if (!word) return [];
  if (word.length <= 2) return [word];

  // Short 1-syllable words (3–6 chars): split into onset + vowel-team/vowel + coda
  const lower = word.toLowerCase();
  if (word.length <= 6 && !/[aeiouy].*[aeiouy]/.test(lower.replace(/(?:igh|ai|ay|ee|ea|oa|oo|ou|ow|ar|or|er|ir|ur|e$)/g, 'V'))) {
    const m = lower.match(
      /^(tch|sch|shr|spl|spr|str|thr|ch|sh|th|ph|wh|kn|wr|gh|qu|bl|br|cl|cr|dr|fl|fr|gl|gr|pl|pr|sc|sk|sl|sm|sn|sp|st|sw|tr|[bcdfghjklmnpqrstvwxz])?(igh|ai|ay|ee|ea|oa|oo|ou|ow|ar|or|er|ir|ur|[aeiouy])([bcdfghjklmnpqrstvwxz]*)$/
    );
    if (m) {
      // Keep silent-e attached to rime (e.g., c + ape)
      if (lower.endsWith('e') && lower.length >= 4 && !/(ee|ea|oe|ue)$/.test(lower)) {
        const onset = m[1] ? word.slice(0, m[1].length) : '';
        const rime = word.slice(onset.length);
        return onset ? [onset, rime] : [word];
      }
      const out = [];
      let pos = 0;
      if (m[1]) {
        out.push(word.slice(pos, pos + m[1].length));
        pos += m[1].length;
      }
      if (m[2]) {
        out.push(word.slice(pos, pos + m[2].length));
        pos += m[2].length;
      }
      if (m[3]) {
        out.push(word.slice(pos));
      }
      if (out.join('') === word && out.length >= 2) return out;
    }
  }

  // Multi-syllable heuristic split into natural 2–4 letter pronounceable chunks
  const chunks = [];
  let i = 0;
  while (i < word.length) {
    const rem = word.length - i;
    if (rem <= 3) {
      chunks.push(word.slice(i));
      break;
    }
    const tail = lower.slice(i);
    const suffixMatch = tail.match(/^(tion|sion|ious|eous|ous|ment|able|ible|ness|less|ing|ture)$/);
    if (suffixMatch) {
      chunks.push(word.slice(i));
      break;
    }
    // Find first vowel cluster and split cleanly after vowel or between consonants
    let vEnd = i;
    while (vEnd < word.length && !/[aeiouy]/i.test(word[vEnd])) vEnd++;
    while (vEnd < word.length && /[aeiouy]/i.test(word[vEnd])) vEnd++;

    if (vEnd >= word.length - 1) {
      chunks.push(word.slice(i));
      break;
    }

    let cCount = 0;
    while (vEnd + cCount < word.length && !/[aeiouy]/i.test(word[vEnd + cCount])) {
      cCount++;
    }

    let cut = vEnd;
    if (cCount >= 2) {
      const twoCons = lower.slice(vEnd, vEnd + 2);
      const keepTogether = /^(ch|sh|th|ph|ck|gh|tr|dr|br|cr|fr|gr|pr|bl|cl|fl|gl|pl|sp|st|sk)$/.test(twoCons);
      cut = keepTogether ? vEnd : vEnd + 1;
    }
    if (cut <= i) cut = Math.min(word.length, i + 3);
    chunks.push(word.slice(i, cut));
    i = cut;
  }

  return chunks.filter(Boolean);
}

export function chunkToPhonicPart(chunkText) {
  const lower = chunkText.toLowerCase();
  if (PURE_PHONEME_CHUNK_MAP[lower]) {
    return P(chunkText, PURE_PHONEME_CHUNK_MAP[lower]);
  }
  if (SPOKEN_CHUNK_TTS_MAP[lower]) {
    return S(chunkText, SPOKEN_CHUNK_TTS_MAP[lower]);
  }
  return S(chunkText, lower);
}

const CUSTOM_CARD_SVGS = ['spellbook', 'potion', 'castle', 'amulet', 'chandelier', 'skullette', 'draculaura', 'frankie'];
const CUSTOM_CARD_TYPES = ['skullette', 'phantom', 'vampire', 'voltage', 'royal', 'werewolf', 'lagoon', 'frost'];

/**
 * Builds a complete Monster High phonics card for a parent/admin-added word!
 */
export function buildCustomPhonicCard({
  word,
  customSplit = '',
  level = 5,
  clueSentence = ''
}) {
  const cleanWord = String(word || '').replace(/[^a-zA-Z]/g, '');
  if (cleanWord.length < 2) {
    throw new Error('Please enter a word with at least 2 letters (A–Z).');
  }

  const normalizedLevel = Math.min(10, Math.max(1, Number(level) || 5));

  let splitChunks = [];
  if (customSplit && String(customSplit).trim()) {
    const candidate = String(customSplit)
      .split(/[\s+\-|/]+/)
      .map((s) => s.replace(/[^a-zA-Z]/g, ''))
      .filter(Boolean);
    if (candidate.join('').toLowerCase() === cleanWord.toLowerCase()) {
      // Preserve cleanWord casing across chunks
      let offset = 0;
      splitChunks = candidate.map((c) => {
        const piece = cleanWord.slice(offset, offset + c.length);
        offset += c.length;
        return piece;
      });
    }
  }

  if (splitChunks.length === 0) {
    splitChunks = autoSplitWordIntoPhonicGroups(cleanWord);
  }

  const parts = splitChunks.map((chunk) => chunkToPhonicPart(chunk));

  let hash = 0;
  for (let i = 0; i < cleanWord.length; i++) {
    hash = (hash * 33 + cleanWord.charCodeAt(i)) >>> 0;
  }

  const svgKey = CUSTOM_CARD_SVGS[hash % CUSTOM_CARD_SVGS.length];
  const type = CUSTOM_CARD_TYPES[hash % CUSTOM_CARD_TYPES.length];
  const sentenceText =
    clueSentence && String(clueSentence).trim()
      ? String(clueSentence).trim()
      : `Monster High Challenge: listen closely and spell ${cleanWord.toUpperCase()}!`;

  // Ensure the word appears in cardSentence so it masks as _____ during play and reveals on win!
  const finalSentence = new RegExp(cleanWord, 'i').test(sentenceText)
    ? sentenceText
    : `${sentenceText} (${cleanWord.toUpperCase()})`;

  const slug = cleanWord.toLowerCase();
  return {
    id: `custom-word-l${normalizedLevel}-${slug}-${hash.toString(36).slice(0, 4)}`,
    level: normalizedLevel,
    soundGroup: 'Custom Parent/Admin Word',
    category: 'spooky-lore',
    characterTitle: 'Ghoul Custom Spell',
    cardCode: `#MH-C${(hash % 90) + 10}`,
    svgKey,
    type,
    charmPower: 80 + normalizedLevel * 6,
    storyTitle: `Custom Challenge ${cleanWord}`,
    storyPoints: 40 + normalizedLevel * 5,
    cardSentence: finalSentence,
    word: cleanWord,
    wordTts: cleanWord,
    parts,
    confusableLetters: [],
    isCustomWord: true
  };
}
