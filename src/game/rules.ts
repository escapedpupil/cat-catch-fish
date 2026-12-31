import {
  CatId,
  FISH_BY_ID,
  FISH_CONFIGS,
  FailReason,
  FishConfig,
  FishingPhase,
  GAME_BALANCE,
  Rarity,
} from './config';
import { RngFn } from './rng';

export interface CatchRecord {
  id: string;
  fishId: string;
  fishName: string;
  rarity: Rarity;
  baseScore: number;
  sizeBonus: number;
  streakBonus: number;
  totalScore: number;
  sizeCm: number;
  timestampMs: number;
}

export interface PlayerFishingState {
  playerId: string;
  nickname: string;
  catId: CatId;
  phase: FishingPhase;
  phaseTimer: number;
  waitDuration: number;
  nibbleTimes: number[]; // elapsed times inside WaitingBite when bobber nibbles
  nibbleIndex: number;
  nibbleFlash: number; // >0 briefly during nibble
  pendingFishId: string | null;
  pendingSizeBonus: number;
  tension: number; // 0..100
  reelProgress: number; // 0..100
  isReelingInput: boolean;
  lowDangerTimer: number;
  highDangerTimer: number;
  strugglePhase: number;
  struggleSign: number; // current direction push (+1 high, -1 low)
  score: number;
  streak: number;
  catches: CatchRecord[];
  lastCatch: CatchRecord | null;
  lastFailReason: FailReason | null;
  castId: string;
  castCounter: number;
  splashTrigger: number; // increments when visual splash should fire
  splashKind: 'cast' | 'nibble' | 'bite' | 'catch' | 'fail';
}

export type CatMood =
  | 'idle'
  | 'casting'
  | 'waiting'
  | 'bite'
  | 'reeling'
  | 'catch_small'
  | 'catch_big'
  | 'escape'
  | 'victory'
  | 'defeat';

export function createInitialPlayerState(
  playerId: string,
  nickname: string,
  catId: CatId
): PlayerFishingState {
  return {
    playerId,
    nickname,
    catId,
    phase: 'Idle',
    phaseTimer: 0,
    waitDuration: 0,
    nibbleTimes: [],
    nibbleIndex: 0,
    nibbleFlash: 0,
    pendingFishId: null,
    pendingSizeBonus: 0,
    tension: GAME_BALANCE.initialTension,
    reelProgress: 0,
    isReelingInput: false,
    lowDangerTimer: 0,
    highDangerTimer: 0,
    strugglePhase: 0,
    struggleSign: 1,
    score: 0,
    streak: 0,
    catches: [],
    lastCatch: null,
    lastFailReason: null,
    castId: '',
    castCounter: 0,
    splashTrigger: 0,
    splashKind: 'cast',
  };
}

/**
 * Selects a fish species using configured percentage weights (total 100%).
 */
export function pickFishByProbability(roll01: number): FishConfig {
  const clamped = Math.max(0, Math.min(0.999999, roll01));
  const totalWeight = FISH_CONFIGS.reduce((sum, f) => sum + f.probability, 0);
  let target = clamped * totalWeight;
  for (const fish of FISH_CONFIGS) {
    target -= fish.probability;
    if (target < 0) {
      return fish;
    }
  }
  return FISH_CONFIGS[FISH_CONFIGS.length - 1];
}

/**
 * Computes score matching GDD §4.3:
 * total = baseScore + sizeBonus (0..10) + streakBonus (0..6)
 */
export function calculateCatchScore(
  baseScore: number,
  sizeBonus: number,
  streakBeforeCatch: number
): { baseScore: number; sizeBonus: number; streakBonus: number; totalScore: number } {
  const safeSize = Math.max(0, Math.min(GAME_BALANCE.maxSizeBonus, Math.round(sizeBonus)));
  const rawStreakBonus = Math.max(0, streakBeforeCatch) * GAME_BALANCE.streakStepBonus;
  const streakBonus = Math.min(GAME_BALANCE.maxStreakBonus, rawStreakBonus);
  return {
    baseScore,
    sizeBonus: safeSize,
    streakBonus,
    totalScore: baseScore + safeSize + streakBonus,
  };
}

export function getRarityRank(rarity: Rarity): number {
  switch (rarity) {
    case 'legendary':
      return 3;
    case 'rare':
      return 2;
    default:
      return 1;
  }
}

export function getRarestCatch(catches: CatchRecord[]): CatchRecord | null {
  if (catches.length === 0) return null;
  return catches.reduce((best, curr) => {
    const rankDiff = getRarityRank(curr.rarity) - getRarityRank(best.rarity);
    if (rankDiff > 0) return curr;
    if (rankDiff === 0 && curr.totalScore > best.totalScore) return curr;
    return best;
  });
}

