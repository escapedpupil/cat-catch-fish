import test from 'node:test';
import assert from 'node:assert/strict';
import { FISH_CONFIGS, GAME_BALANCE } from './config';
import { createPlayerStream } from './rng';
import {
  calculateCatchScore,
  computeTensionStep,
  createInitialPlayerState,
  determineWinner,
  pickFishByProbability,
  startCast,
  stepPlayerFishing,
  triggerHook,
} from './rules';
import { createMessage, MessageDeduplicator } from './network/protocol';

test('fish probabilities sum strictly to 100%', () => {
  const total = FISH_CONFIGS.reduce((sum, f) => sum + f.probability, 0);
  assert.equal(total, 100);
});

test('pickFishByProbability covers all 6 species across [0, 1)', () => {
  assert.equal(pickFishByProbability(0.0).id, 'bubble_fish');
  assert.equal(pickFishByProbability(0.449).id, 'bubble_fish');
  assert.equal(pickFishByProbability(0.451).id, 'goldfish');
  assert.equal(pickFishByProbability(0.731).id, 'spotted_crucian');
  assert.equal(pickFishByProbability(0.881).id, 'pink_puffer');
  assert.equal(pickFishByProbability(0.951).id, 'rainbow_koi');
  assert.equal(pickFishByProbability(0.995).id, 'moonlight_fish');
});

test('calculateCatchScore matches GDD §4.3 example (80 + 6 + 4 = 90) and caps bonuses', () => {
  const example = calculateCatchScore(80, 6, 2);
  assert.deepEqual(example, {
    baseScore: 80,
    sizeBonus: 6,
    streakBonus: 4,
    totalScore: 90,
  });

  const capped = calculateCatchScore(120, 99, 10);
  assert.equal(capped.sizeBonus, GAME_BALANCE.maxSizeBonus);
  assert.equal(capped.streakBonus, GAME_BALANCE.maxStreakBonus);
  assert.equal(capped.totalScore, 136);
});

test('determineWinner applies score -> count -> draw tiebreakers', () => {
  assert.equal(
    determineWinner(
      { score: 100, catches: [] },
      { score: 80, catches: [] }
    ),
    'p1'
  );
  const dummy = {
    id: '1',
    fishId: 'bubble_fish',
    fishName: '泡泡鱼',
    rarity: 'common' as const,
    baseScore: 10,
    sizeBonus: 0,
    streakBonus: 0,
    totalScore: 10,
    sizeCm: 15,
    timestampMs: 100,
  };
  assert.equal(
    determineWinner(
      { score: 50, catches: [dummy] },
      { score: 50, catches: [dummy, dummy] }
    ),
    'p2'
  );
  assert.equal(
    determineWinner(
      { score: 50, catches: [dummy] },
      { score: 50, catches: [dummy] }
    ),
    'draw'
  );
});

test('seeded player streams are deterministic and independent', () => {
  const a1 = createPlayerStream('match-1', 'player-a');
  const a2 = createPlayerStream('match-1', 'player-a');
  const b1 = createPlayerStream('match-1', 'player-b');
  assert.equal(a1(), a2());
  assert.notEqual(createPlayerStream('match-1', 'player-a')(), b1());
});

test('complete fishing state machine reaches CatchSuccess when holding safe zone', () => {
  const rng = createPlayerStream('seed-test', 'p1');
  const p = createInitialPlayerState('p1', '橘猫', 'orange_cat');
  assert.equal(startCast(p, rng), true);
  assert.equal(p.phase, 'Casting');

  // Step through casting animation
  stepPlayerFishing(p, GAME_BALANCE.castDuration + 0.05, 500);
  assert.equal(p.phase, 'WaitingBite');

  // Step to bite prompt
  stepPlayerFishing(p, p.waitDuration + 0.05, 4000);
  assert.equal(p.phase, 'HookPrompt');

  // Hook in time
  const hooked = triggerHook(p);
  assert.equal(hooked?.type, 'hooked');
  assert.equal(p.phase, 'Reeling');

  // Simulate attentive reeling inside safe zone
  let caught = false;
  for (let i = 0; i < 400; i++) {
    p.isReelingInput = p.tension < 52;
    const events = stepPlayerFishing(p, 0.025, 4000 + i * 25);
    if (events.some((e) => e.type === 'catch_success')) {
      caught = true;
      break;
    }
  }
  assert.equal(caught, true);
  assert.equal(p.phase, 'CatchSuccess');
  assert.equal(p.catches.length, 1);
  assert.ok(p.score > 0);
});

test('tension step recognizes safe zone vs out-of-safe zone correctly', () => {
  const fish = FISH_CONFIGS[0];
  const safe = computeTensionStep(50, 20, true, fish, 0, 0.05);
  assert.equal(safe.inSafeZone, true);
  assert.ok(safe.progress > 20);

  const tooLow = computeTensionStep(10, 20, false, fish, 0, 0.05);
  assert.equal(tooLow.inSafeZone, false);
  assert.ok(tooLow.progress < 20);
});

test('hook timeout causes CatchFailed without negative score', () => {
  const rng = createPlayerStream('timeout-test', 'p1');
  const p = createInitialPlayerState('p1', '橘猫', 'orange_cat');
  startCast(p, rng);
  stepPlayerFishing(p, GAME_BALANCE.castDuration + 0.05, 500);
  stepPlayerFishing(p, p.waitDuration + 0.05, 4000);
  assert.equal(p.phase, 'HookPrompt');
  stepPlayerFishing(p, GAME_BALANCE.hookWindow + 0.05, 6000);
  assert.equal(p.phase, 'CatchFailed');
  assert.equal(p.lastFailReason, 'hook_timeout');
  assert.equal(p.score, 0);
});

test('MessageDeduplicator rejects duplicate seq and mismatched match_id', () => {
  const dedup = new MessageDeduplicator();
  const m1 = createMessage('match-A', 'p2', 1, 'CAST', {});
  const mDup = createMessage('match-A', 'p2', 1, 'CAST', {});
  const mWrong = createMessage('match-B', 'p2', 2, 'CAST', {});
  const m2 = createMessage('match-A', 'p2', 3, 'HOOK', {});

  assert.equal(dedup.shouldAccept(m1, 'match-A'), true);
  assert.equal(dedup.shouldAccept(mDup, 'match-A'), false);
  assert.equal(dedup.shouldAccept(mWrong, 'match-A'), false);
  assert.equal(dedup.shouldAccept(m2, 'match-A'), true);
});
