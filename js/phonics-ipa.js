// Azure AI Speech IPA Phonetics & SSML Builder for Monster High GhoulPhonics
// Maps every pure phoneme ID and tricky syllable chunk to Microsoft's official
// en-US IPA phone set so isolated sounds are crisp and free of unwanted "-uh" schwas.

export const DEFAULT_AZURE_REGION = 'eastus';
export const DEFAULT_AZURE_VOICE_FEMALE = 'en-US-AriaNeural';
export const DEFAULT_AZURE_VOICE_MALE = 'en-US-GuyNeural';
export const AZURE_OUTPUT_FORMAT = 'audio-48khz-192kbitrate-mono-mp3';

// Official Azure en-US IPA phones corresponding to SUPPORTED_PURE_PHONEMES
export const PURE_PHONEME_IPA = {
  // Short vowels (stressed so isolated clips never relax toward schwa/"ah"), long vowels & diphthongs
  // Note: Diphthongs include explicit glide target (ˈaʊw, ˈɔɪj, ˈuw) so isolated clips never drop the w/y sound!
  short_a: 'ˈæ',
  short_e: 'ˈɛ',
  short_i: 'ˈɪ',
  short_o: 'ˈɑ',
  short_u: 'ˈʌ',
  au: 'ˈaʊw',
  oy: 'ˈɔɪj',
  long_oo: 'ˈuw',

  // Voiceless & voiced fricatives / affricates (full-spectrum 48kHz clarity)
  f: 'f',
  v: 'v',
  s: 's',
  z: 'z',
  sh: 'ʃ',
  th: 'θ',
  h: 'h',
  ch: 'tʃ',

  // Stops / plosives
  p: 'p',
  b: 'b',
  t: 't',
  d: 'd',
  k: 'k',
  g: 'g',

  // Nasals, liquids & glides (ɝ ensures isolated r sounds clearly rhotic rather than muffled schwa)
  m: 'm',
  n: 'n',
  ng: 'ŋ',
  l: 'l',
  r: 'ɝ',
  w: 'w',

  // Consonant blends & coda clusters
  nk: 'ŋk',
  mp: 'mp',
  nd: 'nd',
  nt: 'nt',
  sp: 'sp',
  st: 'st',
  sk: 'sk',
  sl: 'sl',
  sm: 'sm',
  sn: 'sn',
  sw: 'sw',
  fl: 'fl',
  fr: 'fɹ',
  cl: 'kl',
  cr: 'kɹ',
  br: 'bɹ',
  dr: 'dɹ',
  tr: 'tɹ',
  gl: 'gl',
  gr: 'gɹ',
  pl: 'pl',
  pr: 'pɹ'
};

