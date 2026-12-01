// Monster High GhoulPhonics Audio Engine:
// - Neural Azure AI Speech (`en-US` IPA <phoneme> + 48kHz MP3) with multi-layer client & server caching
// - Automatic offline fallback to Web Speech API + Aeroacoustic Klatt Vocal-Tract Synthesizer
// - Full-Word -> Phonetic-Group Sequence Playback & Spooky-Fab Sound Effects

import { canonicalizeTtsSpec } from './phonics-ipa.js';

const VOICE_STORAGE_KEY = 'monsterhigh_voice_gender_v1';

const FEMALE_VOICE_PATTERNS = [
  /Google UK English Female/i,
  /Female/i,
  /Samantha/i,
  /Aria/i,
  /Jenny/i,
  /Michelle/i,
  /Zira/i,
  /Victoria/i,
  /Ava/i,
  /Allison/i,
  /Susan/i,
  /Karen/i,
  /Moira/i,
  /Tessa/i,
  /Google US English/i,
  /\+f[1-5]/i
];

const MALE_VOICE_PATTERNS = [
  /Google UK English Male/i,
  /\bMale\b/i,
  /Daniel/i,
  /Alex/i,
  /Matthew/i,
  /Guy/i,
  /Christopher/i,
  /Eric/i,
  /David/i,
  /Mark/i,
  /Ryan/i,
  /George/i,
  /Oliver/i,
  /Aaron/i,
  /Arthur/i,
  /Fred/i,
  /Rishi/i,
  /\+m[1-5]/i
];

export function selectBestVoiceForGender(voices, gender = 'female') {
  if (!voices || voices.length === 0) {
    return { voice: null, matchedNativeGender: false };
  }

  const englishVoices = voices.filter(
    (v) => /^en([-_]|$)/i.test(v.lang || '') || /English/i.test(v.name || '')
  );
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  const targetPatterns = gender === 'male' ? MALE_VOICE_PATTERNS : FEMALE_VOICE_PATTERNS;
  const oppositePatterns = gender === 'male' ? FEMALE_VOICE_PATTERNS : MALE_VOICE_PATTERNS;

  for (const pattern of targetPatterns) {
    const match = pool.find((v) => pattern.test(v.name || ''));
    if (match) {
      return { voice: match, matchedNativeGender: true };
    }
  }

  const neutralVoice = pool.find((v) => !oppositePatterns.some((p) => p.test(v.name || '')));
  if (neutralVoice) {
    return { voice: neutralVoice, matchedNativeGender: false };
  }

  return { voice: pool[0], matchedNativeGender: false };
}

