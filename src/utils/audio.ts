import {gameAudio} from '../../utils/helper';

// ============================================================================
// SYNTHESIZED DRONE AUDIO CUES (BUILT ON SHARED `gameAudio` ENGINE)
// Respects global Settings SFX mute & volume automatically via `gameAudio`.
// ============================================================================

export type DroneSfxFamily =
  | 'combat'
  | 'light_combat'
  | 'heavy_combat'
  | 'defense'
  | 'repair'
  | 'mender'
  | 'ion'
  | 'scout'
  | 'hacking'
  | 'salvage'
  | 'mining'
  | 'stealth';

export function getDroneSfxFamily(droneId: string): DroneSfxFamily {
  switch (droneId) {
    case 'light_combat_drone':
      return 'light_combat';
    case 'heavy_combat_drone':
      return 'heavy_combat';
    case 'combat_drone':
      return 'combat';
    case 'defense_drone':
      return 'defense';
    case 'repair_drone':
      return 'repair';
    case 'mender_drone':
      return 'mender';
    case 'ion_drone':
      return 'ion';
    case 'scout_drone':
      return 'scout';
    case 'hacking_drone':
      return 'hacking';
    case 'salvage_drone':
      return 'salvage';
    case 'mining_drone':
      return 'mining';
    case 'stealth_drone':
      return 'stealth';
    default:
      return 'combat';
  }
}

/**
 * Pneumatic bay release + rising thruster sweep when launching a drone.
 */
export function playDroneLaunchSfx(droneId?: string): void {
  if (gameAudio.getMuteState()) return;
  const fam = droneId ? getDroneSfxFamily(droneId) : 'combat';
  const base =
    fam === 'heavy_combat'
      ? 220
      : fam === 'stealth'
        ? 340
        : fam === 'scout' || fam === 'hacking'
          ? 420
          : 300;
  gameAudio.playTone({
    type: 'triangle',
    freq: base,
    freqTo: base * 2.15,
    dur: 0.16,
    gain: 0.085,
  });
  window.setTimeout(() => {
    if (gameAudio.getMuteState()) return;
    gameAudio.playTone({
      type: 'sine',
      freq: base * 2.2,
      freqTo: base * 2.6,
      dur: 0.09,
      gain: 0.06,
    });
  }, 85);
}

/**
 * Distinct synthesized fire/activation timbre per drone family.
 */
