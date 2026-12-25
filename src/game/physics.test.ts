import assert from 'node:assert/strict';
import test from 'node:test';
import { CHARACTER_ROSTER, computeDefenseStat, getCharacterById } from './characters';
import {
  COSMETIC_CATALOG,
  createDefaultShopState,
  FEATURED_SHOP_IDS,
  getCosmeticById,
  getDirectShopPrice,
  getLotteryPoolItems,
  LOTTERY_PRICES,
  purchaseDirectShopItem,
  purchaseOrEquipCosmetic,
  RARITY_DUPE_REFUND,
  RARITY_ODDS,
  SHOP_SECRET_CODE,
  spinLottery,
} from './cosmetics';
import {
  ARENAS,
  CHAOS_MODIFIER_POOL,
  MODIFIERS,
} from './modifiers';
import {
  AI_POSTERIZER_CHANCE,
  AND_ONE_REPLAY_DURATION,
  canActivateCharacterAbility,
  canTriggerDunk,
  canTriggerLayup,
  canTriggerPosterizer,
  computeShotContest,
  computeShotVelocity,
  createWorld,
  evaluateShotMeter,
  FREE_THROW_TIME_LIMIT,
  getCharacterDunkChance,
  getLayupZoneLineX,
  getPlayerHandPosition,
  getPosterizerChance,
  getThreePointLineX,
  isInLayupZone,
  LEAN_ARC_MAX_TIME,
  MATCH_END_SLOMO_DURATION,
  MIN_SHOT_HOLD_TIME,
  OOB_INBOUND_COUNTDOWN,
  POSTERIZER_CHANCE,
  SHOT_METER_FUMBLE_TIME,
  SHOT_METER_GREEN_TOP,
  SHOT_METER_MAX_TIME,
  startDunkWindup,
  startFreeThrow,
  startPosterizerCutscene,
  stepWorld,
  triggerPlayerSkill,
} from './physics';
import {
  calculateMatchCoinBreakdown,
  checkMatchWinner,
  computeAiTeamInput,
  COURT_SIZES,
  createDefaultStats,
  createEmptyMatchStats,
  DIFFICULTIES,
  recordMatchStats,
  TARGET_SCORE_OPTIONS,
} from './rules';
import {
  getDungeonFloorConfig,
  rollDungeonReward,
  STORY_TARGET_SCORE,
  WORLD_1_NODES,
} from './story';
import type { TeamInput } from './types';

const IDLE: TeamInput = {
  actionHeld: false,
  actionJustPressed: false,
  actionJustReleased: false,
  leanDir: 0,
};

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

test('pure 1v1 spawn spreads players farther back and respects Short/Medium/Long court sizes', () => {
  const shortWorld = createWorld({ courtSize: 'short' });
  const medWorld = createWorld({ courtSize: 'medium' });
  const longWorld = createWorld({ courtSize: 'long' });

  assert.equal(medWorld.players.length, 2);
  assert.equal(shortWorld.courtHalfWidth, COURT_SIZES.short.halfWidth);
  assert.equal(medWorld.courtHalfWidth, COURT_SIZES.medium.halfWidth);
  assert.equal(longWorld.courtHalfWidth, COURT_SIZES.long.halfWidth);
  assert.ok(shortWorld.courtHalfWidth < medWorld.courtHalfWidth);
  assert.ok(medWorld.courtHalfWidth < longWorld.courtHalfWidth);

  assert.ok(Math.abs(medWorld.players[0].x) >= 3.2);
  assert.ok(Math.abs(medWorld.players[1].x) >= 3.2);
});

test('My Court mode spawns solo player with NO opponent and lets player keep shooting continuously', () => {
  const world = createWorld({ mode: 'my_court', chaosEnabled: false });
  assert.equal(world.players.length, 1, 'My Court must spawn only 1 player with no opponent');
  assert.equal(world.players[0].team, 'blue');

  // Drop ball through right hoop 6 times (past normal targetScore=5) -> no match end, continuous play
  const rightHoop = world.hoops[1];
  for (let score = 0; score < 6; score++) {
    world.ball.holderId = null;
    world.ball.lastShooterId = world.players[0].id;
    world.ball.clearedRimTop = true;
    world.ball.enteredFromUnder = false;
    world.ball.x = rightHoop.rimX;
    world.ball.y = rightHoop.rimY + 0.35;
    world.ball.vx = 0;
    world.ball.vy = -5.5;
    for (let f = 0; f < 10; f++) stepWorld(world, 1 / 60, IDLE, IDLE);
  }
  assert.equal(world.blueScore, 6, 'My Court must track continuous buckets');
  assert.equal(world.winner, null, 'My Court must never end in game over');
  assert.equal(world.roundResetTimer, 0, 'My Court must not freeze for round resets');
});

test('two-hand shooting pose engages when holding to shoot, and arms return cleanly down at idle', () => {
  const world = createWorld({ mode: '2p', chaosEnabled: false });
  world.tipoffFreezeTimer = 0;
  const blue = world.players[0];
  const red = world.players[1];
  blue.x = -3.0;
  red.x = 4.2;

  world.ball.x = 0;
  world.ball.y = 2.0;
  world.ball.vy = 0;
  for (let i = 0; i < 20; i++) stepWorld(world, 1 / 60, IDLE, IDLE);
  assert.ok(Math.cos(blue.armAngle) < -0.75, 'Idle arm must hang DOWN');
  assert.ok(Math.cos(blue.offArmAngle) < -0.75, 'Idle off-arm must hang DOWN');
  assert.equal(blue.isTwoHandShooting, false);

  blue.hasBall = true;
  world.ball.holderId = blue.id;
  for (let i = 0; i < 20; i++) stepWorld(world, 1 / 60, IDLE, IDLE);
  assert.equal(blue.isTwoHandShooting, false, 'Simply holding ball must not trigger two-hand shot pose');

  // Hold past MIN_SHOT_HOLD_TIME -> BOTH arms visibly raised into two-hand shot gather
  for (let i = 0; i < 16; i++) {
    stepWorld(
      world,
      1 / 60,
      { actionHeld: true, actionJustPressed: i === 0, actionJustReleased: false, leanDir: 0 },
      IDLE,
    );
  }
  assert.equal(blue.isTwoHandShooting, true);
  assert.ok(Math.cos(blue.armAngle) > 0.65, 'Shooting arm must rise UP');
  assert.ok(Math.cos(blue.offArmAngle) > 0.65, 'Off-arm must rise UP for two-hand shot');

  // Release -> follow-through keeps two-hand pose briefly, then BOTH arms return cleanly DOWN
  stepWorld(
    world,
    1 / 60,
    { actionHeld: false, actionJustPressed: false, actionJustReleased: true, leanDir: 0 },
    IDLE,
  );
  assert.equal(blue.isTwoHandShooting, true, 'Two-hand follow-through stays active right after release');
  for (let i = 0; i < 55; i++) stepWorld(world, 1 / 60, IDLE, IDLE);
  assert.ok(Math.cos(blue.armAngle) < -0.75, 'Arm must return DOWN after release');
  assert.ok(Math.cos(blue.offArmAngle) < -0.75, 'Off-arm must return DOWN after release');
});

test('fast shot meter has green window at the TOP, shrinks when contested, and green release triggers trail + green_release event', () => {
  const world = createWorld({ mode: '2p', chaosEnabled: false });
  world.tipoffFreezeTimer = 0;
  const blue = world.players[0];
  const red = world.players[1];
  blue.x = -2.5;
  red.x = 6.0; // wide open
  blue.hasBall = true;
  world.ball.holderId = blue.id;

  assert.ok(SHOT_METER_MAX_TIME <= 0.65, 'Shot meter must be fast and responsive');
  assert.ok(SHOT_METER_GREEN_TOP >= 0.95, 'Green window must sit at the TOP of the meter');

  // Open green window vs Contested green window
  const openWindow = evaluateShotMeter(world, blue, 0);
  const contestedWindow = evaluateShotMeter(world, blue, 85);
  assert.equal(openWindow.sweetEnd, SHOT_METER_GREEN_TOP);
  assert.ok(
    contestedWindow.sweetEnd - contestedWindow.sweetStart <
      openWindow.sweetEnd - openWindow.sweetStart,
    'Contested shot must shrink the green window',
  );

  // Quick tap (< MIN_SHOT_HOLD_TIME) -> dribble toss, NOT a shot attempt
  for (let i = 0; i < 5; i++) {
    stepWorld(
      world,
      1 / 60,
      { actionHeld: true, actionJustPressed: i === 0, actionJustReleased: false, leanDir: 0 },
      IDLE,
    );
  }
  stepWorld(
    world,
    1 / 60,
    { actionHeld: false, actionJustPressed: false, actionJustReleased: true, leanDir: 0 },
    IDLE,
  );
  assert.equal(world.matchStats.shotsAttempted, 0, 'Quick tap must NOT count as a jump shot attempt');
  assert.ok(
    world.events.some((e) => e.type === 'dribble_toss'),
    'Quick tap must emit a dribble_toss event',
  );
  assert.ok(world.ball.vx > 2.0 && world.ball.vy < 4.0, 'Dribble toss must push ball forward low');

  // Give ball back and hold into the TOP green window -> grades PERFECT, sets isGreenShot, emits green_release
  blue.hasBall = true;
  blue.chargeTime = 0;
  blue.grabCooldown = 0;
  world.ball.holderId = blue.id;
  const midGreenProgress = (openWindow.sweetStart + openWindow.sweetEnd) * 0.5;
  const idealFrames = Math.round(midGreenProgress * SHOT_METER_MAX_TIME * 60);
  for (let i = 0; i < idealFrames; i++) {
    stepWorld(
      world,
      1 / 60,
      { actionHeld: true, actionJustPressed: i === 0, actionJustReleased: false, leanDir: 0 },
      IDLE,
    );
  }
  assert.equal(world.shotMeter.active, true, 'Shot meter must be active while holding shot');
  assert.equal(world.shotMeter.readyToShoot, true, 'Shot meter must be ready past MIN_SHOT_HOLD_TIME');

  stepWorld(
    world,
    1 / 60,
    { actionHeld: false, actionJustPressed: false, actionJustReleased: true, leanDir: 0 },
    IDLE,
  );
  assert.equal(world.matchStats.shotsAttempted, 1, 'Held release must take a real jump shot');
  assert.equal(world.shotMeter.lastGrade, 'PERFECT', 'Releasing in top green window must grade PERFECT');
  assert.equal(world.ball.isGreenShot, true, 'Green shot must activate animated green trail flag');
  assert.ok(world.events.some((e) => e.type === 'green_release'), 'Green release must emit green_release effect event');
  assert.ok(world.events.some((e) => e.type === 'shoot'), 'Real shot must emit shoot event');
});