function klattAllPoleResonator(
  input,
  sampleRate,
  freqStart,
  freqEnd,
  bwStart,
  bwEnd = bwStart,
  glideProfile = null
) {
  const n = input.length;
  const out = new Float32Array(n);
  let y1 = 0;
  let y2 = 0;
  const twoPiOverSr = (2 * Math.PI) / sampleRate;
  const negPiOverSr = -Math.PI / sampleRate;
  const maxFreq = sampleRate * 0.44;

  for (let i = 0; i < n; i++) {
    const rawT = n > 1 ? i / (n - 1) : 0;
    let t = rawT;
    if (glideProfile) {
      const { holdStart = 0.26, reachEnd = 0.72 } = glideProfile;
      if (rawT <= holdStart) {
        t = 0;
      } else if (rawT >= reachEnd) {
        t = 1;
      } else {
        const span = Math.max(0.01, reachEnd - holdStart);
        t = 0.5 * (1 - Math.cos((Math.PI * (rawT - holdStart)) / span));
      }
    }
    const f = Math.min(maxFreq, Math.max(90, freqStart + (freqEnd - freqStart) * t));
    const bw = Math.max(55, bwStart + (bwEnd - bwStart) * t);
    const r = Math.exp(negPiOverSr * bw);
    const c = 2 * r * Math.cos(twoPiOverSr * f);
    const d = -(r * r);
    const a = 1 - c - d;

    const y0 = a * input[i] + c * y1 + d * y2;
    out[i] = y0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

function frontCavityResonator(input, sampleRate, freqStart, freqEnd, bwStart, bwEnd = bwStart) {
  const n = input.length;
  const out = new Float32Array(n);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  const twoPiOverSr = (2 * Math.PI) / sampleRate;
  const maxFreq = sampleRate * 0.45;

  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0;
    const f = Math.min(maxFreq, Math.max(120, freqStart + (freqEnd - freqStart) * t));
    const bw = Math.max(70, bwStart + (bwEnd - bwStart) * t);
    const q = Math.max(0.5, f / bw);
    const w0 = twoPiOverSr * f;
    const alpha = Math.sin(w0) / (2 * q);
    const invA0 = 1 / (1 + alpha);
    const b0 = alpha * invA0;
    const a1 = -2 * Math.cos(w0) * invA0;
    const a2 = (1 - alpha) * invA0;

    const x0 = input[i];
    const y0 = b0 * (x0 - x2) - a1 * y1 - a2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

function biquadHighpass(input, sampleRate, cutoffHz, q = 0.7071) {
  const n = input.length;
  const out = new Float32Array(n);
  const f = Math.min(sampleRate * 0.44, Math.max(60, cutoffHz));
  const w0 = (2 * Math.PI * f) / sampleRate;
  const cosW = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const invA0 = 1 / (1 + alpha);
  const b0 = ((1 + cosW) * 0.5) * invA0;
  const b1 = -(1 + cosW) * invA0;
  const b2 = b0;
  const a1 = -2 * cosW * invA0;
  const a2 = (1 - alpha) * invA0;

  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < n; i++) {
    const x0 = input[i];
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

function biquadLowpass(input, sampleRate, cutoffHz, q = 0.7071) {
  const n = input.length;
  const out = new Float32Array(n);
  const f = Math.min(sampleRate * 0.46, Math.max(120, cutoffHz));
  const w0 = (2 * Math.PI * f) / sampleRate;
  const cosW = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const invA0 = 1 / (1 + alpha);
  const b1 = (1 - cosW) * invA0;
  const b0 = b1 * 0.5;
  const b2 = b0;
  const a1 = -2 * cosW * invA0;
  const a2 = (1 - alpha) * invA0;

  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < n; i++) {
    const x0 = input[i];
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

function cascadeVocalTractWhisper(input, sampleRate, formants, vtScale = 1.0) {
  const [f1, f2, f3, f4] = formants;
  let sig = klattAllPoleResonator(input, sampleRate, f1[0] * vtScale, f1[1] * vtScale, f1[2], f1[3] ?? f1[2]);
  sig = klattAllPoleResonator(sig, sampleRate, f2[0] * vtScale, f2[1] * vtScale, f2[2], f2[3] ?? f2[2]);
  sig = klattAllPoleResonator(sig, sampleRate, f3[0] * vtScale, f3[1] * vtScale, f3[2], f3[3] ?? f3[2]);
  sig = klattAllPoleResonator(sig, sampleRate, f4[0] * vtScale, f4[1] * vtScale, f4[2], f4[3] ?? f4[2]);

  for (let i = sig.length - 1; i >= 1; i--) {
    sig[i] = sig[i] - 0.94 * sig[i - 1];
  }
  sig[0] = 0;
  return sig;
}

function makeRosenbergGlottalSource(len, sampleRate, gender = 'female') {
  const f0Start = gender === 'male' ? 126 : 212;
  const f0End = gender === 'male' ? 112 : 188;
  const src = new Float32Array(len);
  let phase = 0;
  const openQuotient = 0.62;
  const speedQuotient = 0.42;

  for (let i = 0; i < len; i++) {
    const t = len > 1 ? i / (len - 1) : 0;
    const sec = i / sampleRate;
    const vibrato = 1 + 0.012 * Math.sin(2 * Math.PI * 5.2 * sec);
    const f0 = (f0Start + (f0End - f0Start) * t) * vibrato;
    phase += f0 / sampleRate;
    if (phase >= 1) phase -= Math.floor(phase);

    let g = 0;
    if (phase < speedQuotient) {
      const u = phase / speedQuotient;
      g = 0.5 * (1 - Math.cos(Math.PI * u));
    } else if (phase < openQuotient) {
      const u = (phase - speedQuotient) / (openQuotient - speedQuotient);
      g = Math.cos(0.5 * Math.PI * u);
    }
    src[i] = g;
  }

  // Lip radiation derivative
  for (let i = len - 1; i >= 1; i--) {
    src[i] = src[i] - 0.96 * src[i - 1];
  }
  src[0] = 0;
  return src;
}

function cascadeVoicedFormants(len, sampleRate, gender, formants, vtScale, glideProfile = null) {
  const glottal = makeRosenbergGlottalSource(len, sampleRate, gender);
  const [f1, f2, f3, f4] = formants;
  let sig = klattAllPoleResonator(glottal, sampleRate, f1[0] * vtScale, f1[1] * vtScale, f1[2], f1[3] ?? f1[2], glideProfile);
  sig = klattAllPoleResonator(sig, sampleRate, f2[0] * vtScale, f2[1] * vtScale, f2[2], f2[3] ?? f2[2], glideProfile);
  sig = klattAllPoleResonator(sig, sampleRate, f3[0] * vtScale, f3[1] * vtScale, f3[2], f3[3] ?? f3[2], glideProfile);
  sig = klattAllPoleResonator(sig, sampleRate, f4[0] * vtScale, f4[1] * vtScale, f4[2], f4[3] ?? f4[2], glideProfile);
  return sig;
}

const DIPHTHONG_GLIDE_PROFILE = { holdStart: 0.26, reachEnd: 0.72 };

const VOICED_FORMANT_TABLE = {
  // Pure short vowels & diphthongs (au & oy reach & sustain full rounded/palatal w/y off-glides!)
  short_a: { dur: 0.25, peak: 0.84, formants: [[680, 660, 90], [1740, 1700, 110], [2440, 2420, 150], [3450, 3450, 220]] },
  short_e: { dur: 0.24, peak: 0.84, formants: [[540, 525, 85], [1850, 1820, 105], [2490, 2470, 150], [3450, 3450, 220]] },
  short_i: { dur: 0.23, peak: 0.84, formants: [[400, 390, 80], [1990, 1960, 105], [2560, 2540, 150], [3480, 3480, 220]] },
  short_o: { dur: 0.25, peak: 0.84, formants: [[720, 700, 90], [1120, 1090, 100], [2440, 2420, 150], [3400, 3400, 220]] },
  short_u: { dur: 0.24, peak: 0.84, formants: [[630, 615, 85], [1210, 1190, 100], [2400, 2390, 150], [3400, 3400, 220]] },
  au:      { dur: 0.36, peak: 0.88, glideProfile: DIPHTHONG_GLIDE_PROFILE, formants: [[760, 285, 90, 72], [1350, 650, 105, 90], [2450, 2220, 155, 145], [3420, 3340, 220, 210]] },
  oy:      { dur: 0.36, peak: 0.88, glideProfile: DIPHTHONG_GLIDE_PROFILE, formants: [[540, 280, 88, 74], [880, 2200, 100, 105], [2420, 2940, 155, 165], [3400, 3520, 220, 220]] },
  long_oo: { dur: 0.30, peak: 0.85, formants: [[320, 285, 75], [900, 690, 95], [2280, 2220, 145], [3350, 3330, 210]] },
  // Pure sonorants & voiced continuants (zero schwa!)
  m:  { dur: 0.26, peak: 0.78, formants: [[260, 260, 70], [1050, 1050, 180], [2200, 2200, 240], [3200, 3200, 300]] },
  n:  { dur: 0.26, peak: 0.78, formants: [[270, 270, 70], [1480, 1480, 180], [2480, 2480, 240], [3350, 3350, 300]] },
  ng: { dur: 0.28, peak: 0.80, formants: [[280, 270, 75], [1880, 1940, 190], [2320, 2280, 240], [3300, 3300, 300]] },
  l:  { dur: 0.26, peak: 0.80, formants: [[350, 360, 80], [1120, 1180, 120], [2680, 2650, 180], [3450, 3450, 240]] },
  r:  { dur: 0.26, peak: 0.80, formants: [[380, 400, 85], [1240, 1280, 120], [1640, 1680, 160], [3300, 3300, 240]] },
  w:  { dur: 0.23, peak: 0.80, formants: [[290, 360, 75], [720, 980, 100], [2250, 2350, 160], [3300, 3350, 220]] },
  b:  { dur: 0.19, peak: 0.84, formants: [[220, 410, 80], [820, 1140, 120], [2180, 2360, 180], [3300, 3350, 240]] },
  d:  { dur: 0.19, peak: 0.84, formants: [[230, 410, 80], [1680, 1450, 120], [2620, 2480, 180], [3450, 3400, 240]] },
  g:  { dur: 0.19, peak: 0.84, formants: [[240, 410, 80], [1920, 1460, 125], [2250, 2420, 180], [3350, 3400, 240]] },
  v:  { dur: 0.28, peak: 0.78, formants: [[280, 300, 90], [1150, 1180, 160], [2350, 2380, 220], [3400, 3400, 280]] },
  z:  { dur: 0.28, peak: 0.80, formants: [[290, 300, 90], [1620, 1620, 160], [2620, 2620, 220], [3550, 3550, 280]] }
};

// Composite consonant clusters synthesized seamlessly by concatenating two pure phonemes
const COMPOSITE_CLUSTERS = {
  nk: ['ng', 'k'],
  mp: ['m', 'p'],
  nd: ['n', 'd'],
  nt: ['n', 't'],
  sk: ['s', 'k'],
  sl: ['s', 'l'],
  sm: ['s', 'm'],
  sn: ['s', 'n'],
  sw: ['s', 'w'],
  fl: ['f', 'l'],
  fr: ['f', 'r'],
  cl: ['k', 'l'],
  cr: ['k', 'r'],
  br: ['b', 'r'],
  dr: ['d', 'r'],
  tr: ['t', 'r'],
  gl: ['g', 'l'],
  gr: ['g', 'r'],
  pl: ['p', 'l'],
  pr: ['p', 'r']
};

const NEURAL_CLUSTER_COMPONENTS = {
  ...COMPOSITE_CLUSTERS,
  sp: ['s', 'p'],
  st: ['s', 't']
};

export const SUPPORTED_PURE_PHONEMES = new Set([
  's', 'sh', 'f', 'th', 'h', 'p', 't', 'k', 'ch', 'sp', 'st',
  ...Object.keys(VOICED_FORMANT_TABLE),
  ...Object.keys(COMPOSITE_CLUSTERS)
]);

export function synthesizeRealisticPhonemeSamples(phonemeId, sampleRate = 44100, gender = 'female') {
  if (COMPOSITE_CLUSTERS[phonemeId]) {
    const [firstId, secondId] = COMPOSITE_CLUSTERS[phonemeId];
    const a = synthesizeRealisticPhonemeSamples(firstId, sampleRate, gender);
    const b = synthesizeRealisticPhonemeSamples(secondId, sampleRate, gender);
    const overlap = Math.min(Math.floor(0.035 * sampleRate), Math.floor(a.length * 0.25), Math.floor(b.length * 0.25));
    const merged = new Float32Array(a.length + b.length - overlap);
    merged.set(a, 0);
    for (let i = 0; i < b.length; i++) {
      merged[a.length - overlap + i] += b[i];
    }
    let maxAbs = 0;
    for (let i = 0; i < merged.length; i++) {
      const abs = Math.abs(merged[i]);
      if (abs > maxAbs) maxAbs = abs;
    }
    if (maxAbs > 0.92) {
      const scale = 0.88 / maxAbs;
      for (let i = 0; i < merged.length; i++) merged[i] *= scale;
    }
    return merged;
  }

  const vtScale = gender === 'male' ? 0.93 : 1.06;

  if (VOICED_FORMANT_TABLE[phonemeId]) {
    const spec = VOICED_FORMANT_TABLE[phonemeId];
    const totalSamples = Math.floor(sampleRate * spec.dur);
    const sig = cascadeVoicedFormants(
      totalSamples,
      sampleRate,
      gender,
      spec.formants,
      vtScale,
      spec.glideProfile || null
    );
    const att = Math.max(1, Math.floor(0.025 * sampleRate));
    const rel = Math.max(1, Math.floor(0.055 * sampleRate));
    for (let i = 0; i < totalSamples; i++) {
      let env = 1.0;
      if (i < att) env = 0.5 * (1 - Math.cos((Math.PI * i) / att));
      if (i >= totalSamples - rel) {
        const rem = totalSamples - 1 - i;
        env *= 0.5 * (1 - Math.cos((Math.PI * Math.max(0, rem)) / rel));
      }
      sig[i] *= env;
    }
    let maxA = 0;
    for (let i = 0; i < totalSamples; i++) {
      const a = Math.abs(sig[i]);
      if (a > maxA) maxA = a;
    }
    if (maxA > 1e-9) {
      const sc = spec.peak / maxA;
      for (let i = 0; i < totalSamples; i++) sig[i] *= sc;
    }
    return sig;
  }

  const durations = {
    sh: 0.39,
    ch: 0.22,
    t: 0.19,
    k: 0.20,
    p: 0.19,
    s: 0.36,
    f: 0.34,
    th: 0.34,
    h: 0.30,
    sp: 0.33,
    st: 0.33
  };

  const targetPeaks = {
    sh: 0.86,
    ch: 0.92,
    t: 0.92,
    k: 0.92,
    p: 0.91,
    s: 0.85,
    f: 0.74,
    th: 0.65,
    h: 0.84,
    sp: 0.91,
    st: 0.91
  };

  const dur = durations[phonemeId] || 0.28;
  const totalSamples = Math.floor(sampleRate * dur);
  const out = new Float32Array(totalSamples);

  const makeAeroNoise = (len, seedOffset = 1, tilt = 0.0, eddyDepth = 0.16) => {
    let s = (0x9e3779b9 ^ (seedOffset * 2654435761)) >>> 0;
    const nextRand = () => {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return ((s >>> 0) / 2147483648) - 1;
    };

    const raw = new Float32Array(len);
    const modRaw = new Float32Array(len);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const g = (nextRand() + nextRand() + nextRand()) * 0.577;
      lp = tilt * lp + (1 - tilt) * g;
      raw[i] = lp;
      modRaw[i] = nextRand();
    }

    const mod = biquadLowpass(modRaw, sampleRate, 95, 0.7);
    for (let i = 0; i < len; i++) {
      const m = Math.max(0.55, Math.min(1.45, 1 + eddyDepth * 3.2 * mod[i]));
      raw[i] *= m;
    }
    return raw;
  };

  const makeReleaseClick = (lenSamples, modes, decayTauSec, stepWeight = 0.42) => {
    const click = new Float32Array(lenSamples);
    const attSamples = Math.max(2, Math.floor(0.0005 * sampleRate));
    for (let i = 0; i < lenSamples; i++) {
      const t = i / sampleRate;
      const att = i < attSamples ? 0.5 * (1 - Math.cos((Math.PI * i) / attSamples)) : 1.0;
      const env = att * Math.exp(-t / decayTauSec);
      let osc = stepWeight * Math.exp(-t / 0.0007);
      for (let k = 0; k < modes.length; k++) {
        const [freq, amp, phase = 0] = modes[k];
        osc += amp * Math.sin(2 * Math.PI * freq * vtScale * t + phase);
      }
      click[i] = env * osc;
    }
    return click;
  };

  const applyRaisedCosineWindow = (buf, attackSec, releaseSec, expDecayTauSec = 0) => {
    const n = buf.length;
    const att = Math.max(1, Math.floor(attackSec * sampleRate));
    const rel = Math.max(1, Math.floor(releaseSec * sampleRate));
    for (let i = 0; i < n; i++) {
      let env = 1.0;
      if (i < att) {
        env = 0.5 * (1 - Math.cos((Math.PI * i) / att));
      }
      if (i >= n - rel) {
        const rem = n - 1 - i;
        env *= 0.5 * (1 - Math.cos((Math.PI * Math.max(0, rem)) / rel));
      }
      if (expDecayTauSec > 0) {
        env *= Math.exp(-(i / sampleRate) / expDecayTauSec);
      }
      buf[i] *= env;
    }
    return buf;
  };

  const peakNormalize = (buf, peak = 1.0) => {
    let m = 0;
    for (let i = 0; i < buf.length; i++) {
      const a = Math.abs(buf[i]);
      if (a > m) m = a;
    }
    if (m > 1e-9) {
      const scale = peak / m;
      for (let i = 0; i < buf.length; i++) buf[i] *= scale;
    }
    return buf;
  };

  const mixInto = (target, src, offsetSec = 0, weight = 1.0) => {
    const start = Math.max(0, Math.floor(offsetSec * sampleRate));
    for (let i = 0; i < src.length && start + i < target.length; i++) {
      target[start + i] += src[i] * weight;
    }
  };

  const renderStopRelease = (target, kind, releaseSec, aspirated = true) => {
    const aspScale = aspirated ? 1.0 : 0.62;
    const aspDur = aspirated ? 0.105 : 0.060;
    const aspLen = Math.floor(aspDur * sampleRate);

    if (kind === 't') {
      const click = makeReleaseClick(
        Math.floor(0.010 * sampleRate),
        [
          [3950, 0.74, 0.1],
          [5650, 0.50, 0.8],
          [2200, 0.34, 0.0]
        ],
        0.0020,
        0.36
      );
      peakNormalize(click, 0.66);
      mixInto(target, click, releaseSec, 1.0);

      const bLen = Math.floor((aspirated ? 0.032 : 0.022) * sampleRate);
      let bNoise = makeAeroNoise(bLen, 101, 0.10, 0.12);
      bNoise = biquadHighpass(bNoise, sampleRate, 2850 * vtScale);
      const bf1 = frontCavityResonator(bNoise, sampleRate, 4100 * vtScale, 3500 * vtScale, 620, 760);
      const bf2 = frontCavityResonator(bNoise, sampleRate, 5950 * vtScale, 5250 * vtScale, 980, 1150);
      const burst = new Float32Array(bLen);
      for (let i = 0; i < bLen; i++) burst[i] = 0.78 * bf1[i] + 0.54 * bf2[i];
      applyRaisedCosineWindow(burst, 0.0015, 0.014, 0.014);
      peakNormalize(burst, aspirated ? 0.68 : 0.56);
      mixInto(target, burst, releaseSec + 0.002, 1.0);

      const breathSrc = makeAeroNoise(aspLen, 102, 0.52, 0.14);
      const whisper = cascadeVocalTractWhisper(
        breathSrc,
        sampleRate,
        [
          [360, 540, 175, 155],
          [1920, 1540, 200, 185],
          [2920, 2540, 275, 255],
          [3950, 3600, 390, 375]
        ],
        vtScale
      );
      applyRaisedCosineWindow(whisper, 0.005, 0.036, aspirated ? 0.038 : 0.024);
      peakNormalize(whisper, 0.52 * aspScale);
      mixInto(target, whisper, releaseSec + 0.006, 1.0);
      return;
    }

    if (kind === 'k') {
      const click1 = makeReleaseClick(
        Math.floor(0.012 * sampleRate),
        [
          [1880, 0.82, 0.0],
          [2780, 0.58, 0.6],
          [3850, 0.24, 1.1]
        ],
        0.0024,
        0.34
      );
      peakNormalize(click1, 0.65);
      mixInto(target, click1, releaseSec, 1.0);

      const click2 = makeReleaseClick(
        Math.floor(0.009 * sampleRate),
        [
          [1820, 0.78, 0.3],
          [2700, 0.52, 0.9]
        ],
        0.0020,
        0.24
      );
      peakNormalize(click2, 0.36);
      mixInto(target, click2, releaseSec + 0.0055, 1.0);

      const bLen = Math.floor(0.030 * sampleRate);
      let bNoise = makeAeroNoise(bLen, 201, 0.22, 0.12);
      bNoise = biquadHighpass(bNoise, sampleRate, 1100 * vtScale);
      const bf = frontCavityResonator(
        frontCavityResonator(bNoise, sampleRate, 1920 * vtScale, 1760 * vtScale, 420, 480),
        sampleRate,
        1920 * vtScale,
        1760 * vtScale,
        480,
        520
      );
      applyRaisedCosineWindow(bf, 0.0015, 0.014, 0.014);
      peakNormalize(bf, 0.60);
      mixInto(target, bf, releaseSec + 0.0025, 1.0);

      const breathSrc = makeAeroNoise(aspLen + Math.floor(0.01 * sampleRate), 202, 0.55, 0.14);
      const whisper = cascadeVocalTractWhisper(
        breathSrc,
        sampleRate,
        [
          [330, 550, 170, 155],
          [1980, 1500, 190, 180],
          [2740, 2520, 265, 255],
          [3720, 3550, 385, 375]
        ],
        vtScale
      );
      applyRaisedCosineWindow(whisper, 0.006, 0.038, 0.040);
      peakNormalize(whisper, 0.52 * aspScale);
      mixInto(target, whisper, releaseSec + 0.008, 1.0);
      return;
    }

    const click = makeReleaseClick(
      Math.floor(0.012 * sampleRate),
      [
        [440, 0.85, 0.0],
        [1020, 0.54, 0.4],
        [2050, 0.24, 0.9]
      ],
      0.0025,
      0.46
    );
    peakNormalize(click, 0.68);
    mixInto(target, click, releaseSec, 1.0);

    const bLen = Math.floor((aspirated ? 0.022 : 0.016) * sampleRate);
    let bNoise = makeAeroNoise(bLen, 301, 0.42, 0.1);
    bNoise = biquadLowpass(biquadHighpass(bNoise, sampleRate, 260), sampleRate, 3400 * vtScale);
    applyRaisedCosineWindow(bNoise, 0.0015, 0.010, 0.010);
    peakNormalize(bNoise, aspirated ? 0.44 : 0.34);
    mixInto(target, bNoise, releaseSec + 0.0015, 1.0);

    const breathSrc = makeAeroNoise(aspLen, 302, 0.58, 0.14);
    const whisper = cascadeVocalTractWhisper(
      breathSrc,
      sampleRate,
      [
        [300, 540, 170, 155],
        [900, 1460, 190, 180],
        [2080, 2480, 270, 255],
        [3350, 3550, 385, 375]
      ],
      vtScale
    );
    applyRaisedCosineWindow(whisper, 0.005, 0.036, aspirated ? 0.036 : 0.022);
    peakNormalize(whisper, 0.52 * aspScale);
    mixInto(target, whisper, releaseSec + 0.005, 1.0);
  };

  const renderSibilantS = (lenSamples, endGlideFactor = 1.0) => {
    let src = makeAeroNoise(lenSamples, 401, 0.05, 0.16);
    src = biquadHighpass(biquadHighpass(src, sampleRate, 3950 * vtScale), sampleRate, 4150 * vtScale);

    const primaryStart = 5850 * vtScale;
    const primaryEnd = 5950 * vtScale * endGlideFactor;
    const secondaryStart = 7600 * vtScale;
    const secondaryEnd = 7400 * vtScale * Math.max(0.82, endGlideFactor);

    let band1 = frontCavityResonator(src, sampleRate, primaryStart, primaryEnd, 820, 900);
    band1 = frontCavityResonator(band1, sampleRate, primaryStart, primaryEnd, 920, 980);
    const band2 = frontCavityResonator(src, sampleRate, secondaryStart, secondaryEnd, 1250, 1350);

    let sum = new Float32Array(lenSamples);
    for (let i = 0; i < lenSamples; i++) {
      sum[i] = 0.82 * band1[i] + 0.58 * band2[i];
    }
    sum = biquadLowpass(sum, sampleRate, Math.min(sampleRate * 0.44, 9600));

    const breath = cascadeVocalTractWhisper(
      makeAeroNoise(lenSamples, 402, 0.55, 0.12),
      sampleRate,
      [
        [420, 420, 220],
        [1720, 1700, 240],
        [2720, 2700, 320],
        [3750, 3750, 420]
      ],
      vtScale
    );
    peakNormalize(sum, 1.0);
    peakNormalize(breath, 0.11);
    for (let i = 0; i < lenSamples; i++) sum[i] += breath[i];
    return sum;
  };

  const renderPostalveolarSh = (lenSamples, fGlideStart = 2480, fGlideEnd = 2400) => {
    let src = makeAeroNoise(lenSamples, 501, 0.15, 0.18);
    src = biquadHighpass(biquadHighpass(src, sampleRate, 1680 * vtScale), sampleRate, 1780 * vtScale);

    let fMain = frontCavityResonator(src, sampleRate, fGlideStart * vtScale, fGlideEnd * vtScale, 460, 440);
    fMain = frontCavityResonator(fMain, sampleRate, fGlideStart * vtScale, fGlideEnd * vtScale, 520, 500);

    let fUpper = frontCavityResonator(src, sampleRate, (fGlideStart + 860) * vtScale, (fGlideEnd + 840) * vtScale, 640, 620);
    fUpper = frontCavityResonator(fUpper, sampleRate, (fGlideStart + 860) * vtScale, (fGlideEnd + 840) * vtScale, 720, 700);

    let sum = new Float32Array(lenSamples);
    for (let i = 0; i < lenSamples; i++) {
      sum[i] = 1.0 * fMain[i] + 0.62 * fUpper[i];
    }
    sum = biquadLowpass(biquadLowpass(sum, sampleRate, 5600 * vtScale), sampleRate, 6200 * vtScale);

    const breath = cascadeVocalTractWhisper(
      makeAeroNoise(lenSamples, 502, 0.55, 0.14),
      sampleRate,
      [
        [430, 420, 200],
        [1780, 1740, 220],
        [2520, 2460, 290],
        [3450, 3400, 390]
      ],
      vtScale
    );
    peakNormalize(sum, 1.0);
    peakNormalize(breath, 0.16);
    for (let i = 0; i < lenSamples; i++) sum[i] += breath[i];
    return sum;
  };

  switch (phonemeId) {
    case 'sh': {
      const shBuf = renderPostalveolarSh(totalSamples, 2500, 2390);
      applyRaisedCosineWindow(shBuf, 0.075, 0.095, 0);
      mixInto(out, shBuf, 0, 1.0);
      break;
    }

    case 'ch': {
      const releaseSec = 0.024;
      const click = makeReleaseClick(
        Math.floor(0.010 * sampleRate),
        [
          [2820, 0.78, 0.0],
          [3820, 0.56, 0.5],
          [1950, 0.28, 1.0]
        ],
        0.0020,
        0.38
      );
      peakNormalize(click, 0.82);
      mixInto(out, click, releaseSec, 1.0);

      const fricLen = Math.floor(0.112 * sampleRate);
      const fric = renderPostalveolarSh(fricLen, 2920, 2380);
      applyRaisedCosineWindow(fric, 0.008, 0.042, 0.095);
      peakNormalize(fric, 0.92);
      mixInto(out, fric, releaseSec + 0.003, 1.0);

      const tailLen = Math.floor(0.068 * sampleRate);
      const tail = cascadeVocalTractWhisper(
        makeAeroNoise(tailLen, 601, 0.56, 0.12),
        sampleRate,
        [
          [380, 520, 185, 165],
          [2060, 1620, 210, 195],
          [2820, 2520, 280, 265],
          [3680, 3520, 390, 380]
        ],
        vtScale
      );
      applyRaisedCosineWindow(tail, 0.008, 0.032, 0.026);
      peakNormalize(tail, 0.24);
      mixInto(out, tail, releaseSec + 0.088, 1.0);
      break;
    }

    case 't': {
      renderStopRelease(out, 't', 0.022, true);
      break;
    }

    case 'k': {
      renderStopRelease(out, 'k', 0.022, true);
      break;
    }

    case 'p': {
      renderStopRelease(out, 'p', 0.022, true);
      break;
    }

    case 's': {
      const sBuf = renderSibilantS(totalSamples, 1.0);
      applyRaisedCosineWindow(sBuf, 0.055, 0.085, 0);
      mixInto(out, sBuf, 0, 1.0);
      break;
    }

    case 'f': {
      const breath = cascadeVocalTractWhisper(
        makeAeroNoise(totalSamples, 701, 0.52, 0.18),
        sampleRate,
        [
          [460, 470, 210],
          [1160, 1200, 240],
          [2360, 2380, 320],
          [3480, 3500, 420]
        ],
        vtScale
      );
      let diffuse = makeAeroNoise(totalSamples, 702, 0.18, 0.18);
      diffuse = biquadLowpass(biquadHighpass(diffuse, sampleRate, 1350 * vtScale), sampleRate, 7400);
      const lf1 = frontCavityResonator(diffuse, sampleRate, 1750 * vtScale, 1780 * vtScale, 900);
      const lf2 = frontCavityResonator(diffuse, sampleRate, 4800 * vtScale, 4850 * vtScale, 1800);

      peakNormalize(breath, 0.42);
      for (let i = 0; i < totalSamples; i++) {
        out[i] = breath[i] + 0.42 * lf1[i] + 0.48 * lf2[i] + 0.25 * diffuse[i];
      }
      applyRaisedCosineWindow(out, 0.058, 0.085, 0);
      break;
    }

    case 'th': {
      const breath = cascadeVocalTractWhisper(
        makeAeroNoise(totalSamples, 801, 0.50, 0.18),
        sampleRate,
        [
          [450, 460, 210],
          [1680, 1660, 240],
          [2680, 2660, 320],
          [3680, 3660, 420]
        ],
        vtScale
      );
      let diffuse = makeAeroNoise(totalSamples, 802, 0.12, 0.18);
      diffuse = biquadLowpass(biquadHighpass(diffuse, sampleRate, 2100 * vtScale), sampleRate, 8200);
      const df1 = frontCavityResonator(diffuse, sampleRate, 2750 * vtScale, 2750 * vtScale, 1100);
      const df2 = frontCavityResonator(diffuse, sampleRate, 5800 * vtScale, 5800 * vtScale, 2000);

      peakNormalize(breath, 0.40);
      for (let i = 0; i < totalSamples; i++) {
        out[i] = breath[i] + 0.36 * df1[i] + 0.50 * df2[i] + 0.28 * diffuse[i];
      }
      applyRaisedCosineWindow(out, 0.058, 0.085, 0);
      break;
    }

    case 'h': {
      const glottalSrc = makeAeroNoise(totalSamples, 901, 0.58, 0.16);
      const sigh = cascadeVocalTractWhisper(
        glottalSrc,
        sampleRate,
        [
          [610, 560, 155, 165],
          [1580, 1510, 185, 195],
          [2560, 2490, 265, 275],
          [3580, 3500, 380, 390]
        ],
        vtScale
      );
      applyRaisedCosineWindow(sigh, 0.036, 0.095, 0.26);
      mixInto(out, sigh, 0, 1.0);
      break;
    }

    case 'sp': {
      const sLen = Math.floor(0.170 * sampleRate);
      const sPart = renderSibilantS(sLen, 0.80);
      applyRaisedCosineWindow(sPart, 0.042, 0.022, 0);
      peakNormalize(sPart, 0.76);
      mixInto(out, sPart, 0, 1.0);

      renderStopRelease(out, 'p', 0.212, false);
      break;
    }

    case 'st': {
      const sLen = Math.floor(0.170 * sampleRate);
      const sPart = renderSibilantS(sLen, 0.92);
      applyRaisedCosineWindow(sPart, 0.042, 0.020, 0);
      peakNormalize(sPart, 0.76);
      mixInto(out, sPart, 0, 1.0);

      renderStopRelease(out, 't', 0.212, false);
      break;
    }

    default:
      break;
  }

  const desiredPeak = targetPeaks[phonemeId] || 0.85;
  peakNormalize(out, desiredPeak);

  const guard = Math.min(Math.floor(0.002 * sampleRate), Math.floor(totalSamples / 8));
  for (let i = 0; i < guard; i++) {
    const w = 0.5 * (1 - Math.cos((Math.PI * i) / guard));
    out[i] *= w;
    out[totalSamples - 1 - i] *= w;
  }

  return out;
}

export class SoundController {
  constructor({ fetchImpl = null, baseUrl = '' } = {}) {
    this.muted = false;
    this.speechRate = 0.84;
    this.voiceGender = this._loadSavedGender();
    this.preferredVoice = null;
    this.matchedNativeGender = false;
    this.audioCtx = null;
    this.phonemeBufferCache = new Map();

    // Neural Azure TTS client-side caches (raw MP3 bytes + decoded Web Audio buffers)
    this.fetchImpl =
      fetchImpl || (typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null);
    this.baseUrl = baseUrl;
    this.ttsBytesCache = new Map();
    this.ttsBytesInFlight = new Map();
    this.ttsAudioBufferCache = new Map();
    this._ttsStatusPromise = null;
    this._ttsServerEnabled = null;
    this._activeNeuralSource = null;
    this._activeNeuralResolve = null;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this._pickVoice();
      window.speechSynthesis.onvoiceschanged = () => this._pickVoice();
    }
  }

  _loadSavedGender() {
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem(VOICE_STORAGE_KEY);
        if (saved === 'male' || saved === 'female') return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return 'female';
  }

  _pickVoice() {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    const voices = window.speechSynthesis.getVoices();
    const { voice, matchedNativeGender } = selectBestVoiceForGender(voices, this.voiceGender);
    this.preferredVoice = voice;
    this.matchedNativeGender = matchedNativeGender;
  }

  getVoiceGender() {
    return this.voiceGender;
  }

  setVoiceGender(gender) {
    if (gender !== 'female' && gender !== 'male') return this.voiceGender;
    this.voiceGender = gender;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(VOICE_STORAGE_KEY, gender);
      }
    } catch {
      // Ignore storage errors
    }
    this._pickVoice();
    return this.voiceGender;
  }

  _resolvePitch(pitchOffset = 0) {
    if (this.voiceGender === 'male') {
      const baseMale = this.matchedNativeGender ? 0.92 : 0.72;
      return Math.max(0.5, Math.min(1.6, baseMale + pitchOffset * 0.5));
    }
    const baseFemale = this.matchedNativeGender ? 1.12 : 1.24;
    return Math.max(0.6, Math.min(1.8, baseFemale + pitchOffset));
  }

  _ensureAudioCtx() {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!this.audioCtx) {
      this.audioCtx = new AudioContextClass();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  stopSpeech() {
    if (this._activeNeuralSource) {
      const src = this._activeNeuralSource;
      const done = this._activeNeuralResolve;
      this._activeNeuralSource = null;
      this._activeNeuralResolve = null;
      try {
        src.onended = null;
        src.stop();
      } catch {
        // Ignore already stopped source
      }
      if (done) done();
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }

  async _isNeuralTtsAvailable() {
    if (this._ttsServerEnabled !== null) return this._ttsServerEnabled;
    if (!this.fetchImpl || (typeof window === 'undefined' && !this.baseUrl)) {
      this._ttsServerEnabled = false;
      return false;
    }
    if (!this._ttsStatusPromise) {
      this._ttsStatusPromise = this.fetchImpl(`${this.baseUrl}/api/tts/status`, {
        cache: 'no-store'
      })
        .then(async (resp) => {
          if (!resp.ok) return false;
          const data = await resp.json();
          return Boolean(data && data.enabled);
        })
        .catch(() => false)
        .then((enabled) => {
          this._ttsServerEnabled = enabled;
          return enabled;
        });
    }
    return this._ttsStatusPromise;
  }

  async fetchNeuralTtsBytes({ mode = 'text', phonemeId = '', text = '', gender = this.voiceGender } = {}) {
    const enabled = await this._isNeuralTtsAvailable();
    if (!enabled || !this.fetchImpl) return null;

    const spec = canonicalizeTtsSpec({ mode, phonemeId, text, gender });
    const memKey = spec.cacheIdentity;

    if (this.ttsBytesCache.has(memKey)) {
      return this.ttsBytesCache.get(memKey);
    }
    if (this.ttsBytesInFlight.has(memKey)) {
      return this.ttsBytesInFlight.get(memKey);
    }

    const reqPromise = (async () => {
      try {
        let resp;
        if (spec.text.length <= 180) {
          const qs = new URLSearchParams({
            mode: spec.mode,
            gender: spec.gender
          });
          if (spec.phonemeId) qs.set('id', spec.phonemeId);
          if (spec.text) qs.set('text', spec.text);
          resp = await this.fetchImpl(`${this.baseUrl}/api/tts?${qs.toString()}`);
        } else {
          resp = await this.fetchImpl(`${this.baseUrl}/api/tts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              mode: spec.mode,
              phonemeId: spec.phonemeId,
              text: spec.text,
              gender: spec.gender
            })
          });
        }
        if (!resp.ok) return null;
        const arrayBuf = await resp.arrayBuffer();
        if (!arrayBuf || arrayBuf.byteLength === 0) return null;
        this.ttsBytesCache.set(memKey, arrayBuf);
        return arrayBuf;
      } catch {
        return null;
      } finally {
        this.ttsBytesInFlight.delete(memKey);
      }
    })();

    this.ttsBytesInFlight.set(memKey, reqPromise);
    return reqPromise;
  }

  _trimSilenceFromBuffer(ctx, buffer, { leadSec = 0.02, tailSec = 0.075 } = {}) {
    try {
      if (!buffer || buffer.numberOfChannels < 1 || typeof ctx.createBuffer !== 'function') {
        return buffer;
      }
      const data = buffer.getChannelData(0);
      const sr = buffer.sampleRate;
      const threshold = 0.0018;
      let start = 0;
      while (start < data.length && Math.abs(data[start]) < threshold) start++;
      let end = data.length - 1;
      while (end > start && Math.abs(data[end]) < threshold) end--;
      if (start >= end) return buffer;

      const padLead = Math.floor(leadSec * sr);
      const padTail = Math.floor(tailSec * sr);
      const sliceStart = Math.max(0, start - padLead);
      const sliceEnd = Math.min(data.length, end + padTail);
      if (sliceStart === 0 && sliceEnd === data.length) return buffer;

      const trimmed = ctx.createBuffer(buffer.numberOfChannels, sliceEnd - sliceStart, sr);
      for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
        trimmed.getChannelData(ch).set(buffer.getChannelData(ch).subarray(sliceStart, sliceEnd));
      }
      return trimmed;
    } catch {
      return buffer;
    }
  }

  _mergeClusterBuffers(ctx, bufA, bufB) {
    if (!bufA || !bufB || typeof ctx.createBuffer !== 'function') return null;
    const trimA = this._trimSilenceFromBuffer(ctx, bufA, { leadSec: 0.018, tailSec: 0.006 });
    const trimB = this._trimSilenceFromBuffer(ctx, bufB, { leadSec: 0.004, tailSec: 0.065 });
    const sr = ctx.sampleRate;
    const overlap = Math.min(
      Math.floor(0.026 * sr),
      Math.floor(trimA.length * 0.25),
      Math.floor(trimB.length * 0.25)
    );
    const totalLen = Math.max(1, trimA.length + trimB.length - overlap);
    const merged = ctx.createBuffer(1, totalLen, sr);
    const out = merged.getChannelData(0);
    const chA = trimA.getChannelData(0);
    const chB = trimB.getChannelData(0);

    out.set(chA, 0);
    const offsetB = trimA.length - overlap;
    for (let i = 0; i < chB.length; i++) {
      let wA = 1.0;
      let wB = 1.0;
      if (i < overlap && overlap > 1) {
        const u = i / (overlap - 1);
        wA = Math.cos(u * Math.PI * 0.5);
        wB = Math.sin(u * Math.PI * 0.5);
        out[offsetB + i] = out[offsetB + i] * wA + chB[i] * wB;
      } else {
        out[offsetB + i] += chB[i];
      }
    }

    let maxAbs = 0;
    for (let i = 0; i < out.length; i++) {
      const a = Math.abs(out[i]);
      if (a > maxAbs) maxAbs = a;
    }
    if (maxAbs > 0.94) {
      const sc = 0.9 / maxAbs;
      for (let i = 0; i < out.length; i++) out[i] *= sc;
    }
    return merged;
  }

  async _getDecodedNeuralBuffer(ctx, req) {
    const gender = req.gender || this.voiceGender;
    const spec = canonicalizeTtsSpec({ ...req, gender });
    const clusterKeyCandidate =
      spec.mode === 'phoneme' || spec.mode === 'part'
        ? spec.phonemeId || spec.text.toLowerCase()
        : '';
    const clusterParts = NEURAL_CLUSTER_COMPONENTS[clusterKeyCandidate];

    if (clusterParts && typeof ctx.createBuffer === 'function') {
      const clusterBufKey = `${ctx.sampleRate}|cluster|${gender}|${clusterKeyCandidate}`;
      if (this.ttsAudioBufferCache.has(clusterBufKey)) {
        return this.ttsAudioBufferCache.get(clusterBufKey);
      }
      const [firstId, secondId] = clusterParts;
      const [bufA, bufB] = await Promise.all([
        this._getDecodedNeuralBuffer(ctx, { mode: 'phoneme', phonemeId: firstId, text: firstId, gender }),
        this._getDecodedNeuralBuffer(ctx, { mode: 'phoneme', phonemeId: secondId, text: secondId, gender })
      ]);
      const merged = this._mergeClusterBuffers(ctx, bufA, bufB);
      if (merged) {
        this.ttsAudioBufferCache.set(clusterBufKey, merged);
        return merged;
      }
    }

    const bufKey = `${ctx.sampleRate}|${spec.cacheIdentity}`;
    if (this.ttsAudioBufferCache.has(bufKey)) {
      return this.ttsAudioBufferCache.get(bufKey);
    }

    const bytes = await this.fetchNeuralTtsBytes(spec);
    if (!bytes) return null;

    try {
      // Slice a copy because decodeAudioData detaches the passed ArrayBuffer in browsers
      const rawDecoded = await ctx.decodeAudioData(bytes.slice(0));
      const decoded = this._trimSilenceFromBuffer(ctx, rawDecoded);
      this.ttsAudioBufferCache.set(bufKey, decoded);
      return decoded;
    } catch {
      return null;
    }
  }

  async _playNeuralRequest(req, { cancelPrevious = false } = {}) {
    if (this.muted) return true;
    const ctx = this._ensureAudioCtx();
    if (!ctx) return false;

    if (cancelPrevious) {
      this.stopSpeech();
    }

    const audioBuffer = await this._getDecodedNeuralBuffer(ctx, req);
    if (!audioBuffer) return false;
    if (this.muted) return true;

    return new Promise((resolve) => {
      const src = ctx.createBufferSource();
      src.buffer = audioBuffer;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(1.0, ctx.currentTime);
      src.connect(gain);
      gain.connect(ctx.destination);

      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (this._activeNeuralSource === src) {
          this._activeNeuralSource = null;
          this._activeNeuralResolve = null;
        }
        resolve(true);
      };

      this._activeNeuralSource = src;
      this._activeNeuralResolve = finish;
      src.onended = finish;
      src.start(0);
    });
  }

  /**
   * Prefetches and caches neural audio for a word and all its phonic pods in parallel
   * so clicking any sound pod plays instantaneously with zero network delay.
   */
  prefetchWordAndParts(fullWordTts, parts = []) {
    if (this.muted) return Promise.resolve();
    const gender = this.voiceGender;
    const jobs = [];
    if (fullWordTts) {
      jobs.push(this.fetchNeuralTtsBytes({ mode: 'text', text: fullWordTts, gender }));
    }
    for (const part of parts || []) {
      if (!part) continue;
      const clusterKey = part.phoneme || (part.tts || part.text || '').toLowerCase();
      const clusterParts = NEURAL_CLUSTER_COMPONENTS[clusterKey];
      if (clusterParts) {
        jobs.push(
          this.fetchNeuralTtsBytes({ mode: 'phoneme', phonemeId: clusterParts[0], text: clusterParts[0], gender }),
          this.fetchNeuralTtsBytes({ mode: 'phoneme', phonemeId: clusterParts[1], text: clusterParts[1], gender })
        );
      } else {
        jobs.push(
          this.fetchNeuralTtsBytes({
            mode: part.phoneme ? 'phoneme' : 'part',
            phonemeId: part.phoneme || '',
            text: part.tts || part.text || '',
            gender
          })
        );
      }
    }
    return Promise.all(jobs).catch(() => {});
  }

  prefetchCard(card) {
    if (!card) return Promise.resolve();
    return this.prefetchWordAndParts(card.wordTts || card.word, card.parts || []);
  }

  _getPhonemeBuffer(ctx, phonemeId) {
    const key = `${ctx.sampleRate}:${this.voiceGender}:${phonemeId}`;
    if (this.phonemeBufferCache.has(key)) {
      return this.phonemeBufferCache.get(key);
    }
    const samples = synthesizeRealisticPhonemeSamples(phonemeId, ctx.sampleRate, this.voiceGender);
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.getChannelData(0).set(samples);
    this.phonemeBufferCache.set(key, buffer);
    return buffer;
  }

  _playKlattPhoneme(phonemeId) {
    const ctx = this._ensureAudioCtx();
    if (!ctx) return Promise.resolve();

    const buffer = this._getPhonemeBuffer(ctx, phonemeId);
    return new Promise((resolve) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(1.0, ctx.currentTime);

      src.connect(gain);
      gain.connect(ctx.destination);
      src.onended = () => resolve();
      src.start(0);
    });
  }

  async playPurePhoneme(phonemeId, { cancelPrevious = false } = {}) {
    if (this.muted) return;
    const playedNeural = await this._playNeuralRequest(
      { mode: 'phoneme', phonemeId, text: phonemeId, gender: this.voiceGender },
      { cancelPrevious }
    );
    if (playedNeural) return;
    await this._playKlattPhoneme(phonemeId);
  }

  async speakPart(part, options = {}) {
    if (!part || this.muted) return;
    const cancelPrevious = options.cancelPrevious !== false;

    const playedNeural = await this._playNeuralRequest(
      {
        mode: part.phoneme ? 'phoneme' : 'part',
        phonemeId: part.phoneme || '',
        text: part.tts || part.text || '',
        gender: this.voiceGender
      },
      { cancelPrevious }
    );
    if (playedNeural) return;

    if (part.phoneme) {
      if (cancelPrevious) this.stopSpeech();
      await this._playKlattPhoneme(part.phoneme);
      return;
    }
    await this._speakBrowserWebSpeech(part.tts, options);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopSpeech();
    }
    return this.muted;
  }

  _speakBrowserWebSpeech(text, { rate = this.speechRate, pitchOffset = 0, cancelPrevious = true } = {}) {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return Promise.resolve();
    }

    if (!this.preferredVoice) {
      this._pickVoice();
    }

    return new Promise((resolve) => {
      try {
        if (cancelPrevious) {
          window.speechSynthesis.cancel();
        }
        const utterance = new SpeechSynthesisUtterance(text);
        if (this.preferredVoice) {
          utterance.voice = this.preferredVoice;
          utterance.lang = this.preferredVoice.lang || 'en-US';
        } else {
          utterance.lang = 'en-US';
        }
        utterance.rate = rate;
        utterance.pitch = this._resolvePitch(pitchOffset);

        let settled = false;
        const finish = () => {
          if (!settled) {
            settled = true;
            resolve();
          }
        };

        const estMs = Math.max(900, text.length * 110);
        const timer = setTimeout(finish, estMs);

        utterance.onend = () => {
          clearTimeout(timer);
          finish();
        };
        utterance.onerror = () => {
          clearTimeout(timer);
          finish();
        };

        window.speechSynthesis.speak(utterance);
      } catch {
        resolve();
      }
    });
  }

  async speak(text, { rate = this.speechRate, pitchOffset = 0, cancelPrevious = true } = {}) {
    if (!text || this.muted) return;
    const playedNeural = await this._playNeuralRequest(
      { mode: 'text', text, gender: this.voiceGender },
      { cancelPrevious }
    );
    if (playedNeural) return;
    await this._speakBrowserWebSpeech(text, { rate, pitchOffset, cancelPrevious });
  }

  /**
   * 1. Sounds the word in full first, then sounds each of its phonetic groups in order!
   */
  async speakWordThenGroups(fullWordTts, parts, onGroupHighlight, rate = 0.84) {
    this.stopSpeech();
    this.prefetchWordAndParts(fullWordTts, parts);

    if (onGroupHighlight) onGroupHighlight('full');
    this.playPop(540);
    await this.speak(fullWordTts, { rate, pitchOffset: 0.04, cancelPrevious: true });
    await new Promise((r) => setTimeout(r, 240));

    for (let i = 0; i < parts.length; i++) {
      if (onGroupHighlight) onGroupHighlight(i);
      if (!parts[i].phoneme) {
        this.playPop(460 + i * 70);
      }
      await this.speakPart(parts[i], { rate: Math.max(0.76, rate - 0.04), pitchOffset: 0.02, cancelPrevious: false });
      await new Promise((r) => setTimeout(r, parts[i].phoneme ? 130 : 185));
    }

    if (onGroupHighlight) onGroupHighlight(null);
  }

  async speakBlendSequence(parts, fullWordTts, onStepHighlight) {
    this.stopSpeech();
    this.prefetchWordAndParts(fullWordTts, parts);

    for (let i = 0; i < parts.length; i++) {
      if (onStepHighlight) onStepHighlight(i);
      if (!parts[i].phoneme) {
        this.playPop(500 + i * 95);
      }
      await this.speakPart(parts[i], { rate: 0.82, pitchOffset: 0.04, cancelPrevious: false });
      await new Promise((r) => setTimeout(r, parts[i].phoneme ? 95 : 165));
    }

    if (onStepHighlight) onStepHighlight('full');
    this.playSuccessChime();
    await this.speak(fullWordTts, { rate: 0.88, pitchOffset: 0.08, cancelPrevious: false });
  }

  playPop(freq = 560) {
    const ctx = this._ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.35, now + 0.09);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playBigPop() {
    const ctx = this._ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = 'sine';
    popOsc.frequency.setValueAtTime(260, now);
    popOsc.frequency.exponentialRampToValueAtTime(960, now + 0.055);
    popOsc.frequency.exponentialRampToValueAtTime(410, now + 0.12);
    popGain.gain.setValueAtTime(0.32, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    popOsc.connect(popGain);
    popGain.connect(ctx.destination);
    popOsc.start(now);
    popOsc.stop(now + 0.14);

    const zingOsc = ctx.createOscillator();
    const zingGain = ctx.createGain();
    zingOsc.type = 'triangle';
    zingOsc.frequency.setValueAtTime(784, now + 0.05);
    zingOsc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.18);
    zingGain.gain.setValueAtTime(0.2, now + 0.05);
    zingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    zingOsc.connect(zingGain);
    zingGain.connect(ctx.destination);
    zingOsc.start(now + 0.05);
    zingOsc.stop(now + 0.23);
  }

  playGentleTryAgain() {
    const ctx = this._ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.linearRampToValueAtTime(235, now + 0.18);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playSuccessChime() {
    const ctx = this._ensureAudioCtx();
    if (!ctx) return;
    const notes = [440, 523.25, 659.25, 880];
    notes.forEach((freq, idx) => {
      const start = ctx.currentTime + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  /**
   * Plays a slow, elongated heavy gothic wooden door creak + iron latch clunk + crypt echo
   * when clicking "Enter Monster High!".
   */
  playCreakingDoorOpen() {
    const ctx = this._ensureAudioCtx();
    if (!ctx) return Promise.resolve();

    const samples = synthesizeCreakingDoorSamples(ctx.sampleRate);
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.getChannelData(0).set(samples);

    return new Promise((resolve) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(1.0, ctx.currentTime);
      src.connect(gain);
      gain.connect(ctx.destination);
      src.onended = () => resolve();
      src.start(0);
    });
  }

  /**
   * Synthesizes a louder lightning crack + deep rolling thunder rumble for the scary Home Page.
   */
  playThunderStrike() {
    const ctx = this._ensureAudioCtx();
    if (!ctx) return;

    const dur = 2.35;
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const ch = buf.getChannelData(0);

    let seed = (Date.now() ^ 0x5bd1e995) >>> 0;
    const rand = () => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return ((seed >>> 0) / 2147483648) - 1;
    };

    let lp1 = 0;
    let lp2 = 0;
    let midLp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / ctx.sampleRate;
      const white = rand();
      // Deep + low-mid rolling thunder filters so laptop/tablet speakers project clearly
      lp1 += 0.026 * (white - lp1);
      lp2 += 0.017 * (lp1 - lp2);
      midLp += 0.085 * (white - midLp);
      const swell =
        (t < 0.06 ? t / 0.06 : 1.0) *
        Math.exp(-t / 0.85) *
        (0.74 + 0.26 * Math.sin(2 * Math.PI * 3.2 * t));
      // Sharp initial lightning crackle + secondary snap
      const crack = t < 0.16 ? white * Math.exp(-t / 0.038) * 0.48 : 0;
      const midRumble = (midLp - lp1) * Math.exp(-t / 0.55) * 0.65;
      ch[i] = Math.max(-0.98, Math.min(0.98, lp2 * swell * 2.8 + midRumble + crack));
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.84, ctx.currentTime);
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(0);
  }

  /**
   * Starts the louder eerie ominous haunted mansion drone + howling wind + periodic thunder/lightning!
   */
  startHomeOminousAmbience(onLightningStrike = null) {
    this.stopHomeOminousAmbience();
    if (this.muted || typeof window === 'undefined') return false;

    const ctx = this._ensureAudioCtx();
    if (!ctx) return false;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(0.38, ctx.currentTime + 0.85);
    masterGain.connect(ctx.destination);

    // Ominous gothic minor/tritone chord oscillators (D1, F1, Ab1, A1 + D2 octave presence)
    const lpFilter = ctx.createBiquadFilter();
    lpFilter.type = 'lowpass';
    lpFilter.frequency.setValueAtTime(320, ctx.currentTime);
    lpFilter.Q.setValueAtTime(2.5, ctx.currentTime);
    lpFilter.connect(masterGain);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.28, ctx.currentTime);
    lfoGain.gain.setValueAtTime(110, ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(lpFilter.frequency);
    lfo.start();

    const oscs = [55.0, 65.41, 77.78, 110.0, 146.83].map((freq, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(freq, ctx.currentTime);
      o.detune.setValueAtTime((idx - 2) * 7, ctx.currentTime);
      g.gain.setValueAtTime(idx === 4 ? 0.2 : idx === 2 ? 0.26 : 0.34, ctx.currentTime);
      o.connect(g);
      g.connect(lpFilter);
      o.start();
      return o;
    });

    // Eerie howling midnight wind loop (low gust + high spectral whistle)
    const windLen = ctx.sampleRate * 3;
    const windBuf = ctx.createBuffer(1, windLen, ctx.sampleRate);
    const wData = windBuf.getChannelData(0);
    let ws = 0x13579bdf;
    for (let i = 0; i < windLen; i++) {
      ws ^= ws << 13;
      ws ^= ws >>> 17;
      ws ^= ws << 5;
      const env = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / windLen);
      wData[i] = (((ws >>> 0) / 2147483648) - 1) * (0.48 + 0.52 * env);
    }
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = windBuf;
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(380, ctx.currentTime);
    windFilter.Q.setValueAtTime(4.0, ctx.currentTime);
    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.48, ctx.currentTime);
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);

    const whistleFilter = ctx.createBiquadFilter();
    whistleFilter.type = 'bandpass';
    whistleFilter.frequency.setValueAtTime(790, ctx.currentTime);
    whistleFilter.Q.setValueAtTime(6.8, ctx.currentTime);
    const whistleGain = ctx.createGain();
    whistleGain.gain.setValueAtTime(0.22, ctx.currentTime);
    windSrc.connect(whistleFilter);
    whistleFilter.connect(whistleGain);
    whistleGain.connect(masterGain);

    windSrc.start();

    const triggerLightningAndThunder = () => {
      if (!this._homeAmbience || this.muted) return;
      if (onLightningStrike) onLightningStrike();
      this.playThunderStrike();
    };

    const initialTimer = setTimeout(triggerLightningAndThunder, 350);
    const intervalTimer = setInterval(triggerLightningAndThunder, 6200);

    this._homeAmbience = {
      ctx,
      masterGain,
      lfo,
      oscs,
      windSrc,
      initialTimer,
      intervalTimer
    };
    return ctx.state === 'running';
  }

  stopHomeOminousAmbience() {
    if (!this._homeAmbience) return;
    const amb = this._homeAmbience;
    this._homeAmbience = null;
    clearTimeout(amb.initialTimer);
    clearInterval(amb.intervalTimer);
    try {
      const now = amb.ctx.currentTime;
      amb.masterGain.gain.cancelScheduledValues(now);
      amb.masterGain.gain.setValueAtTime(amb.masterGain.gain.value, now);
      amb.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.18);
      setTimeout(() => {
        try {
          amb.lfo.stop();
          amb.windSrc.stop();
          amb.oscs.forEach((o) => o.stop());
          amb.masterGain.disconnect();
        } catch {
          // Ignore already stopped nodes
        }
      }, 220);
    } catch {
      // Ignore audio teardown errors
    }
  }
}

/**
 * Slow, elongated (~2.85s) procedural heavy gothic wooden door creak + iron latch unbolt + echoing crypt boom!
 */
export function synthesizeCreakingDoorSamples(sampleRate = 44100) {
  const dur = 2.85;
  const total = Math.floor(sampleRate * dur);
  const rawCreak = new Float32Array(total);
  const out = new Float32Array(total);

  // 1. Heavy iron latch unbolting clunk at t = 0.02s..0.11s
  const latchStart = Math.floor(0.02 * sampleRate);
  const latchLen = Math.floor(0.09 * sampleRate);
  for (let i = 0; i < latchLen && latchStart + i < total; i++) {
    const t = i / sampleRate;
    const env = Math.exp(-t / 0.015);
    out[latchStart + i] +=
      env *
      0.62 *
      (0.8 * Math.sin(2 * Math.PI * 340 * t) +
        0.65 * Math.sin(2 * Math.PI * 980 * t) +
        0.42 * Math.sin(2 * Math.PI * 1940 * t));
  }

  // 2. Slow, elongated two-stage stick-slip oak & rusty hinge groan (t = 0.14s..2.52s)
  let phase = 0;
  const creakStart = Math.floor(0.14 * sampleRate);
  const creakEnd = Math.floor(2.52 * sampleRate);
  for (let i = creakStart; i < creakEnd && i < total; i++) {
    const u = (i - creakStart) / (creakEnd - creakStart);
    // Slow agonizing stick-slip curve with a realistic heavy-hinge catch dip mid-swing (u ~ 0.46)
    const catchDip = 1 - 0.52 * Math.exp(-Math.pow((u - 0.46) / 0.09, 2));
    const baseRate =
      (15 +
        31 * Math.sin(Math.PI * Math.pow(u, 0.82)) +
        11 * Math.sin(2 * Math.PI * 1.85 * u) +
        4.5 * Math.sin(2 * Math.PI * 7.2 * u)) *
      catchDip;
    phase += Math.max(8, baseRate) / sampleRate;
    if (phase >= 1) phase -= Math.floor(phase);

    // Rich stick-slip impulse train
    const impulse = Math.exp(-phase * 15.5) - 0.11;
    const fadeIn = Math.sin(Math.PI * Math.min(1, u / 0.1) * 0.5);
    const fadeOut = u > 0.86 ? Math.cos(((u - 0.86) / 0.14) * Math.PI * 0.5) : 1.0;
    const swell = 0.82 + 0.18 * Math.sin(Math.PI * u);
    rawCreak[i] = impulse * fadeIn * fadeOut * swell;
  }

  // Filter stick-slip impulses through deep ancient oak & rusty iron resonances
  const woodChestLow = frontCavityResonator(rawCreak, sampleRate, 295, 360, 78, 92);
  const woodBodyMid = frontCavityResonator(rawCreak, sampleRate, 740, 960, 120, 145);
  const ironHingeWhine = frontCavityResonator(rawCreak, sampleRate, 1520, 1890, 190, 230);
  const metallicScrape = frontCavityResonator(rawCreak, sampleRate, 2650, 3020, 340, 380);

  for (let i = 0; i < total; i++) {
    out[i] +=
      1.05 * woodChestLow[i] +
      0.82 * woodBodyMid[i] +
      0.44 * ironHingeWhine[i] +
      0.16 * metallicScrape[i];
  }

  // 3. Heavy oak doorstop stone thud at t = 2.46s..2.85s
  const thudStart = Math.floor(2.46 * sampleRate);
  for (let i = thudStart; i < total; i++) {
    const t = (i - thudStart) / sampleRate;
    const freq = 70 * Math.exp(-t * 4.0) + 30;
    const env = Math.exp(-t / 0.095);
    out[i] += 0.65 * env * Math.sin(2 * Math.PI * freq * t);
  }

  // Subtle haunted foyer slapback echo (88ms delay)
  const echoDelay = Math.floor(0.088 * sampleRate);
  for (let i = total - 1; i >= echoDelay; i--) {
    out[i] += 0.22 * out[i - echoDelay];
  }

  let peak = 0;
  for (let i = 0; i < total; i++) {
    const a = Math.abs(out[i]);
    if (a > peak) peak = a;
  }
  if (peak > 1e-6) {
    const sc = 0.94 / peak;
    for (let i = 0; i < total; i++) out[i] *= sc;
  }
  return out;
}

export const sound = new SoundController();