export function playDroneFireSfx(droneId: string): void {
  if (gameAudio.getMuteState()) return;
  const fam = getDroneSfxFamily(droneId);

  switch (fam) {
    case 'light_combat':
      gameAudio.playTone({
        type: 'sawtooth',
        freq: 1450,
        freqTo: 360,
        dur: 0.11,
        gain: 0.075,
      });
      break;

    case 'combat':
      gameAudio.playTone({
        type: 'sawtooth',
        freq: 1120,
        freqTo: 240,
        dur: 0.15,
        gain: 0.085,
      });
      break;

    case 'heavy_combat':
      gameAudio.playTone({
        type: 'sawtooth',
        freq: 680,
        freqTo: 120,
        dur: 0.19,
        gain: 0.1,
      });
      window.setTimeout(() => {
        if (gameAudio.getMuteState()) return;
        gameAudio.playTone({
          type: 'square',
          freq: 520,
          freqTo: 95,
          dur: 0.17,
          gain: 0.085,
        });
      }, 65);
      break;

    case 'defense':
      gameAudio.playTone({
        type: 'triangle',
        freq: 920,
        freqTo: 1580,
        dur: 0.1,
        gain: 0.08,
      });
      window.setTimeout(() => {
        if (gameAudio.getMuteState()) return;
        gameAudio.playTone({
          type: 'sine',
          freq: 1320,
          freqTo: 660,
          dur: 0.09,
          gain: 0.06,
        });
      }, 55);
      break;

    case 'ion':
      gameAudio.playTone({
        type: 'sawtooth',
        freq: 410,
        freqTo: 185,
        dur: 0.16,
        gain: 0.08,
      });
      window.setTimeout(() => {
        if (gameAudio.getMuteState()) return;
        gameAudio.playTone({
          type: 'square',
          freq: 620,
          freqTo: 240,
          dur: 0.14,
          gain: 0.065,
        });
      }, 45);
      break;

    case 'repair':
    case 'mender': {
      const notes =
        fam === 'mender' ? [523.25, 659.25, 880] : [440, 587.33, 783.99];
      notes.forEach((f, idx) => {
        window.setTimeout(() => {
          if (gameAudio.getMuteState()) return;
          gameAudio.playTone({
            type: 'sine',
            freq: f,
            freqTo: f * 1.03,
            dur: 0.16,
            gain: 0.065,
          });
        }, idx * 55);
      });
      break;
    }

    case 'scout':
      gameAudio.playTone({
        type: 'sine',
        freq: 760,
        freqTo: 1140,
        dur: 0.18,
        gain: 0.075,
      });
      window.setTimeout(() => {
        if (gameAudio.getMuteState()) return;
        gameAudio.playTone({
          type: 'sine',
          freq: 1140,
          freqTo: 1180,
          dur: 0.22,
          gain: 0.055,
        });
      }, 110);
      break;

    case 'hacking': {
      const chirps = [980, 1340, 1120, 1560];
      chirps.forEach((f, idx) => {
        window.setTimeout(() => {
          if (gameAudio.getMuteState()) return;
          gameAudio.playTone({
            type: 'square',
            freq: f,
            dur: 0.045,
            gain: 0.055,
          });
        }, idx * 38);
      });
      break;
    }

    case 'salvage':
    case 'mining':
      gameAudio.playTone({
        type: 'triangle',
        freq: fam === 'mining' ? 160 : 210,
        freqTo: fam === 'mining' ? 240 : 320,
        dur: 0.14,
        gain: 0.085,
      });
      window.setTimeout(() => {
        if (gameAudio.getMuteState()) return;
        gameAudio.playTone({
          type: 'sawtooth',
          freq: fam === 'mining' ? 190 : 260,
          freqTo: 140,
          dur: 0.14,
          gain: 0.06,
        });
      }, 85);
      break;

    case 'stealth':
      gameAudio.playTone({
        type: 'sine',
        freq: 520,
        freqTo: 780,
        dur: 0.22,
        gain: 0.045,
      });
      window.setTimeout(() => {
        if (gameAudio.getMuteState()) return;
        gameAudio.playTone({
          type: 'triangle',
          freq: 780,
          freqTo: 420,
          dur: 0.2,
          gain: 0.035,
        });
      }, 90);
      break;
  }
}

/**
 * Crisp metallic impact crunch when an active drone takes damage.
 */
export function playDroneHitSfx(): void {
  if (gameAudio.getMuteState()) return;
  gameAudio.playTone({
    type: 'sawtooth',
    freq: 310,
    freqTo: 110,
    dur: 0.12,
    gain: 0.095,
  });
  gameAudio.playShieldBlock();
}

/**
 * Shatter burst + descending telemetry flatline when a drone is destroyed.
 */
export function playDroneDestroyedSfx(): void {
  if (gameAudio.getMuteState()) return;
  gameAudio.playChiptuneExplosion();
  window.setTimeout(() => {
    if (gameAudio.getMuteState()) return;
    gameAudio.playTone({
      type: 'sawtooth',
      freq: 420,
      freqTo: 70,
      dur: 0.24,
      gain: 0.09,
    });
  }, 60);
}

/**
 * Smooth descending docking clamp tone when recalling or retrieving a drone.
 */
export function playDroneRecallSfx(): void {
  if (gameAudio.getMuteState()) return;
  gameAudio.playTone({
    type: 'triangle',
    freq: 640,
    freqTo: 280,
    dur: 0.16,
    gain: 0.075,
  });
  window.setTimeout(() => {
    if (gameAudio.getMuteState()) return;
    gameAudio.playTone({
      type: 'sine',
      freq: 360,
      freqTo: 480,
      dur: 0.09,
      gain: 0.055,
    });
  }, 95);
}

// ============================================================================
// CHAPTER 0 SYNTHESIZED AUDIO CUES & AMBIENT MOTIFS
// Calm Orrery Drydock retro-synth chords (Scenes 1-7) shifting into a tense
// pulsing low-bass collapse motif (Scene 8), plus dialogue blips, spotlight
// chime, and crackling static-fade comms cue — all respecting Settings mute!
// ============================================================================