test('3/4-court and longer heaves have a tighter green window and much harder accuracy than close jumpers', () => {
  const world = createWorld({ mode: '1p', courtSize: 'long', chaosEnabled: false });
  const blue = world.players[0];
  const red = world.players[1];
  red.x = -8.5;

  blue.x = 2.0;
  blue.chargeTime = 0.45;
  const closeEval = evaluateShotMeter(world, blue, 0);
  assert.equal(closeEval.isLongHeave, false);

  blue.x = -world.courtHalfWidth + 1.0;
  const heaveEval = evaluateShotMeter(world, blue, 0);
  assert.equal(heaveEval.isLongHeave, true, 'Shot from >= 3/4 court must flag isLongHeave');
  assert.ok(
    heaveEval.sweetEnd - heaveEval.sweetStart < closeEval.sweetEnd - closeEval.sweetStart,
    '3/4+ court green window must be narrower than close range',
  );

  blue.chargeTime = MIN_SHOT_HOLD_TIME + 0.04;
  const rng1 = makeSeededRng(101);
  const rng2 = makeSeededRng(101);
  let heaveSpread = 0;
  let closeSpread = 0;
  const baseHeave = computeShotVelocity(world, blue, false, rng1, 0);
  for (let i = 0; i < 20; i++) {
    const s = computeShotVelocity(world, blue, true, rng1, 0);
    heaveSpread += Math.abs(s.vx - baseHeave.vx) + Math.abs(s.vy - baseHeave.vy);
  }
  blue.x = 2.0;
  const baseClose = computeShotVelocity(world, blue, false, rng2, 0);
  for (let i = 0; i < 20; i++) {
    const s = computeShotVelocity(world, blue, true, rng2, 0);
    closeSpread += Math.abs(s.vx - baseClose.vx) + Math.abs(s.vy - baseClose.vy);
  }
  assert.ok(
    heaveSpread > closeSpread * 1.8,
    `3/4-court heave dispersion (${heaveSpread.toFixed(2)}) must be much larger than close range (${closeSpread.toFixed(2)})`,
  );
});

test('ball passing upward from underneath the rim can NEVER score, while clean top-down drop scores', () => {
  const world = createWorld({ mode: '1p', chaosEnabled: false });
  world.tipoffFreezeTimer = 0;
  const blue = world.players[0];
  const rightHoop = world.hoops[1];
  blue.x = -4.0;
  world.players[1].x = -2.0;

  world.ball.holderId = null;
  world.ball.lastShooterId = blue.id;
  world.ball.clearedRimTop = false;
  world.ball.enteredFromUnder = false;
  world.ball.x = rightHoop.rimX;
  world.ball.y = rightHoop.rimY - 0.55;
  world.ball.vx = 0;
  world.ball.vy = 6.8;

  for (let i = 0; i < 65; i++) {
    stepWorld(world, 1 / 60, IDLE, IDLE);
  }
  assert.equal(world.blueScore, 0, 'Ball going UP through rim from underneath and dropping back down must NEVER score');

  world.ball.holderId = null;
  world.ball.lastShooterId = blue.id;
  world.ball.clearedRimTop = true;
  world.ball.enteredFromUnder = false;
  world.ball.x = rightHoop.rimX;
  world.ball.y = rightHoop.rimY + 0.45;
  world.ball.vx = 0;
  world.ball.vy = -5.0;
  for (let i = 0; i < 12; i++) {
    stepWorld(world, 1 / 60, IDLE, IDLE);
  }
  assert.equal(world.blueScore, 1, 'Clean top-down drop through hoop must score 1 point');
});

test('enemy AI actively JUMPS to chase loose balls and cleanly holds shots without dribble-spamming', () => {
  const world = createWorld({ mode: '1p', difficulty: 'normal', chaosEnabled: false });
  world.tipoffFreezeTimer = 0;
  const red = world.players[1];
  const blue = world.players[0];
  red.aiThinkTimer = 0;
  blue.x = -6.0;
  red.x = 3.4;
  world.ball.x = 0.0;
  world.ball.y = 1.6;
  world.ball.vx = 0;
  world.ball.vy = 0;

  const rng = makeSeededRng(17);
  let aiJumpedForBall = false;
  for (let i = 0; i < 160; i++) {
    const ai = computeAiTeamInput(world, 'red', 1 / 60, rng, 'normal');
    if (ai.actionJustPressed || ai.actionHeld) {
      aiJumpedForBall = true;
    }
    stepWorld(world, 1 / 60, IDLE, ai, rng);
    if (red.hasBall) break;
  }
  assert.equal(aiJumpedForBall, true, 'AI must actively jump/lunge toward a loose ball');
  assert.equal(red.hasBall, true, 'AI must cleanly secure the loose ball');

  // Verify AI shoots cleanly instead of accidental dribble toss
  red.aiThinkTimer = 0;
  let aiShot = false;
  for (let i = 0; i < 120; i++) {
    const ai = computeAiTeamInput(world, 'red', 1 / 60, rng, 'normal');
    stepWorld(world, 1 / 60, IDLE, ai, rng);
    if (world.events.some((e) => e.type === 'shoot')) {
      aiShot = true;
      break;
    }
  }
  assert.equal(aiShot, true, 'AI holding ball must hold past MIN_SHOT_HOLD_TIME and launch a clean shot');
});

test('raising defender hand boosts shot contest significantly more than keeping arms down', () => {
  const world = createWorld({ mode: '1p', chaosEnabled: false });
  world.tipoffFreezeTimer = 0;
  const blue = world.players[0];
  const red = world.players[1];

  blue.x = 0.0;
  blue.y = 1.3;
  blue.armAngle = 0.2;
  red.x = 1.35;
  red.y = 1.3;
  red.grounded = true;

  red.isHoldingAction = false;
  red.armAngle = 2.86;
  const handsDown = computeShotContest(world, blue);

  red.isHoldingAction = true;
  red.armAngle = -0.08;
  const handsUp = computeShotContest(world, blue);

  assert.ok(
    handsUp.percent >= handsDown.percent + 18,
    `Raised hand contest (${handsUp.percent}%) must be much higher than hands down (${handsDown.percent}%)`,
  );
  assert.equal(handsUp.defender?.id, red.id);
});

test('balanced ball stealing & blocks emit events and credit stats WITHOUT comic text callouts', () => {
  const world = createWorld({ mode: '2p', chaosEnabled: false });
  world.tipoffFreezeTimer = 0;
  const blue = world.players[0];
  const red = world.players[1];

  red.hasBall = true;
  red.stealImmunityTimer = 0;
  world.ball.holderId = red.id;
  red.x = 0.5;
  blue.x = -0.2;

  stepWorld(world, 1 / 60, IDLE, IDLE);
  assert.equal(world.ball.holderId, red.id, 'Passive grounded contact should not steal');

  const blueHand = getPlayerHandPosition(blue, 1);
  red.x = blueHand.x + 0.05;
  stepWorld(
    world,
    1 / 60,
    { actionHeld: true, actionJustPressed: true, actionJustReleased: false, leanDir: 1 },
    IDLE,
  );
  for (let i = 0; i < 12 && world.ball.holderId === red.id; i++) {
    const h = getPlayerHandPosition(blue, 1);
    world.ball.x = h.x;
    world.ball.y = h.y;
    stepWorld(
      world,
      1 / 60,
      { actionHeld: true, actionJustPressed: false, actionJustReleased: false, leanDir: 1 },
      IDLE,
    );
  }
  assert.equal(blue.hasBall, true, 'Active reach/jump close to opponent ball must execute steal');
  assert.equal(world.matchStats.steals, 1);
  assert.equal(world.comicCallout, null, 'Steals must NOT trigger comic text callouts');

  // Block test
  const blockWorld = createWorld({ mode: '1p', chaosEnabled: false });
  blockWorld.tipoffFreezeTimer = 0;
  const bBlue = blockWorld.players[0];
  const bRed = blockWorld.players[1];

  blockWorld.ball.holderId = null;
  blockWorld.ball.lastShooterId = bRed.id;
  blockWorld.ball.shotBlockableTimer = 0.5;
  blockWorld.ball.vx = -6.0;
  blockWorld.ball.vy = 3.0;
  bBlue.grounded = false;
  bBlue.isHoldingAction = true;
  bBlue.y = 2.6;
  bBlue.armAngle = 0.2;
  const bHand = getPlayerHandPosition(bBlue, 1);
  blockWorld.ball.x = bHand.x;
  blockWorld.ball.y = bHand.y;

  stepWorld(
    blockWorld,
    1 / 60,
    { actionHeld: true, actionJustPressed: false, actionJustReleased: false, leanDir: 0 },
    IDLE,
  );
  assert.equal(blockWorld.matchStats.blocks, 1, 'Intercepting shot in flight must credit a block');
  assert.equal(blockWorld.comicCallout, null, 'Blocks must NOT trigger comic text callouts');
  assert.ok(blockWorld.events.some((e) => e.type === 'block'), 'Block must emit block physics event');
});

test('2-phase dunk carries ball through equipped animation before flushing 1pt; Easy AI & >=40% contest blocked', () => {
  const easyWorld = createWorld({
    mode: '1p',
    difficulty: 'easy',
    activeDunkAnim: 'windmill',
    chaosEnabled: false,
  });
  easyWorld.tipoffFreezeTimer = 0;
  const redEasy = easyWorld.players[1];
  const leftHoop = easyWorld.hoops[0];
  redEasy.grounded = false;
  redEasy.x = leftHoop.rimX + 0.4;
  redEasy.y = leftHoop.rimY - 0.1;
  assert.equal(canTriggerDunk(easyWorld, redEasy, 0), false, 'Easy AI must NEVER be able to dunk');

  const blue = easyWorld.players[0];
  const rightHoop = easyWorld.hoops[1];
  redEasy.x = -5.5;
  blue.grounded = false;
  blue.x = rightHoop.rimX - 1.2;
  blue.y = rightHoop.rimY - 0.6;
  blue.hasBall = true;
  easyWorld.ball.holderId = blue.id;

  assert.equal(canTriggerDunk(easyWorld, blue, 10), true);
  assert.equal(canTriggerDunk(easyWorld, blue, 40), false, 'Contest >= 40% must block dunking');

  startDunkWindup(easyWorld, blue);
  assert.equal(blue.dunkPhase, 'windup');
  assert.equal(blue.dunkAnimId, 'windmill');
  for (let i = 0; i < 10; i++) {
    stepWorld(easyWorld, 1 / 60, IDLE, IDLE);
  }
  assert.equal(blue.dunkPhase, 'windup', 'Dunk must stay in windup animation while approaching rim');
  assert.equal(easyWorld.ball.holderId, blue.id, 'Ball must stay in player hand during dunk windup');

  let sawDunkEvent = false;
  for (let i = 0; i < 45; i++) {
    stepWorld(easyWorld, 1 / 60, IDLE, IDLE);
    if (easyWorld.events.some((e) => e.type === 'dunk')) {
      sawDunkEvent = true;
    }
    if (easyWorld.blueScore > 0) break;
  }
  assert.equal(sawDunkEvent, true, 'Dunk flush must emit dunk event');
  assert.equal(easyWorld.blueScore, 1, 'Dunk without foul must score strictly 1 point');
  assert.equal(easyWorld.matchStats.dunks, 1);

  const jumpWorld = createWorld({ mode: '1p', chaosEnabled: false });
  const jBlue = jumpWorld.players[0];
  const jHoop = jumpWorld.hoops[1];
  jBlue.x = jHoop.rimX - 0.8;
  jumpWorld.ball.holderId = null;
  jumpWorld.ball.lastShooterId = jBlue.id;
  jumpWorld.ball.isDunkShot = false;
  jumpWorld.ball.clearedRimTop = true;
  jumpWorld.ball.x = jHoop.rimX;
  jumpWorld.ball.y = jHoop.rimY + 0.22;
  jumpWorld.ball.vy = -7.5;
  for (let i = 0; i < 10; i++) stepWorld(jumpWorld, 1 / 60, IDLE, IDLE);
  assert.equal(jumpWorld.blueScore, 1);
  assert.equal(jumpWorld.matchStats.dunks, 0, 'Non-dunk jumper must NEVER count as a dunk');
});