export type MatchWinner = 'p1' | 'p2' | 'draw';

/**
 * Tiebreaker priority matching GDD §5.3:
 * 1. Higher total score
 * 2. More fish caught
 * 3. Draw
 */
export function determineWinner(
  p1: Pick<PlayerFishingState, 'score' | 'catches'>,
  p2: Pick<PlayerFishingState, 'score' | 'catches'>
): MatchWinner {
  if (p1.score > p2.score) return 'p1';
  if (p2.score > p1.score) return 'p2';
  if (p1.catches.length > p2.catches.length) return 'p1';
  if (p2.catches.length > p1.catches.length) return 'p2';
  return 'draw';
}

export function getCatMood(
  state: PlayerFishingState,
  matchOutcome?: 'victory' | 'defeat' | 'draw' | null
): CatMood {
  if (matchOutcome === 'victory' || matchOutcome === 'draw') return 'victory';
  if (matchOutcome === 'defeat') return 'defeat';

  switch (state.phase) {
    case 'Casting':
      return 'casting';
    case 'WaitingBite':
      return 'waiting';
    case 'HookPrompt':
      return 'bite';
    case 'Reeling':
      return 'reeling';
    case 'CatchSuccess':
      return state.lastCatch && state.lastCatch.rarity !== 'common'
        ? 'catch_big'
        : 'catch_small';
    case 'CatchFailed':
      return 'escape';
    default:
      return 'idle';
  }
}

export interface FishingStepEvent {
  type: 'splash' | 'bite' | 'hooked' | 'catch_success' | 'catch_failed';
  playerId: string;
  castId?: string;
  catchRecord?: CatchRecord;
  failReason?: FailReason;
  splashKind?: 'cast' | 'nibble' | 'bite' | 'catch' | 'fail';
}

/**
 * Initiates a cast from Idle. Returns true if accepted.
 */
export function startCast(state: PlayerFishingState, rng: RngFn): boolean {
  if (state.phase !== 'Idle') return false;
  state.castCounter += 1;
  state.castId = `cast-${state.playerId}-${String(state.castCounter).padStart(4, '0')}`;
  state.phase = 'Casting';
  state.phaseTimer = 0;
  state.lastFailReason = null;
  state.isReelingInput = false;
  const wait =
    GAME_BALANCE.waitBiteMin +
    rng() * (GAME_BALANCE.waitBiteMax - GAME_BALANCE.waitBiteMin);
  state.waitDuration = wait;

  // Generate 1-2 subtle nibble hints before the real bite so players learn the rhythm
  const nibbles: number[] = [];
  if (wait > 2.3) {
    nibbles.push(0.9 + rng() * (wait * 0.35));
  }
  if (wait > 3.5) {
    nibbles.push(wait - GAME_BALANCE.nibbleMinLead - rng() * 0.5);
  }
  state.nibbleTimes = nibbles.filter((t) => t > 0.5 && t < wait - 0.5).sort((a, b) => a - b);
  state.nibbleIndex = 0;
  state.nibbleFlash = 0;

  // Roll fish upfront on host stream so WaitingBite / Reeling know its traits
  const picked = pickFishByProbability(rng());
  state.pendingFishId = picked.id;
  state.pendingSizeBonus = Math.floor(rng() * (GAME_BALANCE.maxSizeBonus + 1));
  return true;
}

/**
 * Player pulls the rod during HookPrompt (or prematurely during WaitingBite).
 */
export function triggerHook(state: PlayerFishingState): FishingStepEvent | null {
  if (state.phase === 'HookPrompt') {
    state.phase = 'Reeling';
    state.phaseTimer = 0;
    state.tension = GAME_BALANCE.initialTension;
    state.reelProgress = 12; // gratifying initial hook pull
    state.lowDangerTimer = 0;
    state.highDangerTimer = 0;
    state.strugglePhase = 0;
    state.struggleSign = 1;
    state.isReelingInput = true;
    return {
      type: 'hooked',
      playerId: state.playerId,
      castId: state.castId,
    };
  }
  if (state.phase === 'WaitingBite') {
    // Early pull scares away the fish gently
    state.phase = 'CatchFailed';
    state.phaseTimer = 0;
    state.streak = 0;
    state.lastFailReason = 'early_pull';
    state.splashTrigger += 1;
    state.splashKind = 'fail';
    return {
      type: 'catch_failed',
      playerId: state.playerId,
      castId: state.castId,
      failReason: 'early_pull',
    };
  }
  return null;
}