// Tricky syllable / rime / vowel-team chunks keyed by normalized part.tts (lowercase)
// Ensures Azure never spells out short chunks (like "ih", "si", "vi") as letter names.
export const SPOKEN_TTS_IPA = {
  // Vowel teams & r-controlled vowels
  eye: 'aɪ',
  ay: 'eɪ',
  ee: 'iː',
  oh: 'oʊ',
  are: 'ɑɹ',
  or: 'ɔɹ',
  err: 'ɝ',

  // Common phonics suffixes & unstressed syllables
  shun: 'ʃʌn',
  shuhn: 'ʃən',
  zhun: 'ʒʌn',
  churr: 'tʃɝ',
  zhurr: 'ʒɝ',
  shuss: 'ʃəs',
  juss: 'dʒəs',
  suss: 'səs',
  shull: 'ʃəl',
  chull: 'tʃəl',
  uhns: 'əns',
  juhns: 'dʒəns',
  guhns: 'gəns',
  tuhns: 'təns',
  ruhns: 'ɹəns',
  suhns: 'səns',
  suhnt: 'sənt',
  tuhnt: 'tənt',
  luhnt: 'lənt',
  uhn: 'ʌn',
  uh: 'ʌ',
  uss: 'ʌs',
  luss: 'lʌs',
  nuss: 'nʌs',
  bull: 'bəl',
  kull: 'kəl',
  kul: 'kəl',
  tull: 'təl',
  dull: 'dəl',
  sturr: 'stɝ',
  vurr: 'vɝ',
  tum: 'təm',
  tun: 'tən',
  thum: 'ðəm',
  um: 'ʌm',

  // Open/closed short syllable chunks used in multi-syllable Monster High words
  ih: 'ɪ',
  id: 'ɪd',
  ik: 'ɪk',
  ihr: 'ɪɹ',
  jih: 'dʒɪ',
  zih: 'zɪ',
  shih: 'ʃɪ',
  vih: 'vɪ',
  pih: 'pɪ',
  bih: 'bɪ',
  tih: 'tɪ',
  fih: 'fɪ',
  rih: 'ɹɪ',
  sih: 'sɪ',
  dih: 'dɪ',
  mih: 'mɪ',
  kih: 'kɪ',
  deh: 'dɛ',
  leh: 'lɛ',
  teh: 'tɛ',
  feh: 'fɛ',
  preh: 'pɹɛ',
  treh: 'tɹɛ',
  seh: 'sɛ',
  keh: 'kɛ',
  eh: 'ɛ',
  et: 'ɛt',
  skeh: 'skɛ',
  hed: 'hɛd',
  jek: 'dʒɛk',
  lek: 'lɛk',
  rech: 'ɹɛtʃ',
  kress: 'kɹɛs',
  ziss: 'zɪs',
  siss: 'sɪs',
  kah: 'kɑ',
  krah: 'kɹɑ',
  dah: 'dɑ',
  kass: 'kæs',
  tass: 'tæs',
  taz: 'tæz',
  fass: 'fæs',
  klan: 'klæn',
  kam: 'kæm',
  shan: 'ʃæn',
  coff: 'kɔf',
  kaw: 'kɔ',
  aw: 'ɔ',
  kol: 'kɑl',
  kon: 'kɑn',
  kom: 'kɑm',
  kron: 'kɹɑn',
  poth: 'pɑθ',
  sol: 'sɑl',
  sov: 'sɑv',
  kohmz: 'koʊmz',
  skohp: 'skoʊp',
  kloh: 'kloʊ',
  groh: 'gɹoʊ',
  roh: 'ɹoʊ',
  foh: 'foʊ',
  doh: 'doʊ',
  drah: 'dɹɑ',
  trah: 'tɹɑ',
  lah: 'lɑ',
  mah: 'mɑ',
  muh: 'mə',
  puh: 'pə',
  suh: 'sə',
  yuh: 'jə',
  pah: 'pɑ',
  rah: 'ɹɑ',
  tah: 'tɑ',
  lore: 'lɔɹ',
  gor: 'gɔɹ',
  hor: 'hɔɹ',
  for: 'fɔɹ',
  mor: 'mɔɹ',
  par: 'pɑɹ',
  vwar: 'vwɑɹ',
  kair: 'kɛɹ',
  kur: 'kɝ',
  ber: 'bɝ',
  ker: 'kɝ',
  er: 'ɝ',
  leer: 'lɪɹ',
  moh: 'moʊ',
  poh: 'poʊ',
  troh: 'tɹoʊ',
  myoo: 'mjuː',
  cue: 'kjuː',
  you: 'juː',
  loo: 'luː',
  oo: 'ˈuw',
  ow: 'ˈaʊw',
  oy: 'ˈɔɪj',
  pyre: 'paɪɹ',
  sigh: 'saɪ',
  lye: 'laɪ',
  bye: 'baɪ',
  nayt: 'neɪt',
  dayt: 'deɪt',
  ayt: 'eɪt',
  aid: 'eɪd',
  ray: 'ɹeɪ',
  moys: 'mɔɪs',
  owt: 'aʊt',
  kree: 'kɹiː',
  dee: 'diː',
  nee: 'niː',
  fee: 'fiː',
  jee: 'dʒiː',
  see: 'siː',
  teek: 'tiːk',
  treeg: 'tɹiːg',
  theen: 'θiːn',
  flahzh: 'flɑːʒ',
  tesk: 'tɛsk',
  esk: 'ɛsk',
  skulp: 'skʌlp',
  tranz: 'tɹænz',
  egz: 'ɛgz',
  ig: 'ɪg',
  zaj: 'zædʒ',
  ree: 'ɹiː',
  'ree-ah': 'ˈɹiː.ə',
  rinth: 'ɹɪnθ',
  sill: 'sɪl',
  stine: 'staɪn',
  tee: 'tiː',
  mee: 'miː',
  tor: 'tɔɹ',
  vam: 'væm',
  ab: 'æb',
  ad: 'ˈæd',
  al: 'ˈæl',
  am: 'æm',
  an: 'æn',
  ap: 'ˈæp',
  en: 'ˈɛn',
  in: 'ˈɪn',
  luk: 'ˈlʌk',
  om: 'ɑm'
};