test('Posterizer dunk cutscene plays full rise/contact/slam/aftermath animation, knocks victim back, and scores', () => {
  const world = createWorld({ mode: '1p', chaosEnabled: false });
  world.tipoffFreezeTimer = 0;
  const blue = world.players[0];
  const red = world.players[1];
  const rightHoop = world.hoops[1];

  blue.x = rightHoop.rimX - 1.5;
  blue.y = 2.4;
  blue.grounded = false;
  blue.hasBall = true;
  world.ball.holderId = blue.id;

  red.x = rightHoop.rimX - 0.55;
  red.y = 1.6;

  const victim = canTriggerPosterizer(world, blue);
  assert.equal(victim?.id, red.id, 'Dunking right over a defender near the rim must qualify for Posterizer');

  startPosterizerCutscene(world, blue, red);
  assert.equal(world.posterizer?.active, true);

  let sawPosterEvent = false;
  let sawContact = false;
  let sawSlam = false;
  for (let i = 0; i < 140; i++) {
    stepWorld(world, 1 / 60, IDLE, IDLE);
    if (world.posterizer?.phase === 'contact') sawContact = true;
    if (world.posterizer?.phase === 'slam') sawSlam = true;
    if (world.events.some((e) => e.type === 'posterizer')) sawPosterEvent = true;
    if (!world.posterizer && world.blueScore > 0) break;
  }

  assert.equal(sawContact, true, 'Posterizer cutscene must animate contact phase');
  assert.equal(sawSlam, true, 'Posterizer cutscene must animate slam phase');
  assert.equal(sawPosterEvent, true, 'Posterizer slam must emit posterizer effect event');
  assert.equal(world.blueScore, 1, 'Posterizer dunk must score 1 point');
  assert.equal(world.matchStats.dunks, 1);
});

test('AND-1 requires violent high-speed ramming (not slight touch), and Free Throws count ANY basket that goes in', () => {
  // Slight contact must NOT trigger rammedTimer
  const gentleWorld = createWorld({ mode: '1p', chaosEnabled: false });
  gentleWorld.tipoffFreezeTimer = 0;
  const gBlue = gentleWorld.players[0];
  const gRed = gentleWorld.players[1];
  gBlue.x = 0;
  gBlue.y = 1.3;
  gBlue.isTwoHandShooting = true;
  gRed.x = 0.65;
  gRed.y = 1.3;
  gRed.vx = -2.0; // gentle bump
  stepWorld(gentleWorld, 1 / 60, IDLE, IDLE);
  assert.equal(gBlue.rammedTimer, 0, 'Slight touch must NEVER trigger AND-1 foul');

  // Crazy high-speed ram into active shooter DOES trigger rammedTimer
  const ramWorld = createWorld({ mode: '1p', chaosEnabled: false });
  ramWorld.tipoffFreezeTimer = 0;
  const rBlue = ramWorld.players[0];
  const rRed = ramWorld.players[1];
  rBlue.x = 0;
  rBlue.y = 1.6;
  rBlue.vx = 0;
  rBlue.hasBall = true;
  rBlue.isHoldingAction = true;
  rBlue.chargeTime = 0.34;
  rBlue.isTwoHandShooting = true;
  ramWorld.ball.holderId = rBlue.id;
  rRed.x = 0.55;
  rRed.y = 1.6;
  rRed.vx = -10.5; // crazy high-speed ram!
  stepWorld(
    ramWorld,
    1 / 60,
    { actionHeld: true, actionJustPressed: false, actionJustReleased: false, leanDir: 0 },
    IDLE,
  );
  assert.ok(rBlue.rammedTimer > 0, 'High-speed violent ram into active shooter must trigger AND-1 foul window');

  // Free Throw Case 1: Green-timed Free Throw -> swishes for +1
  const makeWorld = createWorld({ mode: '1p', chaosEnabled: false });
  makeWorld.tipoffFreezeTimer = 0;
  const mBlue = makeWorld.players[0];
  const mHoop = makeWorld.hoops[1];
  makeWorld.ball.holderId = null;
  makeWorld.ball.lastShooterId = mBlue.id;
  makeWorld.ball.isDunkShot = false;
  makeWorld.ball.shotWasFouled = true;
  makeWorld.ball.clearedRimTop = true;
  makeWorld.ball.x = mHoop.rimX;
  makeWorld.ball.y = mHoop.rimY + 0.22;
  makeWorld.ball.vy = -6.5;

  for (let i = 0; i < 8; i++) stepWorld(makeWorld, 1 / 60, IDLE, IDLE);
  assert.equal(makeWorld.blueScore, 1);
  assert.equal(makeWorld.andOneReplay?.active, true, 'AND-1 score must trigger 4-second contact replay first');
  assert.equal(mBlue.ragdollMode, 'flop', 'Shooter must flop into semi-ragdoll during AND-1 replay');

  // Step through full 4-second AND-1 replay -> transitions into dedicated Free Throw stage
  const replaySteps = Math.ceil((AND_ONE_REPLAY_DURATION + 0.25) * 60);
  for (let i = 0; i < replaySteps; i++) stepWorld(makeWorld, 1 / 60, IDLE, IDLE);
  assert.equal(makeWorld.andOneReplay, null, 'AND-1 replay must conclude after 4 seconds');
  assert.equal(makeWorld.freeThrow?.active, true, 'Free Throw stage must activate right after AND-1 replay');
  assert.ok(
    Math.abs(mBlue.x - (makeWorld.freeThrow?.ftLineX ?? 0)) < 0.05,
    'Shooter must stand directly on the Free Throw line',
  );

  let triggered = false;
  for (let i = 0; i < 80; i++) {
    const ft = makeWorld.freeThrow;
    const inGreen =
      ft &&
      ft.stage === 'ready' &&
      ft.timer > 0.24 &&
      ft.meterPos >= ft.sweetStart + 0.02 &&
      ft.meterPos <= ft.sweetEnd - 0.02;
    stepWorld(
      makeWorld,
      1 / 60,
      inGreen && !triggered
        ? { actionHeld: true, actionJustPressed: true, actionJustReleased: false, leanDir: 0 }
        : IDLE,
      IDLE,
    );
    if (inGreen && !triggered) triggered = true;
  }
  assert.equal(triggered, true);
  for (let i = 0; i < 80 && makeWorld.blueScore < 2; i++) {
    stepWorld(makeWorld, 1 / 60, IDLE, IDLE);
  }
  assert.equal(makeWorld.blueScore, 2, 'Green-timed free throw must award +1 point');
  assert.equal(makeWorld.matchStats.andOnes, 1);

  // Free Throw Case 2: Missed timing, but ball physically goes through hoop -> STILL COUNTS!
  const bankWorld = createWorld({ mode: '1p', chaosEnabled: false });
  bankWorld.tipoffFreezeTimer = 0;
  const bBlue = bankWorld.players[0];
  const bHoop = bankWorld.hoops[1];
  bankWorld.ball.holderId = null;
  bankWorld.ball.lastShooterId = bBlue.id;
  bankWorld.ball.shotWasFouled = true;
  bankWorld.ball.clearedRimTop = true;
  bankWorld.ball.x = bHoop.rimX;
  bankWorld.ball.y = bHoop.rimY + 0.22;
  bankWorld.ball.vy = -6.5;

  for (let i = 0; i < 8; i++) stepWorld(bankWorld, 1 / 60, IDLE, IDLE);
  assert.equal(bankWorld.andOneReplay?.active, true);
  for (let i = 0; i < replaySteps; i++) stepWorld(bankWorld, 1 / 60, IDLE, IDLE);
  assert.equal(bankWorld.freeThrow?.active, true);
  for (let i = 0; i < 16; i++) stepWorld(bankWorld, 1 / 60, IDLE, IDLE);
  if (bankWorld.freeThrow) {
    bankWorld.freeThrow.meterPos = 0.08; // Missed timing!
  }
  stepWorld(
    bankWorld,
    1 / 60,
    { actionHeld: true, actionJustPressed: true, actionJustReleased: false, leanDir: 0 },
    IDLE,
  );
  // Simulate a lucky rim-bounce / bank drop straight through the hoop!
  bankWorld.ball.x = bHoop.rimX;
  bankWorld.ball.y = bHoop.rimY + 0.3;
  bankWorld.ball.vx = 0;
  bankWorld.ball.vy = -4.5;
  bankWorld.ball.clearedRimTop = true;
  for (let i = 0; i < 15; i++) stepWorld(bankWorld, 1 / 60, IDLE, IDLE);
  assert.equal(bankWorld.blueScore, 2, 'Even with missed FT timing, if the ball goes in it MUST award +1 point!');
  assert.equal(bankWorld.matchStats.andOnes, 1);
});

test('backboard top edge bounces slightly-over shots cleanly and calls Out of Bounds when thrown way over backboard', () => {
  // Slightly above backboard top -> bounces back into court (NO OOB)
  const bounceWorld = createWorld({ mode: '1p', chaosEnabled: false });
  bounceWorld.tipoffFreezeTimer = 0;
  const rightHoop = bounceWorld.hoops[1];
  bounceWorld.ball.holderId = null;
  bounceWorld.ball.lastTouchTeam = 'blue';
  bounceWorld.ball.x = rightHoop.backboardX - 0.16;
  bounceWorld.ball.y = rightHoop.backboardTopY + 0.35;
  bounceWorld.ball.vx = 4.2;
  bounceWorld.ball.vy = 0.5;

  let bounceOob = false;
  for (let i = 0; i < 8; i++) {
    stepWorld(bounceWorld, 1 / 60, IDLE, IDLE);
    if (bounceWorld.events.some((e) => e.type === 'out_of_bounds')) bounceOob = true;
  }
  assert.equal(bounceOob, false, 'Shot just slightly over backboard must bounce off cleanly instead of OOB');
  assert.ok(bounceWorld.ball.vx < 0, 'Slightly-over shot must bounce back into the court');

  // WAY over backboard -> calls OUT OF BOUNDS!
  const oobWorld = createWorld({ mode: '1p', chaosEnabled: false });
  oobWorld.tipoffFreezeTimer = 0;
  const oHoop = oobWorld.hoops[1];
  oobWorld.ball.holderId = null;
  oobWorld.ball.lastTouchTeam = 'blue';
  oobWorld.ball.x = oHoop.backboardX + 0.05;
  oobWorld.ball.y = oHoop.backboardTopY + 1.25;
  oobWorld.ball.vx = 4.0;
  oobWorld.ball.vy = 1.0;

  let sawOob = false;
  for (let i = 0; i < 6; i++) {
    stepWorld(oobWorld, 1 / 60, IDLE, IDLE);
    if (oobWorld.events.some((e) => e.type === 'out_of_bounds')) sawOob = true;
  }
  assert.equal(sawOob, true, 'Ball thrown way over backboard must call OUT OF BOUNDS');
  assert.equal(oobWorld.banner, null, 'Non-scoring events like Out of Bounds must not show a score header banner');
  assert.equal(oobWorld.ball.holderId, null, 'OOB must NOT instantly hand the ball to a player');
  assert.ok(
    oobWorld.inboundCountdownTimer > 1.8 && oobWorld.inboundCountdownTimer <= OOB_INBOUND_COUNTDOWN,
    `OOB must start inbound countdown timer, got ${oobWorld.inboundCountdownTimer}`,
  );
  assert.equal(oobWorld.inboundTeam, 'red', 'Blue knocking ball OOB gives Red inbound side');

  // Step through full inbound countdown -> ball drops live!
  const dropSteps = Math.ceil((OOB_INBOUND_COUNTDOWN + 0.15) * 60);
  for (let i = 0; i < dropSteps; i++) {
    stepWorld(oobWorld, 1 / 60, IDLE, IDLE);
  }
  assert.equal(oobWorld.inboundCountdownTimer, 0, 'Inbound countdown must finish and drop ball live');

  // Lean shooting never fires backward
  const leanWorld = createWorld({ mode: '1p', chaosEnabled: false });
  leanWorld.tipoffFreezeTimer = 0;
  const blue = leanWorld.players[0];
  blue.x = -2.0;
  blue.vx = -6.5;
  blue.angle = 0.85;
  blue.hasBall = true;
  blue.chargeTime = 0.42;
  leanWorld.ball.holderId = blue.id;

  const shot = computeShotVelocity(leanWorld, blue, false);
  assert.ok(shot.vx > 0, `Blue shot while leaning backward must travel toward right hoop (+X), got vx=${shot.vx}`);

  stepWorld(
    leanWorld,
    1 / 60,
    { actionHeld: false, actionJustPressed: false, actionJustReleased: true, leanDir: -1 },
    IDLE,
  );
  for (let i = 0; i < 10; i++) stepWorld(leanWorld, 1 / 60, IDLE, IDLE);
  assert.ok(leanWorld.ball.vx > 0, `Released fadeaway ball must keep moving toward hoop (+X), got vx=${leanWorld.ball.vx}`);
});