export function computeTensionStep(
  currentTension: number,
  currentProgress: number,
  isReeling: boolean,
  fish: FishConfig,
  strugglePhase: number,
  dt: number
): {
  tension: number;
  progress: number;
  strugglePhase: number;
  strugglePush: number;
  inSafeZone: boolean;
} {
  const nextPhase = strugglePhase + dt * fish.struggleSpeed * Math.PI * 2;
  // Blend two waves for organic fish tugging rhythm
  const wave = Math.sin(nextPhase) * 0.72 + Math.cos(nextPhase * 1.9 + 0.7) * 0.28;
  const strugglePush = wave * fish.struggleStrength * 36; // tension units / sec

  const playerPull = isReeling
    ? GAME_BALANCE.tensionRisePerSec
    : -GAME_BALANCE.tensionFallPerSec;

  const nextTension = Math.max(0, Math.min(100, currentTension + (playerPull + strugglePush) * dt));
  const inSafeZone =
    nextTension >= GAME_BALANCE.safeTensionMin &&
    nextTension <= GAME_BALANCE.safeTensionMax;

  let nextProgress = currentProgress;
  if (inSafeZone) {
    // Target reelDuration seconds inside the safe zone fills progress to 100%
    nextProgress += (100 / fish.reelDuration) * dt;
  } else {
    nextProgress -= (100 / fish.reelDuration) * GAME_BALANCE.outOfSafeDecay * dt;
  }
  nextProgress = Math.max(0, Math.min(100, nextProgress));

  return {
    tension: nextTension,
    progress: nextProgress,
    strugglePhase: nextPhase,
    strugglePush,
    inSafeZone,
  };
}

/**
 * Advances a single player's fishing state machine by dt seconds.
 */
export function stepPlayerFishing(
  state: PlayerFishingState,
  dt: number,
  matchElapsedMs: number
): FishingStepEvent[] {
  const events: FishingStepEvent[] = [];
  if (state.nibbleFlash > 0) {
    state.nibbleFlash = Math.max(0, state.nibbleFlash - dt);
  }

  state.phaseTimer += dt;

  switch (state.phase) {
    case 'Idle':
      break;

    case 'Casting':
      if (state.phaseTimer >= GAME_BALANCE.castDuration) {
        state.phase = 'WaitingBite';
        state.phaseTimer = 0;
        state.splashTrigger += 1;
        state.splashKind = 'cast';
        events.push({
          type: 'splash',
          playerId: state.playerId,
          castId: state.castId,
          splashKind: 'cast',
        });
      }
      break;

    case 'WaitingBite':
      while (
        state.nibbleIndex < state.nibbleTimes.length &&
        state.phaseTimer >= state.nibbleTimes[state.nibbleIndex]
      ) {
        state.nibbleIndex += 1;
        state.nibbleFlash = 0.45;
        state.splashTrigger += 1;
        state.splashKind = 'nibble';
        events.push({
          type: 'splash',
          playerId: state.playerId,
          castId: state.castId,
          splashKind: 'nibble',
        });
      }
      if (state.phaseTimer >= state.waitDuration) {
        state.phase = 'HookPrompt';
        state.phaseTimer = 0;
        state.splashTrigger += 1;
        state.splashKind = 'bite';
        events.push({
          type: 'bite',
          playerId: state.playerId,
          castId: state.castId,
        });
      }
      break;

    case 'HookPrompt':
      if (state.phaseTimer >= GAME_BALANCE.hookWindow) {
        state.phase = 'CatchFailed';
        state.phaseTimer = 0;
        state.streak = 0;
        state.lastFailReason = 'hook_timeout';
        state.splashTrigger += 1;
        state.splashKind = 'fail';
        events.push({
          type: 'catch_failed',
          playerId: state.playerId,
          castId: state.castId,
          failReason: 'hook_timeout',
        });
      }
      break;

    case 'Reeling': {
      const fish = FISH_BY_ID[state.pendingFishId ?? 'bubble_fish'] ?? FISH_CONFIGS[0];
      const step = computeTensionStep(
        state.tension,
        state.reelProgress,
        state.isReelingInput,
        fish,
        state.strugglePhase,
        dt
      );
      state.tension = step.tension;
      state.reelProgress = step.progress;
      state.strugglePhase = step.strugglePhase;
      state.struggleSign = step.strugglePush >= 0 ? 1 : -1;

      if (state.tension <= 4) {
        state.lowDangerTimer += dt;
      } else {
        state.lowDangerTimer = Math.max(0, state.lowDangerTimer - dt * 1.6);
      }

      if (state.tension >= GAME_BALANCE.highSnapThreshold) {
        state.highDangerTimer += dt;
      } else {
        state.highDangerTimer = Math.max(0, state.highDangerTimer - dt * 1.8);
      }

      if (state.reelProgress >= 100) {
        const scoreParts = calculateCatchScore(
          fish.baseScore,
          state.pendingSizeBonus,
          state.streak
        );
        const sizeRatio = state.pendingSizeBonus / GAME_BALANCE.maxSizeBonus;
        const sizeCm = Math.round(fish.sizeMin + (fish.sizeMax - fish.sizeMin) * sizeRatio);
        const record: CatchRecord = {
          id: state.castId,
          fishId: fish.id,
          fishName: fish.name,
          rarity: fish.rarity,
          baseScore: scoreParts.baseScore,
          sizeBonus: scoreParts.sizeBonus,
          streakBonus: scoreParts.streakBonus,
          totalScore: scoreParts.totalScore,
          sizeCm,
          timestampMs: matchElapsedMs,
        };
        state.score += scoreParts.totalScore;
        state.streak += 1;
        state.catches.push(record);
        state.lastCatch = record;
        state.lastFailReason = null;
        state.phase = 'CatchSuccess';
        state.phaseTimer = 0;
        state.isReelingInput = false;
        state.splashTrigger += 1;
        state.splashKind = 'catch';
        events.push({
          type: 'catch_success',
          playerId: state.playerId,
          castId: state.castId,
          catchRecord: record,
        });
      } else if (state.highDangerTimer >= GAME_BALANCE.highGraceSeconds) {
        state.phase = 'CatchFailed';
        state.phaseTimer = 0;
        state.streak = 0;
        state.lastFailReason = 'line_snap';
        state.isReelingInput = false;
        state.splashTrigger += 1;
        state.splashKind = 'fail';
        events.push({
          type: 'catch_failed',
          playerId: state.playerId,
          castId: state.castId,
          failReason: 'line_snap',
        });
      } else if (state.lowDangerTimer >= GAME_BALANCE.lowGraceSeconds) {
        state.phase = 'CatchFailed';
        state.phaseTimer = 0;
        state.streak = 0;
        state.lastFailReason = 'fish_escape';
        state.isReelingInput = false;
        state.splashTrigger += 1;
        state.splashKind = 'fail';
        events.push({
          type: 'catch_failed',
          playerId: state.playerId,
          castId: state.castId,
          failReason: 'fish_escape',
        });
      }
      break;
    }

    case 'CatchSuccess':
    case 'CatchFailed':
      if (state.phaseTimer >= GAME_BALANCE.resultDisplayDuration) {
        state.phase = 'Idle';
        state.phaseTimer = 0;
        state.pendingFishId = null;
        state.reelProgress = 0;
        state.tension = GAME_BALANCE.initialTension;
      }
      break;
  }

  return events;
}