// Whole-word IPA overrides for words that neural G2P can misread in isolation
// (e.g., standalone "fang" misread as the surname "Fong" /fɑŋ/ instead of /ˈfæŋ/!)
export const WORD_IPA = {
  fang: 'ˈfæŋ',
  fangs: 'ˈfæŋz',
  bang: 'ˈbæŋ',
  sang: 'ˈsæŋ',
  bank: 'ˈbæŋk',
  pink: 'ˈpɪŋk',
  wink: 'ˈwɪŋk',
  sink: 'ˈsɪŋk',
  wing: 'ˈwɪŋ',
  ghoul: 'ˈguːl',
  ghouls: 'ˈguːlz',
  manghoul: 'ˈmæŋguːl',
  casketball: 'ˈkæskɪtbɔl',
  draculaura: 'ˌdɹækjuˈlɔɹə',
  creepateria: 'ˌkɹiːpəˈtɛɹiə',
  'cree-pah-teh-ree-ah': 'ˌkɹiːpəˈtɛɹiə'
};

const INLINE_SENTENCE_IPA_REGEX = /\b(fangs?|manghoul|ghouls?|casketball|draculaura|creepateria)\b/gi;

export function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function resolveVoiceName(gender = 'female', {
  voiceFemale = DEFAULT_AZURE_VOICE_FEMALE,
  voiceMale = DEFAULT_AZURE_VOICE_MALE
} = {}) {
  return gender === 'male' ? voiceMale : voiceFemale;
}

/**
 * Resolves the IPA string (if any) for a phoneme ID, spoken phonic part, or single word.
 */
export function resolveIpaForRequest({ mode = 'text', phonemeId = '', text = '' }) {
  if (mode === 'phoneme' && phonemeId) {
    const key = String(phonemeId).trim();
    return PURE_PHONEME_IPA[key] || null;
  }
  if (mode === 'part') {
    if (phonemeId && PURE_PHONEME_IPA[phonemeId]) {
      return PURE_PHONEME_IPA[phonemeId];
    }
    const lowerTts = String(text || '').trim().toLowerCase();
    if (PURE_PHONEME_IPA[lowerTts]) {
      return PURE_PHONEME_IPA[lowerTts];
    }
    if (SPOKEN_TTS_IPA[lowerTts]) {
      return SPOKEN_TTS_IPA[lowerTts];
    }
  }
  if (mode === 'text') {
    const lowerWord = String(text || '').trim().toLowerCase();
    if (WORD_IPA[lowerWord]) {
      return WORD_IPA[lowerWord];
    }
  }
  return null;
}

function renderTextWithInlineIpa(text) {
  const raw = String(text || '');
  let lastIndex = 0;
  let out = '';
  INLINE_SENTENCE_IPA_REGEX.lastIndex = 0;
  let match;
  while ((match = INLINE_SENTENCE_IPA_REGEX.exec(raw)) !== null) {
    out += escapeXml(raw.slice(lastIndex, match.index));
    const token = match[0];
    const ipa = WORD_IPA[token.toLowerCase()];
    if (ipa) {
      out += `<phoneme alphabet="ipa" ph="${escapeXml(ipa)}">${escapeXml(token)}</phoneme>`;
    } else {
      out += escapeXml(token);
    }
    lastIndex = match.index + token.length;
  }
  out += escapeXml(raw.slice(lastIndex));
  return out;
}