test('Chaos mode includes Tall, Short, and Medium basket height modes, and Shop unlocks Effects & Trails', () => {
  assert.ok(CHAOS_MODIFIER_POOL.includes('tall_rim'));
  assert.ok(CHAOS_MODIFIER_POOL.includes('short_rim'));
  assert.ok(CHAOS_MODIFIER_POOL.includes('medium_rim'));
  assert.ok(MODIFIERS.tall_rim.hoopHeightOffset > 0.5);
  assert.ok(MODIFIERS.short_rim.hoopHeightOffset < -0.5);
  assert.equal(MODIFIERS.medium_rim.hoopHeightOffset, 0);

  const easyWorld = createWorld({ mode: '1p', difficulty: 'easy' });
  const easyTipInput = computeAiTeamInput(easyWorld, 'red', 1 / 60, makeSeededRng(1));
  assert.equal(easyTipInput.actionHeld, false, 'Easy AI must not jump during tip-off');
  assert.ok(DIFFICULTIES.easy.tipoffDelay > DIFFICULTIES.normal.tipoffDelay);
  assert.ok(DIFFICULTIES.normal.tipoffDelay > DIFFICULTIES.hard.tipoffDelay);
  assert.ok(DIFFICULTIES.hard.tipoffDelay > DIFFICULTIES.extreme.tipoffDelay);

  // Shop: buy & equip Dunk, Effect, and Green Trail
  const shop = createDefaultShopState();
  const buyWindmill = purchaseOrEquipCosmetic(shop, 'windmill');
  assert.equal(buyWindmill.action, 'purchased');
  assert.equal(buyWindmill.next.equipped.dunk, 'windmill');

  const richShop = { ...buyWindmill.next, coins: 400 };
  const buyFx = purchaseOrEquipCosmetic(richShop, 'fx_electric');
  assert.equal(buyFx.action, 'purchased');
  assert.equal(buyFx.next.equipped.effect, 'fx_electric');

  const buyTrail = purchaseOrEquipCosmetic(buyFx.next, 'trail_flame');
  assert.equal(buyTrail.action, 'purchased');
  assert.equal(buyTrail.next.equipped.trail, 'trail_flame');

  const match = createEmptyMatchStats();
  match.points = 5;
  match.blocks = 2;
  match.steals = 1;
  match.dunks = 2;
  match.shotsMade = 4;
  match.shotsAttempted = 5;
  match.andOnes = 1;
  const breakdown = calculateMatchCoinBreakdown('hard', true, match);
  // Sandbox 1v1 coin rewards are intentionally much lower than Story/Dungeon payouts
  assert.ok(breakdown.total > 0 && breakdown.total <= 95, `Expected lowered sandbox 1v1 payout, got ${breakdown.total}`);

  const career = recordMatchStats(createDefaultStats(), true, match);
  assert.equal(career.totalBlocks, 2);
  assert.equal(career.totalSteals, 1);
  assert.equal(career.totalShotsMade, 4);
  assert.equal(career.totalShotsAttempted, 5);
  assert.equal(checkMatchWinner(5, 3, 5), 'blue');
});

test('guaranteed green shots score even from deep range, while green window shrinks continuously with distance', () => {
  const world = createWorld({ mode: 'my_court', courtSize: 'long', chaosEnabled: false });
  world.tipoffFreezeTimer = 0;
  const blue = world.players[0];

  // Continuous narrowing across close -> mid -> deep
  blue.x = 3.5;
  const closeW = evaluateShotMeter(world, blue, 0);
  blue.x = -1.5;
  const midW = evaluateShotMeter(world, blue, 0);
  blue.x = -6.5;
  const deepW = evaluateShotMeter(world, blue, 0);

  const wClose = closeW.sweetEnd - closeW.sweetStart;
  const wMid = midW.sweetEnd - midW.sweetStart;
  const wDeep = deepW.sweetEnd - deepW.sweetStart;
  assert.ok(wClose > wMid && wMid > wDeep, `Green window must narrow with distance (${wClose} > ${wMid} > ${wDeep})`);

  // Shoot a guaranteed GREEN from deep backcourt -> must drop through the hoop!
  blue.x = -5.8;
  blue.y = 1.3;
  blue.vx = 0;
  blue.vy = 0;
  blue.hasBall = true;
  blue.chargeTime = 0;
  world.ball.holderId = blue.id;

  const targetW = evaluateShotMeter(world, blue, 0);
  const greenHold = ((targetW.sweetStart + targetW.sweetEnd) * 0.5) * SHOT_METER_MAX_TIME;
  const frames = Math.round(greenHold * 60);
  for (let i = 0; i < frames; i++) {
    stepWorld(
      world,
      1 / 60,
      { actionHeld: true, actionJustPressed: i === 0, actionJustReleased: false, leanDir: 0 },
      IDLE,
    );
  }
  stepWorld(
    world,
    1 / 60,
    { actionHeld: false, actionJustPressed: false, actionJustReleased: true, leanDir: 0 },
    IDLE,
  );
  assert.equal(world.shotMeter.lastGrade, 'PERFECT');
  assert.equal(world.ball.isGuaranteedGreen, true, 'Perfect green release must flag isGuaranteedGreen');

  for (let i = 0; i < 180 && world.blueScore === 0; i++) {
    stepWorld(world, 1 / 60, IDLE, IDLE);
  }
  assert.equal(world.blueScore, 1, 'Guaranteed green shot from deep range must go in!');
});

test('leaning left produces a higher shot arc and leaning right produces a slightly flatter arc', () => {
  const world = createWorld({ mode: 'my_court', chaosEnabled: false });
  const blue = world.players[0];
  blue.x = -1.5;
  blue.y = 1.3;
  blue.chargeTime = 0.45;

  blue.lastLeanDir = 0;
  const neutral = computeShotVelocity(world, blue, false, Math.random, 0);
  blue.lastLeanDir = -1;
  const leanLeft = computeShotVelocity(world, blue, false, Math.random, 0);
  blue.lastLeanDir = 1;
  const leanRight = computeShotVelocity(world, blue, false, Math.random, 0);

  assert.ok(
    leanLeft.vy > neutral.vy + 0.4,
    `Leaning left vy (${leanLeft.vy.toFixed(2)}) must be higher than neutral (${neutral.vy.toFixed(2)})`,
  );
  assert.ok(
    leanRight.vy < neutral.vy - 0.15,
    `Leaning right vy (${leanRight.vy.toFixed(2)}) must be slightly less high than neutral (${neutral.vy.toFixed(2)})`,
  );
});

test('close-basket layups trigger when defender prevents dunk, with Green Jelly Lay on perfect timing', () => {
  const world = createWorld({ mode: '2p', chaosEnabled: false });
  world.tipoffFreezeTimer = 0;
  const blue = world.players[0];
  const red = world.players[1];
  const rightHoop = world.hoops[1];

  // Position blue close to rim with defender right there (contest >= 40 blocks dunk, enables layup!)
  blue.x = rightHoop.rimX - 1.5;
  blue.y = 1.3;
  blue.hasBall = true;
  blue.stealImmunityTimer = 2.0;
  world.ball.holderId = blue.id;

  red.x = rightHoop.rimX - 0.7;
  red.y = 1.5;
  red.stealCooldown = 2.0;
  red.isHoldingAction = true;
  red.armAngle = -0.1;

  const contest = computeShotContest(world, blue);
  assert.ok(contest.percent >= 40, `Expected high contest >= 40%, got ${contest.percent}%`);
  assert.equal(canTriggerDunk(world, blue, contest.percent), false, 'Contested defender must prevent dunk');
  assert.equal(canTriggerLayup(world, blue, contest.percent), true, 'Close contested shot must trigger layup');

  // Time into the green window with deterministic RNG (no random posterizer) -> triggers flashy GREEN JELLY LAY!
  const noPosterRng = () => 0.99;
  const evalW = evaluateShotMeter(world, blue, contest.percent);
  const holdFrames = Math.round(((evalW.sweetStart + evalW.sweetEnd) * 0.5) * SHOT_METER_MAX_TIME * 60);
  for (let i = 0; i < holdFrames; i++) {
    blue.x = rightHoop.rimX - 1.5;
    red.x = rightHoop.rimX - 0.7;
    red.y = Math.max(1.5, blue.y);
    stepWorld(
      world,
      1 / 60,
      { actionHeld: true, actionJustPressed: i === 0, actionJustReleased: false, leanDir: 0 },
      { actionHeld: true, actionJustPressed: i === 0, actionJustReleased: false, leanDir: 0 },
      noPosterRng,
    );
  }
  const liveContest = computeShotContest(world, blue);
  const liveWindow = evaluateShotMeter(world, blue, liveContest.percent);
  blue.chargeTime = ((liveWindow.sweetStart + liveWindow.sweetEnd) * 0.5) * SHOT_METER_MAX_TIME;
  stepWorld(
    world,
    1 / 60,
    { actionHeld: false, actionJustPressed: false, actionJustReleased: true, leanDir: 0 },
    { actionHeld: true, actionJustPressed: false, actionJustReleased: false, leanDir: 0 },
    noPosterRng,
  );

  assert.equal(blue.layupPhase, 'jelly', 'Green close contested layup must trigger jelly layup pose');
  assert.equal(world.ball.isJellyLay, true, 'Green layup must flag isJellyLay');
  assert.ok(world.events.some((e) => e.type === 'jelly_lay'), 'Green jelly lay must emit jelly_lay event');

  // Verify non-green layups inside the logo use the one-arm underhand scoop style
  blue.hasBall = true;
  world.ball.holderId = blue.id;
  blue.chargeTime = MIN_SHOT_HOLD_TIME + 0.08; // slightly early (non-green)
  blue.lastLeanDir = -1;
  const highLay = computeShotVelocity(world, blue, false, noPosterRng, 65);
  assert.equal(highLay.layupStyle, 'underhand', 'Logo-inward non-green layups must use one-arm underhand style');
  blue.lastLeanDir = 1;
  const scoop = computeShotVelocity(world, blue, false, noPosterRng, 65);
  assert.equal(scoop.layupStyle, 'underhand', 'Close contested lean-right shot must be an Underhand Scoop');
});