export interface RivalAiMemory {
  nextCastDelay: number;
  hookReactionDelay: number;
  reelTargetTension: number;
  mistakeChance: number;
}

export function createRivalAiMemory(): RivalAiMemory {
  return {
    nextCastDelay: 0.7,
    hookReactionDelay: 0.45,
    reelTargetTension: 52,
    mistakeChance: 0.16,
  };
}

/**
 * Simple friendly AI opponent controller for Solo Practice mode.
 */
export function updateRivalAi(
  state: PlayerFishingState,
  ai: RivalAiMemory,
  rng: RngFn,
  dt: number
): void {
  switch (state.phase) {
    case 'Idle':
      ai.nextCastDelay -= dt;
      if (ai.nextCastDelay <= 0) {
        startCast(state, rng);
        ai.nextCastDelay = 0.65 + rng() * 0.9;
        ai.hookReactionDelay = 0.28 + rng() * 0.62;
        ai.reelTargetTension = 46 + rng() * 14;
      }
      break;
    case 'HookPrompt':
      if (state.phaseTimer >= ai.hookReactionDelay) {
        // Occasionally misses a bite so the rival feels charming & beatable
        if (rng() > 0.08) {
          triggerHook(state);
        }
        ai.hookReactionDelay = 99; // only try once per prompt
      }
      break;
    case 'Reeling': {
      // Gentle hysteresis keeping tension around safe zone with occasional slight slips
      const deadband = 6;
      if (state.tension < ai.reelTargetTension - deadband) {
        state.isReelingInput = true;
      } else if (state.tension > ai.reelTargetTension + deadband) {
        state.isReelingInput = false;
      }
      break;
    }
    default:
      state.isReelingInput = false;
      break;
  }
}

export function getFailReasonText(reason: FailReason | null): string {
  switch (reason) {
    case 'hook_timeout':
      return '提竿太慢，鱼儿溜啦';
    case 'early_pull':
      return '提竿太早，吓跑小鱼';
    case 'line_snap':
      return '张力太高，鱼线断啦';
    case 'fish_escape':
      return '鱼线太松，鱼儿挣脱';
    default:
      return '差一点就钓到了';
  }
}