/**
 * Canonicalizes a TTS request so the exact same word or phonic sound shares a single
 * cached audio file across all play buttons, blends, stories, and pregeneration runs.
 */
export function canonicalizeTtsSpec({
  mode = 'text',
  phonemeId = '',
  text = '',
  gender = 'female',
  voiceFemale = DEFAULT_AZURE_VOICE_FEMALE,
  voiceMale = DEFAULT_AZURE_VOICE_MALE
}) {
  const normalizedMode = mode === 'phoneme' || mode === 'part' ? mode : 'text';
  const normalizedGender = gender === 'male' ? 'male' : 'female';
  const voiceName = resolveVoiceName(normalizedGender, { voiceFemale, voiceMale });
  const cleanPhonemeId = String(phonemeId || '').trim();
  const cleanText = String(text || '').trim().replace(/\s+/g, ' ');
  const ipa = resolveIpaForRequest({
    mode: normalizedMode,
    phonemeId: cleanPhonemeId,
    text: cleanText
  });

  const prosodyRate =
    normalizedMode === 'phoneme'
      ? '0%'
      : normalizedMode === 'part'
        ? '-6%'
        : cleanText.length <= 20 && !cleanText.includes(' ')
          ? '-8%'
          : '-4%';

  const hasInlineIpa = !ipa && normalizedMode === 'text' && INLINE_SENTENCE_IPA_REGEX.test(cleanText);
  INLINE_SENTENCE_IPA_REGEX.lastIndex = 0;

  const cacheIdentity = ipa
    ? `v1|${voiceName}|ipa:${ipa}`
    : hasInlineIpa
      ? `v2|${voiceName}|${normalizedMode}|rate:${prosodyRate}|inline:${cleanText.toLowerCase()}`
      : `v1|${voiceName}|${normalizedMode}|rate:${prosodyRate}|text:${cleanText.toLowerCase()}`;

  return {
    mode: normalizedMode,
    gender: normalizedGender,
    voiceName,
    phonemeId: cleanPhonemeId,
    text: cleanText,
    ipa,
    prosodyRate,
    cacheIdentity
  };
}

const PHONEME_DISPLAY_HINTS = {
  short_a: 'a',
  short_e: 'e',
  short_i: 'i',
  short_o: 'o',
  short_u: 'u',
  au: 'ow',
  oy: 'oy',
  long_oo: 'oo'
};

/**
 * Builds valid Microsoft Azure Speech SSML (`en-US`) for isolated phonemes,
 * syllable chunks, whole words, or full Monster High stories.
 */
export function buildAzureSsml(params = {}) {
  const spec = canonicalizeTtsSpec(params);

  let innerBody = '';
  if (spec.ipa) {
    const rawToken =
      spec.text && spec.text !== spec.phonemeId
        ? spec.text
        : PHONEME_DISPLAY_HINTS[spec.phonemeId] || spec.text || spec.phonemeId || 'a';
    const displayToken = escapeXml(rawToken);
    innerBody = `<phoneme alphabet="ipa" ph="${escapeXml(spec.ipa)}">${displayToken}</phoneme>`;
  } else {
    innerBody = renderTextWithInlineIpa(spec.text);
  }

  return {
    ssml: [
      '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="http://www.w3.org/2001/mstts" xml:lang="en-US">',
      `  <voice name="${escapeXml(spec.voiceName)}">`,
      '    <mstts:silence type="Leading-exact" value="25ms"/>',
      '    <mstts:silence type="Tailing-exact" value="65ms"/>',
      `    <prosody rate="${spec.prosodyRate}">${innerBody}</prosody>`,
      '  </voice>',
      '</speak>'
    ].join('\n'),
    spec
  };
}