test('60 NBA players + custom roster has accurate height/bulk scaling, Normal AI cannot dunk, and standalone skills category is removed', () => {
  assert.equal(CHARACTER_ROSTER.length, 61, 'Roster must have 60 NBA players (44 stars + 16 role players) + 1 starter custom');
  assert.equal(CHARACTER_ROSTER.filter((c) => c.era === 'modern').length, 38, 'Must have 38 modern era players');
  assert.equal(CHARACTER_ROSTER.filter((c) => c.era === 'legend').length, 22, 'Must have 22 All-Time Legends (21 stars + Robert Horry)');
  assert.equal(
    COSMETIC_CATALOG.some((i) => (i.category as string) === 'skill'),
    false,
    'Standalone skills category must be removed',
  );

  // Height & bulk scaling checks
  const muggsy = getCharacterById('char_muggsy');
  const curry = getCharacterById('char_curry');
  const standard = getCharacterById('char_custom');
  const shaq = getCharacterById('char_shaq');
  const wemby = getCharacterById('char_wemby');

  assert.ok(muggsy.heightScale < curry.heightScale, 'Muggsy must be noticeably smaller than guards');
  assert.ok(curry.heightScale < standard.heightScale, 'Guards <= 6\'5" must be slightly smaller than standard');
  assert.ok(curry.heightScale >= 0.93, 'Regular guards must only be slightly smaller');
  assert.ok(standard.heightScale < shaq.heightScale, 'Bigs 6\'10"+ must be slightly taller than standard');
  assert.ok(shaq.heightScale < wemby.heightScale, 'Wemby must be slightly taller than other bigs');
  assert.ok(shaq.widthScale > 1.25 && shaq.widthScale > wemby.widthScale, 'Bulky stars like Shaq must be visibly bulkier than slim Wemby');

  // Normal AI cannot dunk
  assert.equal(DIFFICULTIES.normal.canDunk, false, 'Normal AI must not be able to dunk');
  assert.equal(DIFFICULTIES.normal.dunkAggression, 0);
  const normWorld = createWorld({ mode: '1p', difficulty: 'normal', chaosEnabled: false });
  normWorld.tipoffFreezeTimer = 0;
  const redNorm = normWorld.players[1];
  const leftHoop = normWorld.hoops[0];
  redNorm.grounded = false;
  redNorm.x = leftHoop.rimX + 0.5;
  redNorm.y = leftHoop.rimY - 0.1;
  assert.equal(canTriggerDunk(normWorld, redNorm, 0), false, 'Normal AI must NEVER trigger a dunk');
});

test('character-bound variable cooldown (4-10s) signature abilities enforce trigger prerequisites and execute authentic physics effects', () => {
  const wembyCd = getCharacterById('char_wemby').abilityCooldown;
  const carusoCd = getCharacterById('char_caruso').abilityCooldown;
  assert.ok(wembyCd >= 8.5 && wembyCd <= 10.0, 'Mythic OP skill must sit near 9-10s cooldown');
  assert.ok(carusoCd >= 4.0 && carusoCd <= 6.5, 'Common role player skill must have shorter 4-6.5s cooldown');

  // Disabled guard
  const offWorld = createWorld({ mode: '1p', skillsEnabled: false, activeCharacterId: 'char_wemby' });
  offWorld.tipoffFreezeTimer = 0;
  assert.equal(triggerPlayerSkill(offWorld, offWorld.players[0]), false, 'Abilities OFF must block activation');

  // Wemby: Alien Reach (1.6x arm stretch + character-specific cooldown)
  const wembyWorld = createWorld({ mode: '1p', skillsEnabled: true, activeCharacterId: 'char_wemby' });
  wembyWorld.tipoffFreezeTimer = 0;
  const wP = wembyWorld.players[0];
  assert.equal(triggerPlayerSkill(wembyWorld, wP), true);
  assert.equal(wP.armStretchScale, 1.6, 'Wemby Alien Reach must extend arms to 1.6x');
  assert.equal(wP.abilityCooldown, wembyCd);
  assert.equal(triggerPlayerSkill(wembyWorld, wP), false, 'Cannot re-trigger while on cooldown');

  // Luka: Slow-Mo Stepback (requires holding ball, triggers 1.0s slow-mo)
  const lukaWorld = createWorld({ mode: '1p', skillsEnabled: true, activeCharacterId: 'char_luka' });
  lukaWorld.tipoffFreezeTimer = 0;
  const lP = lukaWorld.players[0];
  lP.hasBall = false;
  assert.equal(canActivateCharacterAbility(lukaWorld, lP).ready, false, 'Luka ability requires holding ball');
  lP.hasBall = true;
  lukaWorld.ball.holderId = lP.id;
  assert.equal(triggerPlayerSkill(lukaWorld, lP), true);
  assert.equal(lukaWorld.slomoTimer, 1.0, 'Luka Stepback must activate 1.0s slow-mo');

  // Shai: Silky Float (requires mid-air, sets 1.5s low-gravity)
  const shaiWorld = createWorld({ mode: '1p', skillsEnabled: true, activeCharacterId: 'char_shai' });
  shaiWorld.tipoffFreezeTimer = 0;
  const sP = shaiWorld.players[0];
  sP.grounded = true;
  assert.equal(canActivateCharacterAbility(shaiWorld, sP).ready, false, 'Shai ability requires being mid-air');
  sP.grounded = false;
  sP.y = 2.6;
  assert.equal(triggerPlayerSkill(shaiWorld, sP), true);
  assert.equal(sP.lowGravTimer, 1.5);

  // Curry: Logo Magnet (requires behind half-court + ball)
  const curryWorld = createWorld({ mode: '1p', skillsEnabled: true, activeCharacterId: 'char_curry' });
  curryWorld.tipoffFreezeTimer = 0;
  const cP = curryWorld.players[0];
  cP.hasBall = true;
  curryWorld.ball.holderId = cP.id;
  cP.x = 2.0; // frontcourt -> blocked
  assert.equal(canActivateCharacterAbility(curryWorld, cP).ready, false, 'Curry Logo Magnet requires behind half-court');
  cP.x = -2.2; // backcourt -> ready!
  assert.equal(triggerPlayerSkill(curryWorld, cP), true);

  // Shaq: Backboard Breaker (requires under hoop, shatters glass)
  const shaqWorld = createWorld({ mode: '1p', skillsEnabled: true, activeCharacterId: 'char_shaq' });
  shaqWorld.tipoffFreezeTimer = 0;
  const shP = shaqWorld.players[0];
  shP.hasBall = true;
  shaqWorld.ball.holderId = shP.id;
  shP.x = shaqWorld.hoops[1].rimX - 1.2;
  shP.y = 2.1;
  assert.equal(triggerPlayerSkill(shaqWorld, shP), true);
  assert.equal(shaqWorld.backboardShatteredSide, 1, 'Shaq Backboard Breaker must shatter target glass');

  // MJ: Hang-Time Hover (mid-air -> 0.75s hover)
  const mjWorld = createWorld({ mode: '1p', skillsEnabled: true, activeCharacterId: 'char_mj' });
  mjWorld.tipoffFreezeTimer = 0;
  const mP = mjWorld.players[0];
  mP.grounded = false;
  mP.y = 2.8;
  assert.equal(triggerPlayerSkill(mjWorld, mP), true);
  assert.equal(mP.hoverTimer, 0.75);

  // Muggsy: Pocket Rocket (requires opponent holding ball on floor -> sets miniZipTimer)
  const mugWorld = createWorld({ mode: '1p', skillsEnabled: true, activeCharacterId: 'char_muggsy' });
  mugWorld.tipoffFreezeTimer = 0;
  const mgP = mugWorld.players[0];
  const mgOpp = mugWorld.players[1];
  mgOpp.hasBall = true;
  mgOpp.grounded = true;
  mugWorld.ball.holderId = mgOpp.id;
  assert.equal(triggerPlayerSkill(mugWorld, mgP), true);
  assert.ok(mgP.miniZipTimer > 0, 'Muggsy Pocket Rocket must activate speed burst');
});

test('guaranteed green shots can be caught/snatched out of mid-air by a jumping defender', () => {
  const world = createWorld({ mode: '2p', chaosEnabled: false });
  world.tipoffFreezeTimer = 0;
  const blue = world.players[0];
  const red = world.players[1];
  blue.x = -4.5;
  red.x = 0.0;
  red.y = 2.6;
  red.grounded = false;
  red.grabCooldown = 0;
  red.isHoldingAction = true;
  red.armAngle = 0.1;

  // Put a guaranteed green shot in flight directly into Red's hands
  world.ball.holderId = null;
  world.ball.lastShooterId = blue.id;
  world.ball.lastTouchTeam = 'blue';
  world.ball.isGreenShot = true;
  world.ball.isGuaranteedGreen = true;
  world.ball.unblockableShot = false;
  world.ball.shotBlockableTimer = 0.6;
  world.ball.vx = 6.5;
  world.ball.vy = 2.2;
  const redHand = getPlayerHandPosition(red, -1);
  world.ball.x = redHand.x;
  world.ball.y = redHand.y;

  stepWorld(
    world,
    1 / 60,
    IDLE,
    { actionHeld: true, actionJustPressed: false, actionJustReleased: false, leanDir: 0 },
  );

  assert.equal(world.ball.holderId, red.id, 'Jumping defender intercepting a green shot must catch/snatch it');
  assert.equal(red.hasBall, true);
  assert.equal(world.ball.isGuaranteedGreen, false, 'Caught green shot must clear guaranteed green flag');
  assert.equal(world.ball.isGreenShot, false, 'Caught green shot must clear green trail flag');
});