/**
 * Crisp retro-terminal speaker dialogue blip (pitch varies by speaker).
 */
export function playDialogueBlip(baseFreq = 540): void {
  if (gameAudio.getMuteState()) return;
  const jitter = 0.96 + Math.random() * 0.08;
  gameAudio.playTone({
    type: 'triangle',
    freq: Math.max(180, Math.min(1400, baseFreq * jitter)),
    freqTo: Math.max(160, Math.min(1500, baseFreq * jitter * 1.06)),
    dur: 0.035,
    gain: 0.042,
  });
}

/**
 * Clean harmonic focus chime when Spotlight Overlay locks onto a target control.
 */
export function playSpotlightChime(): void {
  if (gameAudio.getMuteState()) return;
  gameAudio.playTone({
    type: 'sine',
    freq: 587.33,
    freqTo: 659.25,
    dur: 0.09,
    gain: 0.055,
  });
  window.setTimeout(() => {
    if (gameAudio.getMuteState()) return;
    gameAudio.playTone({
      type: 'sine',
      freq: 880,
      freqTo: 932.33,
      dur: 0.13,
      gain: 0.05,
    });
  }, 65);
}

/**
 * Crackling carrier-loss static fade for Maren Oyelaran's final Scene 8 comms.
 */
export function playCommsStaticFade(): void {
  if (gameAudio.getMuteState()) return;
  const freqs = [1180, 740, 1460, 520, 910, 310, 180];
  freqs.forEach((f, idx) => {
    window.setTimeout(() => {
      if (gameAudio.getMuteState()) return;
      gameAudio.playTone({
        type: idx % 2 === 0 ? 'sawtooth' : 'square',
        freq: f,
        freqTo: Math.max(70, f * 0.45),
        dur: 0.08 + idx * 0.012,
        gain: Math.max(0.015, 0.075 - idx * 0.009),
      });
    }, idx * 95);
  });
}

const ORRERY_CALM_CHORDS: ReadonlyArray<[number, number, number]> = [
  [220.0, 261.63, 329.63], // Am
  [174.61, 220.0, 261.63], // Fmaj
  [196.0, 246.94, 293.66], // G
  [164.81, 246.94, 329.63], // Em
];

/**
 * Plays one bar of the calm Orrery Drydock retro-synth ambient chord motif
 * (Scenes 1-7) OR one beat of the tense low-bass collapse pulse (Scene 8).
 */
export function playChapterZeroAmbientBar(
  mode: 'calm' | 'collapse',
  barIndex: number,
  musicMuted: boolean,
): void {
  if (musicMuted || gameAudio.getMuteState()) return;
  if (mode === 'calm') {
    const chord = ORRERY_CALM_CHORDS[barIndex % ORRERY_CALM_CHORDS.length];
    chord.forEach((freq, i) => {
      window.setTimeout(() => {
        if (musicMuted || gameAudio.getMuteState()) return;
        gameAudio.playTone({
          type: i === 0 ? 'triangle' : 'sine',
          freq,
          freqTo: freq * 1.004,
          dur: 0.65,
          gain: i === 0 ? 0.032 : 0.022,
        });
      }, i * 190);
    });
    return;
  }

  // Tense pulsing low-bass collapse motif for Scene 8
  const bassSeq = [65.41, 65.41, 73.42, 61.74]; // C2 -> D2 -> B1
  const root = bassSeq[barIndex % bassSeq.length];
  gameAudio.playTone({
    type: 'sawtooth',
    freq: root,
    freqTo: root * 0.92,
    dur: 0.28,
    gain: 0.06,
  });
  window.setTimeout(() => {
    if (musicMuted || gameAudio.getMuteState()) return;
    gameAudio.playTone({
      type: 'triangle',
      freq: root * 1.5,
      freqTo: root * 1.44,
      dur: 0.2,
      gain: 0.042,
    });
  }, 210);
  window.setTimeout(() => {
    if (musicMuted || gameAudio.getMuteState()) return;
    gameAudio.playTone({
      type: 'sawtooth',
      freq: root * 2.0,
      freqTo: root * 1.85,
      dur: 0.16,
      gain: 0.035,
    });
  }, 420);
}