test('Posterizer uses equipped dunk & player FX, AI posterizer is much harder, Finishing FX zooms camera onto hoop, and post-match slow-mo lasts 4 seconds', () => {
  assert.equal(MATCH_END_SLOMO_DURATION, 4.0, 'Post-match slow-motion must last 4.0 seconds');

  const world = createWorld({
    mode: '1p',
    difficulty: 'normal',
    activeDunkAnim: 'spin_360',
    activeEffectId: 'fx_cosmic',
    activeFinishingId: 'fin_lightning_strike',
    finishingEffectsEnabled: true,
    targetScore: 1,
    chaosEnabled: false,
  });
  world.tipoffFreezeTimer = 0;
  const blue = world.players[0];
  const red = world.players[1];
  const rightHoop = world.hoops[1];

  // Harder AI posterizer checks
  assert.ok(AI_POSTERIZER_CHANCE <= POSTERIZER_CHANCE * 0.35, 'AI posterizer chance must be much lower than player');
  red.x = world.hoops[0].rimX + 1.2;
  red.y = 2.4;
  red.grounded = false;
  blue.x = world.hoops[0].rimX + 0.5;
  assert.equal(canTriggerPosterizer(world, red), null, 'Normal AI must not trigger posterizer dunks');

  // Player posterizer binds equipped dunk & effect
  blue.x = rightHoop.rimX - 1.4;
  blue.y = 2.5;
  blue.grounded = false;
  blue.hasBall = true;
  world.ball.holderId = blue.id;
  red.x = rightHoop.rimX - 0.55;
  red.y = 1.6;
  startPosterizerCutscene(world, blue, red);
  assert.equal(world.posterizer?.dunkAnimId, 'spin_360');
  assert.equal(world.posterizer?.effectId, 'fx_cosmic');

  // Finishing FX zoom-in camera & 4s Post-Match Slow-Mo finale
  const scoreWorld = createWorld({
    mode: '1p',
    activeFinishingId: 'fin_black_hole',
    finishingEffectsEnabled: true,
    targetScore: 1,
    chaosEnabled: false,
  });
  scoreWorld.tipoffFreezeTimer = 0;
  const sHoop = scoreWorld.hoops[1];
  scoreWorld.ball.holderId = null;
  scoreWorld.ball.lastShooterId = scoreWorld.players[0].id;
  scoreWorld.ball.clearedRimTop = true;
  scoreWorld.ball.x = sHoop.rimX;
  scoreWorld.ball.y = sHoop.rimY + 0.3;
  scoreWorld.ball.vy = -6.0;

  let sawFinishingFx = false;
  let sawCameraZoom = false;
  for (let i = 0; i < 12; i++) {
    stepWorld(scoreWorld, 1 / 60, IDLE, IDLE);
    if (scoreWorld.events.some((e) => e.type === 'finishing_fx' && e.finishingId === 'fin_black_hole')) {
      sawFinishingFx = true;
    }
    if (scoreWorld.finishingCamera?.active && scoreWorld.finishingCamera.hoopSide === 1) {
      sawCameraZoom = true;
    }
  }
  assert.equal(sawFinishingFx, true, 'Score must emit finishing_fx with equipped finishing effect');
  assert.equal(sawCameraZoom, true, 'Finishing FX must activate camera zoom-in onto scored basket');
  assert.equal(scoreWorld.winner, 'blue', 'Winning bucket sets winner');
  assert.ok(scoreWorld.matchEndSloMoTimer > 3.5, 'Winning bucket must start 4-second post-match slow-mo timer');
  assert.equal(scoreWorld.matchEndReady, false, 'Win/Defeat modal must wait until 4s slow-mo finishes');

  // Advance past 4.0s MATCH_END_SLOMO_DURATION -> matchEndReady flips to true!
  const slomoSteps = Math.ceil((MATCH_END_SLOMO_DURATION + 0.2) * 60);
  for (let i = 0; i < slomoSteps; i++) {
    stepWorld(scoreWorld, 1 / 60, IDLE, IDLE);
  }
  assert.equal(scoreWorld.matchEndReady, true, 'matchEndReady must become true after 4s slow-mo finale ends');

  // My Court Finishing FX OFF suppresses finishing_fx event & zoom camera
  const offFxWorld = createWorld({
    mode: 'my_court',
    finishingEffectsEnabled: false,
    chaosEnabled: false,
  });
  offFxWorld.tipoffFreezeTimer = 0;
  offFxWorld.ball.holderId = null;
  offFxWorld.ball.lastShooterId = offFxWorld.players[0].id;
  offFxWorld.ball.clearedRimTop = true;
  offFxWorld.ball.x = offFxWorld.hoops[1].rimX;
  offFxWorld.ball.y = offFxWorld.hoops[1].rimY + 0.3;
  offFxWorld.ball.vy = -6.0;
  let suppressedSawFx = false;
  for (let i = 0; i < 12; i++) {
    stepWorld(offFxWorld, 1 / 60, IDLE, IDLE);
    if (offFxWorld.events.some((e) => e.type === 'finishing_fx')) suppressedSawFx = true;
  }
  assert.equal(suppressedSawFx, false, 'Finishing FX OFF must suppress finishing_fx events');
  assert.equal(offFxWorld.finishingCamera, null, 'Finishing FX OFF must not zoom camera');
});

test('Free Throw Space-spam distraction works, and RPG Inventory / Shop buys & equips characters, gear, and finishing FX', () => {
  const world = createWorld({ mode: '1p', chaosEnabled: false });
  world.tipoffFreezeTimer = 0;
  startFreeThrow(world, 'red', world.players[1].id);
  assert.equal(world.freeThrow?.active, true);
  assert.equal(world.freeThrow?.distractionMeter, 0);

  let sawDistractEvent = false;
  for (let i = 0; i < 5; i++) {
    stepWorld(
      world,
      1 / 60,
      { ...IDLE, distractJustPressed: true },
      IDLE,
    );
    if (world.events.some((e) => e.type === 'distract')) sawDistractEvent = true;
  }
  assert.equal(sawDistractEvent, true, 'Space spam by defender must emit distract event');
  assert.ok((world.freeThrow?.distractionMeter ?? 0) >= 0.45, 'Distraction meter must climb on Space spam');
  assert.ok((world.freeThrow?.distractShake ?? 0) > 0, 'Distraction must trigger bar shake');

  // Catalog completeness: 61 characters (60 NBA players + custom), 6 finishing FX, 5 player FX, headgear & sneakers
  assert.equal(COSMETIC_CATALOG.filter((i) => i.category === 'character').length, 61);
  assert.equal(COSMETIC_CATALOG.filter((i) => i.category === 'finishing').length, 6);
  assert.equal(COSMETIC_CATALOG.filter((i) => i.category === 'effect').length, 5);
  assert.ok(COSMETIC_CATALOG.filter((i) => i.category === 'headgear').length >= 5);
  assert.ok(COSMETIC_CATALOG.filter((i) => i.category === 'sneaker').length >= 4);

  const shop = { ...createDefaultShopState(), coins: 1500 };
  const buyMj = purchaseOrEquipCosmetic(shop, 'char_mj');
  assert.equal(buyMj.action, 'purchased');
  assert.equal(buyMj.next.equipped.character, 'char_mj');

  const buyCrown = purchaseOrEquipCosmetic(buyMj.next, 'crown');
  assert.equal(buyCrown.action, 'purchased');
  assert.equal(buyCrown.next.equipped.headgear, 'crown');

  const buySneaker = purchaseOrEquipCosmetic(buyCrown.next, 'gold_shimmer');
  assert.equal(buySneaker.action, 'purchased');
  assert.equal(buySneaker.next.equipped.sneaker, 'gold_shimmer');

  const buyFin = purchaseOrEquipCosmetic(buySneaker.next, 'fin_lightning_strike');
  assert.equal(buyFin.action, 'purchased');
  assert.equal(buyFin.next.equipped.finishing, 'fin_lightning_strike');

  // Jersey cosmetic category must be completely removed
  assert.equal(
    COSMETIC_CATALOG.some((i) => (i.category as string) === 'jersey'),
    false,
    'Jersey cosmetic category must be completely removed',
  );
});

test('all 45 roster stars have positions, Shooting Grip (ARC), separate internal defense stats, and position rebalances', () => {
  const wemby = getCharacterById('char_wemby');
  const curry = getCharacterById('char_curry');
  const shaq = getCharacterById('char_shaq');
  const mj = getCharacterById('char_mj');
  const kobe = getCharacterById('char_kobe');

  // Exact ARC (Shooting Grip) spot checks
  assert.equal(wemby.stats.arc, 8);
  assert.equal(curry.stats.arc, 25);
  assert.equal(shaq.stats.arc, -25);
  assert.equal(mj.stats.arc, 13);

  // Shaq extreme paint dominance & worst shooting possible
  assert.equal(shaq.position, 'C');
  assert.equal(shaq.stats.sht, -40);
  assert.equal(shaq.stats.grn, -20);
  assert.equal(shaq.stats.ft, -50);
  assert.equal(shaq.stats.lay, 25);
  assert.equal(shaq.stats.dnk, 30);

  // Wemby keeps quick speed & shooting among centers, while other centers are nerfed
  assert.equal(wemby.position, 'C');
  assert.ok(wemby.stats.spd > shaq.stats.spd + 10);
  assert.ok(wemby.stats.sht > shaq.stats.sht + 35);

  // Guard defense nerf except elite guard defenders (Kobe & MJ)
  assert.ok(computeDefenseStat(kobe.stats) > computeDefenseStat(curry.stats) + 20);
  assert.ok(computeDefenseStat(mj.stats) > computeDefenseStat(curry.stats) + 20);

  // Every character has valid position & numeric stat bounds
  const validPos = new Set(['PG', 'SG', 'SF', 'PF', 'C']);
  for (const ch of CHARACTER_ROSTER) {
    assert.ok(validPos.has(ch.position), `${ch.id} must have a valid position`);
    assert.ok(ch.stats.arc >= -25 && ch.stats.arc <= 25);
    assert.ok(ch.stats.sht >= -40 && ch.stats.sht <= 25);
    assert.ok(ch.stats.lay >= -25 && ch.stats.lay <= 30);
    assert.ok(ch.stats.dnk >= -25 && ch.stats.dnk <= 35);
    assert.ok(ch.stats.grn >= -20 && ch.stats.grn <= 15);
    assert.ok(ch.stats.ft >= -50 && ch.stats.ft <= 50);
    assert.equal(typeof ch.stats.steal, 'number');
    assert.equal(typeof ch.stats.block, 'number');
    assert.equal(typeof ch.stats.cnt, 'number');
  }

  // GRN stat widens green window (Curry vs Shaq)
  const curryWorld = createWorld({ mode: 'my_court', activeCharacterId: 'char_curry', chaosEnabled: false });
  const shaqWorld = createWorld({ mode: 'my_court', activeCharacterId: 'char_shaq', chaosEnabled: false });
  curryWorld.players[0].x = -1.5;
  shaqWorld.players[0].x = -1.5;
  const curryGreen = evaluateShotMeter(curryWorld, curryWorld.players[0], 0);
  const shaqGreen = evaluateShotMeter(shaqWorld, shaqWorld.players[0], 0);
  assert.ok(
    curryGreen.sweetEnd - curryGreen.sweetStart > shaqGreen.sweetEnd - shaqGreen.sweetStart,
    'Curry must have a noticeably wider green window than Shaq',
  );

  // FT stat widens free throw target zone (Curry vs Shaq)
  startFreeThrow(curryWorld, 'blue', curryWorld.players[0].id);
  startFreeThrow(shaqWorld, 'blue', shaqWorld.players[0].id);
  const curryFtSpan = (curryWorld.freeThrow?.sweetEnd ?? 0) - (curryWorld.freeThrow?.sweetStart ?? 0);
  const shaqFtSpan = (shaqWorld.freeThrow?.sweetEnd ?? 0) - (shaqWorld.freeThrow?.sweetStart ?? 0);
  assert.ok(
    curryFtSpan > shaqFtSpan,
    `Curry FT zone (${curryFtSpan.toFixed(3)}) must be wider than Shaq FT zone (${shaqFtSpan.toFixed(3)})`,
  );

  // VRT stat boosts vertical jump velocity (MJ vs Jokic)
  const mjWorld = createWorld({ mode: 'my_court', activeCharacterId: 'char_mj', chaosEnabled: false });
  const jokicWorld = createWorld({ mode: 'my_court', activeCharacterId: 'char_jokic', chaosEnabled: false });
  mjWorld.tipoffFreezeTimer = 0;
  jokicWorld.tipoffFreezeTimer = 0;
  stepWorld(
    mjWorld,
    1 / 60,
    { actionHeld: true, actionJustPressed: true, actionJustReleased: false, leanDir: 0 },
    IDLE,
  );
  stepWorld(
    jokicWorld,
    1 / 60,
    { actionHeld: true, actionJustPressed: true, actionJustReleased: false, leanDir: 0 },
    IDLE,
  );
  assert.ok(
    mjWorld.players[0].vy > jokicWorld.players[0].vy + 1.5,
    `MJ (vy=${mjWorld.players[0].vy.toFixed(2)}) must jump much higher than Jokic (vy=${jokicWorld.players[0].vy.toFixed(2)})`,
  );
});

test('2-second lean arc ramp scales with Shooting Grip (ARC), shot meter decays & fumbles when held too long', () => {
  const curryWorld = createWorld({ mode: 'my_court', activeCharacterId: 'char_curry', chaosEnabled: false });
  const shaqWorld = createWorld({ mode: 'my_court', activeCharacterId: 'char_shaq', chaosEnabled: false });
  curryWorld.tipoffFreezeTimer = 0;
  shaqWorld.tipoffFreezeTimer = 0;

  const cP = curryWorld.players[0];
  const sP = shaqWorld.players[0];
  cP.x = -2.0;
  sP.x = -2.0;
  cP.chargeTime = 0.45;
  sP.chargeTime = 0.45;

  // Higher leanArcAccum produces a noticeably higher arc, and Curry (+25 ARC) ramps higher than Shaq (-25 ARC)
  cP.leanArcAccum = 0;
  const neutralC = computeShotVelocity(curryWorld, cP, false, Math.random, 0);
  cP.leanArcAccum = -LEAN_ARC_MAX_TIME;
  const fullHighC = computeShotVelocity(curryWorld, cP, false, Math.random, 0);
  sP.leanArcAccum = -LEAN_ARC_MAX_TIME;
  const fullHighS = computeShotVelocity(shaqWorld, sP, false, Math.random, 0);
  assert.ok(fullHighC.vy > neutralC.vy + 2.0, '2s high lean must dramatically raise shot arc');
  assert.ok(fullHighC.vy > fullHighS.vy + 0.5, 'Curry (+25 ARC) must achieve higher lean arc intensity than Shaq (-25 ARC)');

  // Shot meter decays after passing green and drops/fumbles the ball if held way too long
  const decayWorld = createWorld({ mode: 'my_court', chaosEnabled: false });
  decayWorld.tipoffFreezeTimer = 0;
  const dp = decayWorld.players[0];
  dp.x = -2.2;
  dp.hasBall = true;
  decayWorld.ball.holderId = dp.id;

  let sawDecay = false;
  let sawFumble = false;
  const maxSteps = Math.ceil((SHOT_METER_FUMBLE_TIME + 0.3) * 60);
  for (let i = 0; i < maxSteps; i++) {
    stepWorld(
      decayWorld,
      1 / 60,
      { actionHeld: true, actionJustPressed: i === 0, actionJustReleased: false, leanDir: 0 },
      IDLE,
    );
    if (decayWorld.shotMeter.isDecaying) sawDecay = true;
    if (decayWorld.events.some((e) => e.type === 'fumble')) {
      sawFumble = true;
      break;
    }
  }
  assert.equal(sawDecay, true, 'Holding past top green mark must make the shot meter slide back down');
  assert.equal(sawFumble, true, 'Holding way too long must drop/fumble the live ball');
  assert.equal(dp.hasBall, false, 'Fumbled player must no longer hold the ball');
});

test('logo-inward shots are one-arm layups, Posterizer ragdolls victim, Void Vortex pulls hoop + defender, and 2P spawns P2 star', () => {
  const world = createWorld({
    mode: '2p',
    activeCharacterId: 'char_curry',
    p2CharacterId: 'char_shaq',
    activeFinishingId: 'fin_black_hole',
    chaosEnabled: false,
  });
  world.tipoffFreezeTimer = 0;
  const blue = world.players[0];
  const red = world.players[1];

  // 2P character selection applies to red player
  assert.equal(blue.characterId, 'char_curry');
  assert.equal(red.characterId, 'char_shaq');
  assert.equal(red.jerseyNumber, 34);

  // Layup zone starts PAST the midpoint between center logo and opponent 3-point line (NOT half court)
  const layupLine = getLayupZoneLineX(world, 1);
  const threePtLine = getThreePointLineX(world, 1);
  assert.ok(layupLine > 0.5 && layupLine < threePtLine, 'Layup boundary must lie strictly between center logo and opponent 3PT line');
  blue.x = 0.2;
  assert.equal(isInLayupZone(world, blue), false, 'Just past center logo must NOT be a layup');
  blue.x = layupLine + 0.35;
  assert.equal(isInLayupZone(world, blue), true, 'Past midpoint between center logo and opponent 3PT line must be a layup');

  // Posterizer turns victim into tumbling physics ragdoll
  const rightHoop = world.hoops[1];
  blue.x = rightHoop.rimX - 1.4;
  blue.y = 2.4;
  blue.grounded = false;
  blue.hasBall = true;
  world.ball.holderId = blue.id;
  red.x = rightHoop.rimX - 0.55;
  red.y = 1.6;
  startPosterizerCutscene(world, blue, red);

  let victimRagdolled = false;
  for (let i = 0; i < 140; i++) {
    stepWorld(world, 1 / 60, IDLE, IDLE);
    if (red.ragdollMode === 'poster' && red.ragdollTimer > 0) victimRagdolled = true;
    if (!world.posterizer && world.blueScore > 0) break;
  }
  assert.equal(victimRagdolled, true, 'Posterizer slam must turn opposing defender into a tumbling ragdoll');

  // Void Vortex finishing FX destroys hoop and pulls opposing player toward black hole
  const vortexWorld = createWorld({
    mode: '2p',
    activeFinishingId: 'fin_black_hole',
    finishingEffectsEnabled: true,
    chaosEnabled: false,
  });
  vortexWorld.tipoffFreezeTimer = 0;
  const vHoop = vortexWorld.hoops[1];
  const vRed = vortexWorld.players[1];
  vRed.x = 1.0;
  vRed.y = 1.3;
  vortexWorld.ball.holderId = null;
  vortexWorld.ball.lastShooterId = vortexWorld.players[0].id;
  vortexWorld.ball.clearedRimTop = true;
  vortexWorld.ball.x = vHoop.rimX;
  vortexWorld.ball.y = vHoop.rimY + 0.3;
  vortexWorld.ball.vy = -6.0;

  let pulledIntoVortex = false;
  for (let i = 0; i < 45; i++) {
    stepWorld(vortexWorld, 1 / 60, IDLE, IDLE);
    if (vRed.ragdollMode === 'vortex') pulledIntoVortex = true;
  }
  assert.equal(vHoop.destroyed, true, 'Finishing FX score must mark the scored hoop destroyed');
  assert.equal(vHoop.destroyType, 'fin_black_hole');
  assert.equal(pulledIntoVortex, true, 'Void Vortex must pull the opposing player into the black hole');
});

test('Hoop Story overhaul: post-score opponent ragdoll, bank layups, clamped heads, 5 new chaos modifiers, Dual Lottery & configurable rounds', () => {
  // 1. Configurable Rounds options
  assert.deepEqual(TARGET_SCORE_OPTIONS, [3, 5, 10, 15]);
  const w15 = createWorld({ targetScore: 15, chaosEnabled: false });
  assert.equal(w15.targetScore, 15);

  // 2. Post-score opponent ragdoll
  const scoreWorld = createWorld({ mode: '2p', chaosEnabled: false, finishingEffectsEnabled: false });
  scoreWorld.tipoffFreezeTimer = 0;
  const sBlue = scoreWorld.players[0];
  const sRed = scoreWorld.players[1];
  const rightHoop = scoreWorld.hoops[1];
  scoreWorld.ball.holderId = null;
  scoreWorld.ball.lastShooterId = sBlue.id;
  scoreWorld.ball.clearedRimTop = true;
  scoreWorld.ball.x = rightHoop.rimX;
  scoreWorld.ball.y = rightHoop.rimY + 0.25;
  scoreWorld.ball.vy = -6.0;
  for (let i = 0; i < 10; i++) stepWorld(scoreWorld, 1 / 60, IDLE, IDLE);
  assert.equal(scoreWorld.blueScore, 1);
  assert.equal(sRed.ragdollMode, 'scored_on', 'Opponent must turn ragdolly after getting scored on');
  assert.ok(sRed.ragdollTimer > 1.0, 'Post-score opponent ragdoll timer must engage');

  // 3. Glitch-free clamped bobblehead head angle under heavy spins
  sRed.headAngVel = 95;
  sRed.headAngle = 3.2;
  for (let i = 0; i < 20; i++) stepWorld(scoreWorld, 1 / 60, IDLE, IDLE);
  assert.ok(Math.abs(sRed.headAngle) <= 0.86, `Head angle must stay safely clamped, got ${sRed.headAngle}`);

  // 4. Close non-dunk backboard bank layup flag
  const layWorld = createWorld({ mode: '2p', chaosEnabled: false });
  layWorld.tipoffFreezeTimer = 0;
  const lBlue = layWorld.players[0];
  const lRed = layWorld.players[1];
  const lHoop = layWorld.hoops[1];
  lBlue.x = lHoop.rimX - 1.3;
  lBlue.y = 1.4;
  lBlue.hasBall = true;
  lBlue.stealImmunityTimer = 2.0;
  lBlue.chargeTime = MIN_SHOT_HOLD_TIME + 0.08;
  layWorld.ball.holderId = lBlue.id;
  lRed.x = lHoop.rimX - 0.65;
  lRed.y = 1.6;
  lRed.stealCooldown = 2.0;
  lRed.isHoldingAction = true;
  lRed.armAngle = -0.1;
  stepWorld(
    layWorld,
    1 / 60,
    { actionHeld: false, actionJustPressed: false, actionJustReleased: true, leanDir: 0 },
    { actionHeld: true, actionJustPressed: false, actionJustReleased: false, leanDir: 0 },
    () => 0.99,
  );
  assert.equal(layWorld.ball.isBankLayup, true, 'Close non-dunk layup must aim to bank off the backboard');

  // 5. All 5 new chaos modifiers exist and have valid physics fields
  for (const id of ['wind_gust', 'moon_boots', 'magnet_rim', 'tiny_ball', 'double_rim'] as const) {
    assert.ok(CHAOS_MODIFIER_POOL.includes(id), `Chaos pool must include ${id}`);
    assert.ok(MODIFIERS[id], `MODIFIERS must define ${id}`);
  }
  assert.ok((MODIFIERS.wind_gust.windForce ?? 0) > 0);
  assert.ok((MODIFIERS.moon_boots.jumpMult ?? 1) > 1.2);
  assert.ok((MODIFIERS.magnet_rim.rimMagnet ?? 0) > 0);
  assert.ok(MODIFIERS.tiny_ball.ballRadiusScale < 0.7);
  assert.ok(MODIFIERS.double_rim.ballRestitutionDelta > 0.1);

  // 6. 6-Tier Rarity & Dual Lottery system
  const oddsSum = Object.values(RARITY_ODDS).reduce((a, b) => a + b, 0);
  assert.equal(oddsSum, 100, 'Lottery odds percentages must sum to exactly 100');
  const mythics = CHARACTER_ROSTER.filter((c) => c.rarity === 'mythic');
  assert.equal(mythics.length, 8, 'Must have 8 Mythic icons');
  for (const ch of CHARACTER_ROSTER) {
    assert.ok(
      ch.abilityCooldown >= 4.0 && ch.abilityCooldown <= 10.0,
      `${ch.id} cooldown (${ch.abilityCooldown}s) must be in 4-10s range`,
    );
  }
  assert.equal(LOTTERY_PRICES.character.single, 1000);
  assert.equal(LOTTERY_PRICES.gear_fx.single, 500);

  // Star Lottery & Gear Lottery single spin + duplicate refund verification
  const richShop = { ...createDefaultShopState(), coins: 2000 };
  const spin1 = spinLottery(richShop, 'character', 1, makeSeededRng(42));
  assert.equal(spin1.ok, true);
  assert.equal(spin1.pulls.length, 1);
  assert.equal(spin1.next.coins, 1000 + spin1.totalRefund);

  const spinGear = spinLottery(spin1.next, 'gear_fx', 1, makeSeededRng(99));
  assert.equal(spinGear.ok, true);
  assert.equal(spinGear.pulls.length, 1);
  assert.equal(spinGear.next.coins, spin1.next.coins - 500 + spinGear.totalRefund);

  // Force duplicate refund check when player already owns every item in character pool
  const allCharIds = getLotteryPoolItems('character').map((i) => i.id);
  const fullShop = {
    ...createDefaultShopState(),
    coins: 1200,
    ownedIds: Array.from(new Set([...createDefaultShopState().ownedIds, ...allCharIds])),
  };
  const dupeSpin = spinLottery(fullShop, 'character', 1, makeSeededRng(7));
  assert.equal(dupeSpin.ok, true);
  assert.equal(dupeSpin.pulls[0].isDuplicate, true);
  assert.equal(dupeSpin.pulls[0].refundCoins, RARITY_DUPE_REFUND[dupeSpin.pulls[0].rarity]);
  assert.equal(dupeSpin.next.coins, 200 + dupeSpin.pulls[0].refundCoins);
});

test('Basket Random ground leaning, short-player dunk scaling, DNK posterizer scaling, paint post-up, 5s FT countdown, Story Mode, Dungeon & Featured Shop 0821', () => {
  // 1. Basket Random ground lean: leaning while grounded tilts body WITHOUT sliding horizontally
  const leanWorld = createWorld({ mode: 'my_court', chaosEnabled: false });
  leanWorld.tipoffFreezeTimer = 0;
  const lp = leanWorld.players[0];
  lp.x = -2.0;
  lp.vx = 0;
  lp.grounded = true;
  const startX = lp.x;
  for (let i = 0; i < 18; i++) {
    stepWorld(leanWorld, 1 / 60, { ...IDLE, leanDir: 1 }, IDLE);
  }
  assert.ok(Math.abs(lp.x - startX) < 0.05, `Grounded lean must not slide horizontally, moved ${(lp.x - startX).toFixed(3)}`);
  assert.ok(Math.abs(lp.angle) > 0.08, 'Grounded lean must rotate/tilt the player to aim jumps');

  // 2. Short players (< 6'3") have lower dunk chance; high DNK players have higher posterizer chance
  const mugWorld = createWorld({ mode: 'my_court', activeCharacterId: 'char_muggsy', chaosEnabled: false });
  const curryWorld = createWorld({ mode: 'my_court', activeCharacterId: 'char_curry', chaosEnabled: false });
  const mjWorld = createWorld({ mode: 'my_court', activeCharacterId: 'char_mj', chaosEnabled: false });
  const shaqWorld = createWorld({ mode: 'my_court', activeCharacterId: 'char_shaq', chaosEnabled: false });
  assert.ok(
    getCharacterDunkChance(mugWorld.players[0]) < 0.5,
    'Very short players must have much lower dunk chance',
  );
  assert.ok(
    getCharacterDunkChance(curryWorld.players[0]) < 0.85,
    'Players under 6\'3" must have reduced dunk chance',
  );
  assert.equal(getCharacterDunkChance(shaqWorld.players[0]), 1.0, 'Tall players keep full dunk chance');
  assert.ok(
    getPosterizerChance(shaqWorld, shaqWorld.players[0]) >
      getPosterizerChance(curryWorld, curryWorld.players[0]) &&
      getPosterizerChance(mjWorld, mjWorld.players[0]) >
        getPosterizerChance(curryWorld, curryWorld.players[0]),
    'Elite dunkers must have higher posterizer chance than low-dunk guards',
  );

  // 3. Paint Post-Up engages near paint with defender in front, and lean back launches Fadeaway vs hold Hook Shot
  const postWorld = createWorld({ mode: '2p', chaosEnabled: false });
  postWorld.tipoffFreezeTimer = 0;
  const pBlue = postWorld.players[0];
  const pRed = postWorld.players[1];
  const rightHoop = postWorld.hoops[1];
  pBlue.x = rightHoop.rimX - 2.3;
  pBlue.grounded = true;
  pBlue.hasBall = true;
  pBlue.stealImmunityTimer = 2.0;
  postWorld.ball.holderId = pBlue.id;
  pRed.x = pBlue.x + 1.1;
  pRed.grounded = true;
  pRed.stealCooldown = 2.0;
  stepWorld(postWorld, 1 / 60, IDLE, IDLE);
  assert.equal(pBlue.isPostingUp, true, 'Player near paint with defender directly in front must enter post-up stance');

  pBlue.chargeTime = MIN_SHOT_HOLD_TIME + 0.14;
  stepWorld(
    postWorld,
    1 / 60,
    { actionHeld: false, actionJustPressed: false, actionJustReleased: true, leanDir: -1 },
    IDLE,
  );
  assert.equal(pBlue.postMove, 'fadeaway', 'Leaning back out of post-up must trigger Turnaround Fadeaway');

  // Hook shot when releasing without leaning back
  pBlue.x = rightHoop.rimX - 2.3;
  pBlue.hasBall = true;
  pBlue.grounded = true;
  pBlue.isPostingUp = true;
  pBlue.chargeTime = MIN_SHOT_HOLD_TIME + 0.14;
  postWorld.ball.holderId = pBlue.id;
  stepWorld(
    postWorld,
    1 / 60,
    { actionHeld: false, actionJustPressed: false, actionJustReleased: true, leanDir: 0 },
    IDLE,
  );
  assert.equal(pBlue.postMove, 'hook', 'Releasing out of post-up without leaning back must trigger Paint Hook Shot');

  // 4. Free Throw 5s countdown timer & AI distraction on Easy difficulty
  const ftWorld = createWorld({ mode: '1p', difficulty: 'easy', chaosEnabled: false });
  ftWorld.tipoffFreezeTimer = 0;
  startFreeThrow(ftWorld, 'blue', ftWorld.players[0].id);
  assert.equal(ftWorld.freeThrow?.timeLeft, FREE_THROW_TIME_LIMIT);
  assert.equal(FREE_THROW_TIME_LIMIT, 5.0);
  for (let i = 0; i < 65; i++) stepWorld(ftWorld, 1 / 60, IDLE, IDLE);
  assert.ok((ftWorld.freeThrow?.timeLeft ?? 5) < 4.1, 'FT 5s countdown must tick down');
  assert.ok((ftWorld.freeThrow?.distractCount ?? 0) > 0, 'Easy AI must attempt to distract during player free throws');

  // 5. Rewind replay frame buffer fills during live play
  const repWorld = createWorld({ mode: '2p', chaosEnabled: false });
  repWorld.tipoffFreezeTimer = 0;
  for (let i = 0; i < 40; i++) stepWorld(repWorld, 1 / 60, IDLE, IDLE);
  assert.ok(repWorld.replayBuffer.length >= 30, 'Live play must capture rewind replay snapshots');

  // 6. Story Mode World 1: 6 playable stages + 2 shop huts, auto 15-pt target, locked arena, boss recruit odds 5-20%
  const playableStages = WORLD_1_NODES.filter((n) => n.kind !== 'shop');
  const shopNodes = WORLD_1_NODES.filter((n) => n.kind === 'shop');
  assert.equal(playableStages.length, 6, 'World 1 must have 6 playable stages');
  assert.equal(shopNodes.length, 2, 'World 1 must have 2 Story Lottery Shop huts');
  assert.equal(STORY_TARGET_SCORE, 15);
  const bossStages = playableStages.filter((s) => s.kind === 'boss');
  assert.ok(bossStages.length >= 2);
  for (const boss of bossStages) {
    assert.ok(boss.bossDropChance >= 0.05 && boss.bossDropChance <= 0.2, 'Boss drop chance must sit in 5%-20% range');
  }
  const storyWorld = createWorld({
    mode: 'story',
    arena: ARENAS.beach,
    lockedArenaId: 'beach',
    targetScore: 5, // should still auto-lock to 15 in story mode!
  });
  assert.equal(storyWorld.targetScore, 15, 'Story Mode must automatically lock rounds to 15');
  assert.equal(storyWorld.lockedArenaId, 'beach', 'Story Mode must lock arena to match dialogue venue');

  // 7. Endless Dungeon Mode: Warden every 3rd floor + loot drops
  const f1 = getDungeonFloorConfig(1);
  const f3 = getDungeonFloorConfig(3);
  assert.equal(f1.isBossFloor, false);
  assert.equal(f3.isBossFloor, true);
  assert.ok(f3.coinReward > f1.coinReward);
  const bossLoot = rollDungeonReward(3, createDefaultShopState().ownedIds, makeSeededRng(12));
  assert.ok(bossLoot.coins > 0);
  assert.ok(bossLoot.itemId !== null, 'Boss floor clear must drop gear/dunk/trail/character loot');

  // 8. Main Menu Featured Shop higher direct-buy prices & secret code 0821
  assert.equal(SHOP_SECRET_CODE, '0821');
  assert.ok(FEATURED_SHOP_IDS.length >= 10);
  const curryItem = getCosmeticById('char_curry');
  assert.ok(
    getDirectShopPrice(curryItem) > LOTTERY_PRICES.character.single,
    'Direct shop price for featured stars must be higher than lottery price',
  );
  const buyer = { ...createDefaultShopState(), coins: 12000 };
  const directBuy = purchaseDirectShopItem(buyer, 'char_curry');
  assert.equal(directBuy.action, 'purchased');
  assert.equal(directBuy.next.coins, 12000 - getDirectShopPrice(curryItem));
});





