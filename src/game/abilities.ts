import { getCharacterById } from './characters';
import type {
  CharacterAbilityCheck,
  CharacterId,
  DunkAnimId,
  PhysicsWorld,
  RagdollPlayer,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getOpponent(world: PhysicsWorld, p: RagdollPlayer): RagdollPlayer | null {
  return world.players.find((o) => o.team !== p.team) ?? null;
}

function getTargetHoop(world: PhysicsWorld, p: RagdollPlayer) {
  return p.team === 'blue' ? world.hoops[1] : world.hoops[0];
}

function getOwnHoop(world: PhysicsWorld, p: RagdollPlayer) {
  return p.team === 'blue' ? world.hoops[0] : world.hoops[1];
}

function computeAbilityBallistic(
  world: PhysicsWorld,
  startX: number,
  startY: number,
  targetX: number,
  targetY: number,
  apexBoost: number,
): { vx: number; vy: number } {
  const g = world.arena.gravity;
  const dx = targetX - startX;
  const dist = Math.abs(dx);
  const apexY = Math.max(startY + 0.9, targetY + apexBoost + clamp(dist * 0.14, 0.3, 1.9));
  const vy = Math.sqrt(Math.max(1.2, 2 * g * Math.max(0.35, apexY - startY)));
  const tUp = vy / g;
  const tDown = Math.sqrt(Math.max(0.06, (2 * Math.max(0.25, apexY - targetY)) / g));
  const flightTime = Math.max(0.28, tUp + tDown);
  const dragComp = 1 + world.ball.airDrag * flightTime * 0.48;
  const vx = (dx / flightTime) * dragComp;
  return { vx, vy };
}

function fireAbilityShot(
  world: PhysicsWorld,
  p: RagdollPlayer,
  opts: {
    targetX?: number;
    targetY?: number;
    apexBoost: number;
    isGreen?: boolean;
    isGuaranteedGreen?: boolean;
    isLayup?: boolean;
    isJelly?: boolean;
    unblockable?: boolean;
    logoMagnet?: boolean;
    glassMagnet?: boolean;
    englishMagnet?: boolean;
    heatCheck?: boolean;
    chaosCurve?: boolean;
    pinballFlick?: boolean;
    heavyBall?: boolean;
    spin?: number;
    releaseOffsetY?: number;
  },
): void {
  const ball = world.ball;
  const hoop = getTargetHoop(world, p);
  const startX = p.x + p.facing * 0.55;
  const startY = p.y + (opts.releaseOffsetY ?? 0.65) * p.heightScale;
  const targetX = opts.targetX ?? hoop.rimX;
  const targetY = opts.targetY ?? hoop.rimY + 0.08;

  const vel = computeAbilityBallistic(world, startX, startY, targetX, targetY, opts.apexBoost);

  if (p.team === 'blue') {
    world.matchStats.shotsAttempted += 1;
  }

  p.hasBall = false;
  p.grabCooldown = 0.38;
  p.followThroughTimer = 0.42;
  p.chargeTime = 0;

  ball.holderId = null;
  ball.lastTouchTeam = p.team;
  ball.lastShooterId = p.id;
  ball.x = startX;
  ball.y = startY;
  ball.vx = vel.vx;
  ball.vy = vel.vy;
  ball.angVel = opts.spin ?? p.facing * 13;
  ball.mass = opts.heavyBall ? world.modifier.ballMassScale * 1.55 : world.modifier.ballMassScale;
  ball.isDunkShot = false;
  ball.isGreenShot = Boolean(opts.isGreen);
  ball.isGuaranteedGreen = Boolean(opts.isGuaranteedGreen);
  ball.isLayupShot = Boolean(opts.isLayup);
  ball.isJellyLay = Boolean(opts.isJelly);
  ball.unblockableShot = Boolean(opts.unblockable);
  ball.logoMagnet = Boolean(opts.logoMagnet);
  ball.glassMagnet = Boolean(opts.glassMagnet);
  ball.englishMagnet = Boolean(opts.englishMagnet);
  ball.isHeatCheckBall = Boolean(opts.heatCheck || p.heatCheckArmed);
  ball.chaosCurve = Boolean(opts.chaosCurve);
  ball.pinballFlick = Boolean(opts.pinballFlick);
  ball.shotWasFouled = false;
  ball.shooterIgnoreTimer = 0.28;
  ball.shotBlockableTimer = opts.unblockable ? 0 : 0.65;
  ball.touchedRim = false;
  ball.touchedBackboard = false;
  ball.clearedRimTop = false;
  ball.enteredFromUnder = false;
  p.heatCheckArmed = false;

  for (let i = 0; i < ball.trailX.length; i++) {
    ball.trailX[i] = startX;
    ball.trailY[i] = startY;
  }

  world.events.push({
    type: opts.isGreen ? 'green_release' : 'shoot',
    x: startX,
    y: startY,
    intensity: 1.0,
    team: p.team,
    isGreen: Boolean(opts.isGreen),
  });
}

function launchAbilityDunk(
  world: PhysicsWorld,
  p: RagdollPlayer,
  dunkStyle: DunkAnimId,
  duration = 0.48,
): void {
  const targetHoop = getTargetHoop(world, p);
  p.dunkPhase = 'windup';
  p.dunkAnimId = dunkStyle;
  p.dunkAnimMax = duration;
  p.dunkAnimTimer = duration;
  p.dunkStartX = p.x;
  p.dunkStartY = Math.max(p.y, 1.5);
  p.dunkTargetX = targetHoop.rimX - p.facing * 0.45;
  p.dunkTargetY = targetHoop.rimY + 0.16;
  p.grounded = false;
  p.stealImmunityTimer = 0.9;
  p.hasBall = true;
  world.ball.holderId = p.id;
}

/**
 * Checks whether a player currently meets the trigger prerequisite for their Character's Signature Ability!
 */
export function canActivateCharacterAbility(
  world: PhysicsWorld,
  p: RagdollPlayer,
): CharacterAbilityCheck {
  if (!world.skillsEnabled) {
    return { ready: false, reason: 'ABILITIES OFF' };
  }
  if (world.winner !== null || world.freeThrow?.active || world.posterizer?.active) {
    return { ready: false, reason: 'LOCKED' };
  }
  if (p.dunkPhase !== 'none') {
    return { ready: false, reason: 'DUNKING' };
  }
  if (p.abilityCooldown > 0) {
    return { ready: false, reason: `${p.abilityCooldown.toFixed(1)}S CD` };
  }
  if (p.stunTimer > 0) {
    return { ready: false, reason: 'STUNNED' };
  }

  const charId: CharacterId = p.characterId;
  const opp = getOpponent(world, p);
  const targetHoop = getTargetHoop(world, p);
  const ownHoop = getOwnHoop(world, p);
  const distToTargetRim = Math.hypot(targetHoop.rimX - p.x, targetHoop.rimY - p.y);
  const horizToTargetRim = Math.abs(targetHoop.rimX - p.x);
  const distToOpp = opp ? Math.hypot(opp.x - p.x, opp.y - p.y) : 999;
  const distToBall = Math.hypot(world.ball.x - p.x, world.ball.y - p.y);
  const ball = world.ball;

  // In My Court open practice mode, opponent-dependent abilities gracefully relax opponent checks so players can test!
  const isPractice = world.mode === 'my_court';

  switch (charId) {
    case 'char_custom':
    case 'char_wemby':
    case 'char_cade':
    case 'char_wade':
    case 'char_caruso':
    case 'char_mcconnell':
    case 'char_dfs':
    case 'char_hart':
    case 'char_portis':
    case 'char_grantw':
    case 'char_adams':
    case 'char_dwhite':
    case 'char_mikal':
    case 'char_blopez':
      return { ready: true, reason: null };

    // Must be holding the ball
    case 'char_luka':
    case 'char_jokic':
    case 'char_kd':
    case 'char_tatum':
    case 'char_booker':
    case 'char_trae':
    case 'char_lamelo':
    case 'char_harden':
    case 'char_magic':
    case 'char_bird':
    case 'char_dirk':
    case 'char_nash':
    case 'char_reaves':
    case 'char_grayson':
    case 'char_jrsmith':
    case 'char_naz':
      return p.hasBall ? { ready: true, reason: null } : { ready: false, reason: 'NEED BALL' };

    // Must be mid-air
    case 'char_shai':
    case 'char_embiid':
    case 'char_mj':
      return !p.grounded ? { ready: true, reason: null } : { ready: false, reason: 'JUMP FIRST' };

    // Giannis: Holding ball within half-court of opponent's hoop
    case 'char_giannis':
      if (!p.hasBall) return { ready: false, reason: 'NEED BALL' };
      return horizToTargetRim <= world.courtHalfWidth + 1.2
        ? { ready: true, reason: null }
        : { ready: false, reason: 'CROSS HALF' };

    // Curry: Holding ball behind half-court line
    case 'char_curry': {
      if (!p.hasBall) return { ready: false, reason: 'NEED BALL' };
      const behindHalf = p.team === 'blue' ? p.x <= 0.35 : p.x >= -0.35;
      return behindHalf ? { ready: true, reason: null } : { ready: false, reason: 'BEHIND HALF' };
    }

    // LeBron: Opponent has ball near your hoop
    case 'char_lebron': {
      if (isPractice) return { ready: true, reason: null };
      if (!opp || !opp.hasBall) return { ready: false, reason: 'OPP BALL' };
      const oppNearOwnHoop = Math.abs(ownHoop.rimX - opp.x) <= world.courtHalfWidth * 1.05;
      return oppNearOwnHoop
        ? { ready: true, reason: null }
        : { ready: false, reason: 'NEAR YOUR RIM' };
    }

    // Near the paint with ball
    case 'char_ant':
    case 'char_kyrie':
    case 'char_kareem':
    case 'char_duncan':
    case 'char_hakeem':
    case 'char_agordon':
      if (!p.hasBall) return { ready: false, reason: 'NEED BALL' };
      return distToTargetRim <= 4.8
        ? { ready: true, reason: null }
        : { ready: false, reason: 'NEAR PAINT' };

    // Cooper Flagg: Within 2s of a block or steal
    case 'char_flagg':
      if (isPractice) return { ready: true, reason: null };
      return p.lastBlockOrStealTimer > 0
        ? { ready: true, reason: null }
        : { ready: false, reason: 'BLK/STL FIRST' };

    // Brunson / Kobe: Holding ball with defender nearby
    case 'char_brunson':
    case 'char_kobe':
      if (!p.hasBall) return { ready: false, reason: 'NEED BALL' };
      if (isPractice) return { ready: true, reason: null };
      return distToOpp <= 4.1
        ? { ready: true, reason: null }
        : { ready: false, reason: 'DEF NEARBY' };

    // KAT: Holding ball outside the paint
    case 'char_kat':
      if (!p.hasBall) return { ready: false, reason: 'NEED BALL' };
      return distToTargetRim >= 3.1
        ? { ready: true, reason: null }
        : { ready: false, reason: 'STEP OUTSIDE' };

    // AD: Ball is mid-air near your hoop
    case 'char_ad': {
      if (isPractice) return !ball.holderId ? { ready: true, reason: null } : { ready: false, reason: 'BALL IN AIR' };
      const ballMidAirNearOwn =
        !ball.holderId && ball.y >= 1.35 && Math.abs(ownHoop.rimX - ball.x) <= 5.6;
      return ballMidAirNearOwn
        ? { ready: true, reason: null }
        : { ready: false, reason: 'BALL NEAR RIM' };
    }

    // Jaylen Brown: Holding ball near rim
    case 'char_jb':
      if (!p.hasBall) return { ready: false, reason: 'NEED BALL' };
      return distToTargetRim <= 4.0
        ? { ready: true, reason: null }
        : { ready: false, reason: 'NEAR RIM' };

    // Kawhi: Ball is loose or held by nearby opponent
    case 'char_kawhi':
      if (p.hasBall) return { ready: false, reason: 'NO BALL ONLY' };
      return distToBall <= 4.0
        ? { ready: true, reason: null }
        : { ready: false, reason: 'GET CLOSER' };

    // Shaq: Holding ball directly under hoop
    case 'char_shaq':
      if (!p.hasBall) return { ready: false, reason: 'NEED BALL' };
      return distToTargetRim <= 3.35
        ? { ready: true, reason: null }
        : { ready: false, reason: 'UNDER HOOP' };

    // Wilt: Holding ball inside offensive half
    case 'char_wilt': {
      if (!p.hasBall) return { ready: false, reason: 'NEED BALL' };
      const inOffHalf = p.team === 'blue' ? p.x >= -0.6 : p.x <= 0.6;
      return inOffHalf ? { ready: true, reason: null } : { ready: false, reason: 'OFFENSIVE HALF' };
    }

    // Bill Russell: Opponent's shot is mid-air within reach
    case 'char_russell': {
      if (isPractice) return !ball.holderId ? { ready: true, reason: null } : { ready: false, reason: 'SHOT IN AIR' };
      const oppShotInAir =
        !ball.holderId &&
        ball.lastTouchTeam !== p.team &&
        ball.y >= 1.3 &&
        distToBall <= 5.0;
      return oppShotInAir ? { ready: true, reason: null } : { ready: false, reason: 'OPP SHOT AIR' };
    }

    // Iverson: Holding ball on ground near defender
    case 'char_ai':
      if (!p.hasBall) return { ready: false, reason: 'NEED BALL' };
      if (!p.grounded) return { ready: false, reason: 'ON GROUND' };
      if (isPractice) return { ready: true, reason: null };
      return distToOpp <= 4.2
        ? { ready: true, reason: null }
        : { ready: false, reason: 'DEF NEARBY' };

    // Westbrook: Right after grabbing a rebound / loose ball
    case 'char_westbrook':
      if (!p.hasBall) return { ready: false, reason: 'NEED BALL' };
      return p.lastReboundTimer > 0 || isPractice
        ? { ready: true, reason: null }
        : { ready: false, reason: 'AFTER REB' };

    // Rodman: Ball bouncing off rim or backboard
    case 'char_rodman':
      if (p.hasBall) return { ready: false, reason: 'LOOSE REB' };
      return ball.rimBounceTimer > 0 || (isPractice && !ball.holderId)
        ? { ready: true, reason: null }
        : { ready: false, reason: 'RIM BOUNCE' };

    // Pippen: Opponent has ball
    case 'char_pippen':
      if (isPractice) return { ready: true, reason: null };
      return opp && opp.hasBall
        ? { ready: true, reason: null }
        : { ready: false, reason: 'OPP BALL' };

    // Dr. J: Holding ball near free-throw line area
    case 'char_drj':
      if (!p.hasBall) return { ready: false, reason: 'NEED BALL' };
      return horizToTargetRim >= 1.8 && horizToTargetRim <= 6.5
        ? { ready: true, reason: null }
        : { ready: false, reason: 'AT FT LINE' };

    // CP3: Adjacent to opponent holding ball
    case 'char_cp3':
      if (isPractice) return { ready: true, reason: null };
      return opp && opp.hasBall && distToOpp <= 3.35
        ? { ready: true, reason: null }
        : { ready: false, reason: 'NEXT TO BALL' };

    // KG: Within 2s of a block, steal, or dunk
    case 'char_kg':
      if (isPractice) return { ready: true, reason: null };
      return p.lastBlockOrStealTimer > 0 || p.lastDunkTimer > 0
        ? { ready: true, reason: null }
        : { ready: false, reason: 'BLK/STL/DNK' };

    // Muggsy: Opponent has ball on ground
    case 'char_muggsy':
      if (isPractice) return { ready: true, reason: null };
      return opp && opp.hasBall && opp.grounded
        ? { ready: true, reason: null }
        : { ready: false, reason: 'OPP ON FLOOR' };

    // Looney: Ball loose or bouncing off rim
    case 'char_looney':
      if (p.hasBall) return { ready: false, reason: 'LOOSE BALL' };
      return !ball.holderId || isPractice
        ? { ready: true, reason: null }
        : { ready: false, reason: 'LOOSE BALL' };
  }
}

/**
 * Executes the character's unique Signature Ability with a 10s cooldown!
 */
export function executeCharacterAbility(
  world: PhysicsWorld,
  p: RagdollPlayer,
): boolean {
  const check = canActivateCharacterAbility(world, p);
  if (!check.ready) {
    return false;
  }

  const char = getCharacterById(p.characterId);
  const opp = getOpponent(world, p);
  const targetHoop = getTargetHoop(world, p);
  const ball = world.ball;
  const dir = p.facing;

  p.abilityCooldown = char.abilityCooldown;
  p.hitFlash = 0.16;

  switch (p.characterId) {
    case 'char_custom': {
      p.abilityActiveTimer = 0.85;
      p.vx = dir * 9.6;
      p.angVel = -dir * 4.5;
      p.stealImmunityTimer = Math.max(p.stealImmunityTimer, 0.85);
      p.squashX = 1.18;
      p.squashY = 0.86;
      if (opp && Math.abs(opp.x - p.x) < 3.4) {
        opp.stunTimer = 0.72;
        opp.vx = dir * 3.2;
        opp.angVel = dir * 7.8;
      }
      break;
    }

    // 1. Wemby: Alien Reach (arms 60% longer for 1.5s)
    case 'char_wemby': {
      p.abilityActiveTimer = 1.5;
      p.armStretchTimer = 1.5;
      p.armStretchScale = 1.6;
      if (p.grounded) {
        p.vy = 8.4;
        p.grounded = false;
      }
      p.squashX = 0.82;
      p.squashY = 1.24;
      break;
    }

    // 2. Luka: Slow-Mo Stepback (1s slow-mo hop back + high-arc rainbow shot)
    case 'char_luka': {
      p.abilityActiveTimer = 1.0;
      world.slomoTimer = 1.0;
      p.grounded = false;
      p.vx = -dir * 7.8;
      p.vy = 5.2;
      p.angVel = dir * 4.0;
      fireAbilityShot(world, p, {
        apexBoost: 2.35,
        isGreen: true,
        isGuaranteedGreen: true,
      });
      break;
    }

    // 3. Shai: Silky Float (half gravity for 1.5s + glide + unblockable mid-range fadeaway)
    case 'char_shai': {
      p.abilityActiveTimer = 1.5;
      p.lowGravTimer = 1.5;
      p.vx = -dir * 4.6;
      p.vy = Math.max(p.vy, 2.2);
      if (p.hasBall) {
        fireAbilityShot(world, p, {
          apexBoost: 1.55,
          isGreen: true,
          isGuaranteedGreen: true,
          unblockable: true,
        });
      }
      break;
    }

    // 4. Giannis: Freight Train Dunk (missile forward, blasts defenders, slams rim!)
    case 'char_giannis': {
      p.abilityActiveTimer = 0.9;
      p.freightTrainTimer = 0.9;
      p.grounded = false;
      p.vx = dir * 13.5;
      p.vy = 6.2;
      p.stealImmunityTimer = 1.2;
      if (opp && Math.abs(opp.x - p.x) < 4.5) {
        opp.vx = dir * 10.5;
        opp.vy = 5.8;
        opp.angVel = dir * 11;
        opp.stunTimer = 0.85;
      }
      launchAbilityDunk(world, p, 'tomahawk', 0.56);
      break;
    }

    // 5. Jokic: Sombor Shuffle (awkward leaning one-leg hop back + ultra-high rainbow accuracy!)
    case 'char_jokic': {
      p.abilityActiveTimer = 0.95;
      p.grounded = false;
      p.vx = -dir * 6.2;
      p.vy = 5.6;
      p.angle = dir * 0.65;
      p.angVel = dir * 4.8;
      fireAbilityShot(world, p, {
        apexBoost: 2.85,
        isGreen: true,
        isGuaranteedGreen: true,
      });
      break;
    }

    // 6. Curry: Logo Magnet (long-range shot from behind half-court that curves right in!)
    case 'char_curry': {
      p.abilityActiveTimer = 1.4;
      p.grounded = false;
      p.vy = 5.4;
      fireAbilityShot(world, p, {
        apexBoost: 2.6,
        isGreen: true,
        isGuaranteedGreen: true,
        logoMagnet: true,
      });
      break;
    }

    // 7. LeBron: Chasedown Swat (hyper-speed lunge behind opponent to brutally swat ball!)
    case 'char_lebron': {
      p.abilityActiveTimer = 0.8;
      if (opp) {
        const behindX = clamp(
          opp.x - opp.facing * 0.72,
          -world.courtHalfWidth + 0.6,
          world.courtHalfWidth - 0.6,
        );
        p.x = behindX;
        p.y = Math.max(opp.y + 0.35, 2.5);
        p.vx = dir * 8.5;
        p.vy = 6.2;
        p.grounded = false;
        if (opp.hasBall) {
          opp.hasBall = false;
          opp.grabCooldown = 0.75;
          opp.stunTimer = 0.6;
          opp.vx = -dir * 4.2;
          ball.holderId = null;
          ball.vx = dir * 9.5;
          ball.vy = 4.6;
          ball.lastTouchTeam = p.team;
          ball.isGreenShot = false;
          ball.isGuaranteedGreen = false;
          p.lastBlockOrStealTimer = 2.0;
          if (p.team === 'blue') world.matchStats.blocks += 1;
          world.hitstopTimer = 0.065;
          world.cameraTrauma = Math.min(1, world.cameraTrauma + 0.72);
          world.events.push({ type: 'block', x: ball.x, y: ball.y, intensity: 1.0, team: p.team });
        }
      } else {
        p.vy = 10.5;
        p.vx = dir * 8.5;
        p.grounded = false;
      }
      break;
    }

    // 8. KD: Unblockable Release (elevates straight up, extends high arm, laser unblockable shot!)
    case 'char_kd': {
      p.abilityActiveTimer = 0.9;
      p.armStretchTimer = 0.85;
      p.armStretchScale = 1.38;
      p.grounded = false;
      p.vy = 11.2;
      p.vx *= 0.3;
      fireAbilityShot(world, p, {
        apexBoost: 1.75,
        isGreen: true,
        isGuaranteedGreen: true,
        unblockable: true,
        releaseOffsetY: 1.25,
      });
      break;
    }

    // 9. Tatum: Side-Step Dagger (snappy horizontal step-back juke + crisp fadeaway!)
    case 'char_tatum': {
      p.abilityActiveTimer = 0.85;
      p.grounded = false;
      p.vx = -dir * 8.8;
      p.vy = 5.4;
      p.angVel = dir * 3.8;
      fireAbilityShot(world, p, {
        apexBoost: 1.65,
        isGreen: true,
        isGuaranteedGreen: true,
      });
      break;
    }

    // 10. Ant-Man: Poster Bounce (super-high dunk that flattens nearby defender for 1.5s!)
    case 'char_ant': {
      p.abilityActiveTimer = 1.0;
      p.posterBounceArmed = true;
      p.vy = 11.8;
      if (opp && Math.abs(opp.x - targetHoop.rimX) < 3.6) {
        opp.flattenedTimer = 1.5;
        opp.stunTimer = 1.1;
        opp.vy = -8;
        opp.vx = dir * 3.5;
      }
      launchAbilityDunk(world, p, 'windmill', 0.54);
      break;
    }

    // 11. Cooper Flagg: Two-Way Surge (3s burst of max speed, jump height, shot boost!)
    case 'char_flagg': {
      p.abilityActiveTimer = 3.0;
      p.surgeTimer = 3.0;
      p.vx = dir * 8.4;
      p.vy = Math.max(p.vy, 5.2);
      p.grounded = false;
      p.squashX = 0.88;
      p.squashY = 1.18;
      break;
    }

    // 12. Brunson: Pump-Fake Pivot (forces defender to uncontrollably jump in the air!)
    case 'char_brunson': {
      p.abilityActiveTimer = 0.9;
      p.stealImmunityTimer = 1.1;
      p.squashX = 1.16;
      p.squashY = 0.86;
      if (opp) {
        opp.grounded = false;
        opp.vy = 10.4;
        opp.vx = -dir * 2.2;
        opp.angVel = dir * 6.5;
        opp.stunTimer = 0.58;
        opp.hitFlash = 0.2;
      }
      break;
    }

    // 13. Cade: Floor General Anchor (upright balance lock & ragdoll knockback immunity for 2.5s)
    case 'char_cade': {
      p.abilityActiveTimer = 2.5;
      p.anchorTimer = 2.5;
      p.angle = 0;
      p.angVel = 0;
      p.stealImmunityTimer = Math.max(p.stealImmunityTimer, 1.2);
      break;
    }

    // 14. KAT: Stretch Bomb (heavy-mass set shot that smashes through blocks!)
    case 'char_kat': {
      p.abilityActiveTimer = 0.9;
      fireAbilityShot(world, p, {
        apexBoost: 1.5,
        isGreen: true,
        isGuaranteedGreen: true,
        unblockable: true,
        heavyBall: true,
      });
      break;
    }

    // 15. Booker: Heat Check (silky jumper with significantly widened rim opening!)
    case 'char_booker': {
      p.abilityActiveTimer = 2.0;
      p.heatCheckArmed = true;
      p.grounded = false;
      p.vy = 5.6;
      fireAbilityShot(world, p, {
        apexBoost: 1.7,
        isGreen: true,
        isGuaranteedGreen: true,
        heatCheck: true,
      });
      break;
    }

    // 16. AD: Paint Lock (explosive vertical leap straight at mid-air ball to swat it!)
    case 'char_ad': {
      p.abilityActiveTimer = 0.85;
      const dx = ball.x - p.x;
      p.vx = clamp(dx * 5.2, -10.5, 10.5);
      p.vy = Math.max(11.4, (ball.y - p.y) * 3.8 + 4.5);
      p.grounded = false;
      p.armStretchTimer = 0.85;
      p.armStretchScale = 1.45;
      if (Math.hypot(ball.x - p.x, ball.y - p.y) < 3.6 && !ball.holderId) {
        ball.vx = dir * 8.6;
        ball.vy = 4.2;
        ball.isGreenShot = false;
        ball.isGuaranteedGreen = false;
        ball.lastTouchTeam = p.team;
        p.lastBlockOrStealTimer = 2.0;
        if (p.team === 'blue') world.matchStats.blocks += 1;
        world.events.push({ type: 'block', x: ball.x, y: ball.y, intensity: 1.0, team: p.team });
      }
      break;
    }

    // 17. Embiid: Heavy Fall (slams straight down creating floor shockwave bouncing defenders!)
    case 'char_embiid': {
      p.abilityActiveTimer = 0.7;
      p.heavyTimer = 0.7;
      p.vy = -15.5;
      break;
    }

    // 18. Jaylen Brown: Tomahawk Blast (spinning tomahawk slam knocking down defenders!)
    case 'char_jb': {
      p.abilityActiveTimer = 0.85;
      if (opp && Math.abs(opp.x - targetHoop.rimX) < 3.8) {
        opp.vx = dir * 9.5;
        opp.vy = 4.2;
        opp.angVel = dir * 13;
        opp.stunTimer = 0.9;
      }
      launchAbilityDunk(world, p, 'tomahawk', 0.46);
      break;
    }

    // 19. Kyrie: Jelly Finish (dramatic mid-air spin + magnetic reverse underhand jelly layup!)
    case 'char_kyrie': {
      p.abilityActiveTimer = 0.85;
      p.grounded = false;
      p.vy = 7.4;
      p.vx = dir * 4.2;
      p.dunkSpinAngle = dir * Math.PI * 1.6;
      p.layupPhase = 'jelly';
      p.layupTimer = 0.55;
      fireAbilityShot(world, p, {
        apexBoost: 1.35,
        isGreen: true,
        isGuaranteedGreen: true,
        isLayup: true,
        isJelly: true,
        englishMagnet: true,
        spin: -dir * 26,
      });
      break;
    }

    // 20. Trae: Ice Floater (ultra-high arcing soft floater over taller blockers!)
    case 'char_trae': {
      p.abilityActiveTimer = 0.85;
      p.grounded = false;
      p.vy = 5.4;
      p.layupPhase = 'floater';
      p.layupTimer = 0.5;
      fireAbilityShot(world, p, {
        apexBoost: 3.15,
        isGreen: true,
        isGuaranteedGreen: true,
        isLayup: true,
      });
      break;
    }

    // 21. LaMelo: Chaos Scoop (wild one-handed curving scoop that redirects off walls/ceiling!)
    case 'char_lamelo': {
      p.abilityActiveTimer = 1.0;
      p.grounded = false;
      p.vy = 6.2;
      p.angVel = -dir * 5.2;
      fireAbilityShot(world, p, {
        apexBoost: 2.4,
        isGreen: true,
        isGuaranteedGreen: true,
        chaosCurve: true,
        spin: dir * 22,
      });
      break;
    }

    // 22. Kawhi: Clamp Snatch (lunges, instantly locks onto ball, immune to steals for 2s!)
    case 'char_kawhi': {
      p.abilityActiveTimer = 2.0;
      p.gripLockTimer = 2.0;
      p.stealImmunityTimer = 2.0;
      if (opp && opp.hasBall) {
        opp.hasBall = false;
        opp.grabCooldown = 0.65;
        opp.stunTimer = 0.35;
        world.matchSteals += 1;
        if (p.team === 'blue') world.matchStats.steals += 1;
      }
      p.x = clamp(ball.x - dir * 0.35, -world.courtHalfWidth + 0.6, world.courtHalfWidth - 0.6);
      p.hasBall = true;
      p.chargeTime = 0;
      p.lastBlockOrStealTimer = 2.0;
      ball.holderId = p.id;
      ball.lastTouchTeam = p.team;
      ball.isGreenShot = false;
      ball.isGuaranteedGreen = false;
      world.events.push({ type: 'steal', x: ball.x, y: ball.y, intensity: 1.0, team: p.team });
      break;
    }

    // 23. Harden: Stepback Draw (explosive backward hop + magnetic knockback aura!)
    case 'char_harden': {
      p.abilityActiveTimer = 1.25;
      p.repelShieldTimer = 1.25;
      p.grounded = false;
      p.vx = -dir * 9.8;
      p.vy = 4.6;
      p.stealImmunityTimer = 1.1;
      if (opp && Math.abs(opp.x - p.x) < 3.2) {
        opp.vx = dir * 8.5;
        opp.vy = 3.2;
        opp.angVel = dir * 8.5;
      }
      break;
    }

    // 24. MJ: Hang-Time Hover (freezes vertical gravity for 0.75s mid-air!)
    case 'char_mj': {
      p.abilityActiveTimer = 0.75;
      p.hoverTimer = 0.75;
      p.vy = 0;
      p.stealImmunityTimer = Math.max(p.stealImmunityTimer, 0.85);
      break;
    }

    // 25. Kobe: Fadeaway Clutch (high-angle falling backward jumper accurate even contested!)
    case 'char_kobe': {
      p.abilityActiveTimer = 0.9;
      p.grounded = false;
      p.vx = -dir * 7.6;
      p.vy = 6.4;
      p.angle = dir * 0.56;
      p.angVel = dir * 3.8;
      fireAbilityShot(world, p, {
        apexBoost: 2.05,
        isGreen: true,
        isGuaranteedGreen: true,
      });
      break;
    }

    // 26. Shaq: Backboard Breaker (power dunk that shakes screen, blasts defenders & shatters glass!)
    case 'char_shaq': {
      p.abilityActiveTimer = 1.2;
      world.cameraTrauma = 1.0;
      world.backboardShatteredSide = targetHoop.side;
      if (opp) {
        const pushDir = Math.sign(opp.x - p.x) || dir;
        opp.vx = pushDir * 12.5;
        opp.vy = 6.8;
        opp.angVel = pushDir * 14;
        opp.stunTimer = 1.1;
      }
      launchAbilityDunk(world, p, 'basic_slam', 0.42);
      break;
    }

    // 27. Kareem: Skyhook (sweeping ultra-high unblockable one-handed hook!)
    case 'char_kareem': {
      p.abilityActiveTimer = 0.9;
      p.armStretchTimer = 0.85;
      p.armStretchScale = 1.48;
      p.grounded = false;
      p.vy = 7.2;
      fireAbilityShot(world, p, {
        apexBoost: 2.55,
        isGreen: true,
        isGuaranteedGreen: true,
        unblockable: true,
        releaseOffsetY: 1.35,
      });
      break;
    }

    // 28. Magic: No-Look Arc (whips deceptive high-spinning bank shot off backboard!)
    case 'char_magic': {
      p.abilityActiveTimer = 0.85;
      p.dunkSpinAngle = -dir * Math.PI;
      fireAbilityShot(world, p, {
        targetX: targetHoop.backboardX - targetHoop.side * 0.22,
        targetY: targetHoop.rimY + 0.55,
        apexBoost: 1.9,
        isGreen: true,
        isGuaranteedGreen: true,
        glassMagnet: true,
        spin: -dir * 22,
      });
      break;
    }

    // 29. Larry Bird: Bank Shot Lock (rainbow jumper magnetically kissing off backboard!)
    case 'char_bird': {
      p.abilityActiveTimer = 0.9;
      p.grounded = false;
      p.vy = 5.4;
      fireAbilityShot(world, p, {
        targetX: targetHoop.backboardX - targetHoop.side * 0.22,
        targetY: targetHoop.rimY + 0.52,
        apexBoost: 2.25,
        isGreen: true,
        isGuaranteedGreen: true,
        glassMagnet: true,
      });
      break;
    }

    // 30. Tim Duncan: Glass Kiss (ultra-balanced fundamental bank shot!)
    case 'char_duncan': {
      p.abilityActiveTimer = 0.85;
      p.angle = 0;
      p.angVel = 0;
      fireAbilityShot(world, p, {
        targetX: targetHoop.backboardX - targetHoop.side * 0.2,
        targetY: targetHoop.rimY + 0.48,
        apexBoost: 1.45,
        isGreen: true,
        isGuaranteedGreen: true,
        glassMagnet: true,
      });
      break;
    }

    // 31. Wilt: Finger Roll Giant (massive lunging stride + sky-high soft finger roll!)
    case 'char_wilt': {
      p.abilityActiveTimer = 0.9;
      p.grounded = false;
      p.vx = dir * 9.5;
      p.vy = 8.4;
      p.layupPhase = 'floater';
      p.layupTimer = 0.55;
      fireAbilityShot(world, p, {
        apexBoost: 2.1,
        isGreen: true,
        isGuaranteedGreen: true,
        isLayup: true,
        unblockable: true,
        releaseOffsetY: 1.25,
      });
      break;
    }

    // 32. Bill Russell: Controlled Swat (blocks mid-air shot directly into his own hands!)
    case 'char_russell': {
      p.abilityActiveTimer = 0.9;
      p.x = clamp(ball.x - dir * 0.25, -world.courtHalfWidth + 0.6, world.courtHalfWidth - 0.6);
      p.y = Math.max(1.8, Math.min(ball.y - 0.1, 4.6));
      p.vy = 4.2;
      p.grounded = false;
      ball.holderId = p.id;
      ball.lastTouchTeam = p.team;
      ball.isGreenShot = false;
      ball.isGuaranteedGreen = false;
      ball.shotBlockableTimer = 0;
      p.hasBall = true;
      p.stealImmunityTimer = 0.9;
      p.lastBlockOrStealTimer = 2.0;
      if (p.team === 'blue') world.matchStats.blocks += 1;
      world.hitstopTimer = 0.055;
      world.events.push({ type: 'block', x: ball.x, y: ball.y, intensity: 1.0, team: p.team });
      break;
    }

    // 33. Hakeem: Dream Shake (violent shimmy that topples defender for an open fadeaway!)
    case 'char_hakeem': {
      p.abilityActiveTimer = 0.95;
      p.dunkSpinAngle = dir * Math.PI * 1.5;
      p.vx = -dir * 4.4;
      p.vy = 4.8;
      p.grounded = false;
      if (opp && Math.abs(opp.x - p.x) < 4.2) {
        opp.stunTimer = 0.95;
        opp.vx = dir * 6.5;
        opp.angVel = dir * 13.5;
        opp.angle = dir * 0.85;
      }
      fireAbilityShot(world, p, {
        apexBoost: 1.85,
        isGreen: true,
        isGuaranteedGreen: true,
      });
      break;
    }

    // 34. Iverson: Ankle Breaker (lightning dash forward that flops defender flat!)
    case 'char_ai': {
      p.abilityActiveTimer = 0.95;
      p.vx = dir * 11.4;
      p.stealImmunityTimer = 1.0;
      p.squashX = 1.24;
      p.squashY = 0.82;
      if (opp) {
        opp.stunTimer = 1.0;
        opp.vx = -dir * 3.8;
        opp.angle = dir * 0.9;
        opp.angVel = dir * 14.0;
        opp.hitFlash = 0.22;
      }
      break;
    }

    // 35. Dirk: Flamingo Fade (high uncontestable rainbow fadeaway leaning back!)
    case 'char_dirk': {
      p.abilityActiveTimer = 0.95;
      p.grounded = false;
      p.vx = -dir * 6.8;
      p.vy = 6.2;
      p.angle = dir * 0.6;
      fireAbilityShot(world, p, {
        apexBoost: 2.75,
        isGreen: true,
        isGuaranteedGreen: true,
        unblockable: true,
      });
      break;
    }

    // 36. D-Wade: Euro-Burst (lightning-fast forward dash zooming past defenders!)
    case 'char_wade': {
      p.abilityActiveTimer = 0.8;
      p.grounded = false;
      p.vx = dir * 12.6;
      p.vy = 3.2;
      p.stealImmunityTimer = 0.95;
      p.squashX = 1.25;
      p.squashY = 0.82;
      break;
    }

    // 37. Westbrook: Coast-to-Coast Jet (supercharged sprint + sky-high dunk burst!)
    case 'char_westbrook': {
      p.abilityActiveTimer = 1.1;
      p.surgeTimer = 1.8;
      p.grounded = false;
      p.vx = dir * 13.4;
      p.vy = 8.2;
      p.stealImmunityTimer = 1.1;
      if (Math.abs(targetHoop.rimX - p.x) < 6.4) {
        launchAbilityDunk(world, p, 'tomahawk', 0.56);
      }
      break;
    }

    // 38. Rodman: Horizontal Dive (launches horizontally like a rocket straight onto the ball!)
    case 'char_rodman': {
      p.abilityActiveTimer = 0.85;
      const dx = ball.x - p.x;
      const dy = ball.y - p.y;
      p.x = clamp(ball.x - Math.sign(dx || dir) * 0.25, -world.courtHalfWidth + 0.6, world.courtHalfWidth - 0.6);
      p.y = Math.max(1.3, Math.min(ball.y, 4.4));
      p.vx = clamp(dx * 3.5, -10, 10);
      p.vy = clamp(dy * 2.2 + 2.0, 1.5, 7.5);
      p.angle = Math.sign(dx || dir) * 0.78;
      p.grounded = false;
      if (!ball.holderId) {
        ball.holderId = p.id;
        ball.lastTouchTeam = p.team;
        p.hasBall = true;
        p.lastReboundTimer = 2.0;
        p.stealImmunityTimer = 0.7;
      }
      break;
    }

    // 39. Pippen: Clamps Aura (stretches defensive arms & slides magnetically onto ball handler!)
    case 'char_pippen': {
      p.abilityActiveTimer = 2.0;
      p.armStretchTimer = 2.0;
      p.armStretchScale = 1.45;
      if (opp) {
        const slideDir = Math.sign(opp.x - p.x) || dir;
        p.vx = slideDir * 9.5;
        p.x += slideDir * Math.min(1.4, Math.abs(opp.x - p.x) * 0.5);
      }
      break;
    }

    // 40. Dr. J: Free-Throw Glide (iconic soaring flight from FT line straight to the rim!)
    case 'char_drj': {
      p.abilityActiveTimer = 0.9;
      launchAbilityDunk(world, p, 'windmill', 0.62);
      break;
    }

    // 41. Nash: Pinball Flick (fast curving trick shot that ricochets off walls/ceiling toward rim!)
    case 'char_nash': {
      p.abilityActiveTimer = 1.0;
      fireAbilityShot(world, p, {
        apexBoost: 2.2,
        isGreen: true,
        isGuaranteedGreen: true,
        pinballFlick: true,
        spin: dir * 24,
      });
      break;
    }

    // 42. CP3: Rip-Through (clean lightning swipe straight into his hands!)
    case 'char_cp3': {
      p.abilityActiveTimer = 0.75;
      if (opp && opp.hasBall) {
        opp.hasBall = false;
        opp.grabCooldown = 0.7;
        opp.stunTimer = 0.35;
        p.hasBall = true;
        p.stealImmunityTimer = 0.95;
        p.lastBlockOrStealTimer = 2.0;
        ball.holderId = p.id;
        ball.lastTouchTeam = p.team;
        ball.isGreenShot = false;
        ball.isGuaranteedGreen = false;
        world.matchSteals += 1;
        if (p.team === 'blue') world.matchStats.steals += 1;
        world.hitstopTimer = 0.045;
        world.events.push({ type: 'steal', x: ball.x, y: ball.y, intensity: 1.0, team: p.team });
      }
      break;
    }

    // 43. KG: Hype Roar (primal roar + heavy shake that violently shakes opponent's balance for 1.5s!)
    case 'char_kg': {
      p.abilityActiveTimer = 1.5;
      world.cameraTrauma = 0.9;
      p.squashX = 1.22;
      p.squashY = 1.22;
      if (opp) {
        opp.hypeShakeTimer = 1.5;
        opp.angVel += (opp.x >= p.x ? 1 : -1) * 10;
      }
      break;
    }

    // 44. Muggsy: Pocket Rocket (blurs right under tall defender's legs to snatch ball!)
    case 'char_muggsy': {
      p.abilityActiveTimer = 0.95;
      p.miniZipTimer = 0.95;
      if (opp && opp.hasBall) {
        const zipDir = Math.sign(opp.x - p.x) || dir;
        p.x = clamp(opp.x + zipDir * 0.55, -world.courtHalfWidth + 0.5, world.courtHalfWidth - 0.5);
        p.vx = zipDir * 11.5;
        opp.hasBall = false;
        opp.grabCooldown = 0.72;
        opp.angVel = -zipDir * 7.5;
        p.hasBall = true;
        p.stealImmunityTimer = 1.0;
        p.lastBlockOrStealTimer = 2.0;
        ball.holderId = p.id;
        ball.lastTouchTeam = p.team;
        world.matchSteals += 1;
        if (p.team === 'blue') world.matchStats.steals += 1;
        world.events.push({ type: 'steal', x: ball.x, y: ball.y, intensity: 1.0, team: p.team });
      } else {
        p.vx = dir * 13.0;
      }
      break;
    }

    // === 16 ROLE PLAYERS ===
    case 'char_caruso': {
      p.abilityActiveTimer = 1.1;
      p.armStretchTimer = 1.1;
      p.armStretchScale = 1.28;
      if (opp && opp.hasBall && Math.abs(opp.x - p.x) < 2.8) {
        opp.hasBall = false;
        opp.grabCooldown = 0.55;
        p.hasBall = true;
        p.stealImmunityTimer = 0.7;
        p.lastBlockOrStealTimer = 2.0;
        ball.holderId = p.id;
        ball.lastTouchTeam = p.team;
        world.matchSteals += 1;
        if (p.team === 'blue') world.matchStats.steals += 1;
        world.events.push({ type: 'steal', x: ball.x, y: ball.y, intensity: 0.9, team: p.team });
      } else {
        p.vx = dir * 9.8;
      }
      break;
    }

    case 'char_mcconnell': {
      p.abilityActiveTimer = 0.85;
      const targetX = !ball.holderId ? ball.x : opp ? opp.x : p.x + dir * 2.5;
      const zipDir = Math.sign(targetX - p.x) || dir;
      p.vx = zipDir * 11.4;
      p.stealImmunityTimer = 0.65;
      if (opp && opp.hasBall && Math.abs(opp.x - p.x) < 2.3) {
        opp.hasBall = false;
        opp.grabCooldown = 0.52;
        p.hasBall = true;
        ball.holderId = p.id;
        ball.lastTouchTeam = p.team;
        world.matchSteals += 1;
        if (p.team === 'blue') world.matchStats.steals += 1;
        world.events.push({ type: 'steal', x: ball.x, y: ball.y, intensity: 0.85, team: p.team });
      }
      break;
    }

    case 'char_reaves': {
      p.abilityActiveTimer = 0.85;
      p.stealImmunityTimer = 0.9;
      p.squashX = 1.14;
      p.squashY = 0.88;
      if (opp && Math.abs(opp.x - p.x) < 3.6) {
        opp.grounded = false;
        opp.vy = 8.4;
        opp.stunTimer = 0.45;
      }
      break;
    }

    case 'char_grayson': {
      p.abilityActiveTimer = 0.75;
      p.grounded = false;
      p.vy = 4.8;
      fireAbilityShot(world, p, {
        apexBoost: 1.85,
        isGreen: true,
        isGuaranteedGreen: false,
      });
      break;
    }

    case 'char_dfs': {
      p.abilityActiveTimer = 1.8;
      p.anchorTimer = 1.8;
      p.armStretchTimer = 1.8;
      p.armStretchScale = 1.28;
      p.angle = 0;
      p.angVel = 0;
      break;
    }

    case 'char_hart': {
      p.abilityActiveTimer = 1.0;
      const dx = ball.x - p.x;
      p.vx = clamp(dx * 3.8, -11.0, 11.0);
      p.vy = 7.4;
      p.grounded = false;
      if (!ball.holderId && Math.hypot(ball.x - p.x, ball.y - p.y) < 2.9) {
        ball.holderId = p.id;
        ball.lastTouchTeam = p.team;
        p.hasBall = true;
        p.lastReboundTimer = 2.0;
      }
      break;
    }

    case 'char_portis': {
      p.abilityActiveTimer = 1.2;
      p.vy = 8.6;
      p.grounded = false;
      p.squashX = 1.16;
      p.squashY = 0.88;
      if (opp && Math.abs(opp.x - p.x) < 2.8) {
        const push = Math.sign(opp.x - p.x) || dir;
        opp.vx = push * 7.8;
        opp.vy = 3.2;
        opp.stunTimer = 0.5;
      }
      break;
    }

    case 'char_grantw': {
      p.abilityActiveTimer = 2.0;
      p.anchorTimer = 2.0;
      p.repelShieldTimer = 1.4;
      p.angle = 0;
      p.angVel = 0;
      break;
    }

    case 'char_looney': {
      p.abilityActiveTimer = 0.9;
      const dx = ball.x - p.x;
      p.vx = clamp(dx * 3.2, -7.5, 7.5);
      p.vy = 7.6;
      p.grounded = false;
      if (!ball.holderId && Math.hypot(ball.x - p.x, ball.y - p.y) < 3.2) {
        ball.holderId = p.id;
        ball.lastTouchTeam = p.team;
        p.hasBall = true;
        p.stealImmunityTimer = 0.6;
        p.lastReboundTimer = 2.0;
      }
      break;
    }

    case 'char_adams': {
      p.abilityActiveTimer = 1.6;
      p.anchorTimer = 1.6;
      if (opp && Math.abs(opp.x - p.x) < 3.2) {
        const push = Math.sign(opp.x - p.x) || dir;
        opp.vx = push * 9.8;
        opp.vy = 3.6;
        opp.angVel = push * 9.0;
        opp.stunTimer = 0.65;
      }
      break;
    }

    case 'char_dwhite': {
      p.abilityActiveTimer = 1.1;
      p.armStretchTimer = 1.1;
      p.armStretchScale = 1.42;
      p.vy = 10.2;
      p.grounded = false;
      if (!ball.holderId && Math.hypot(ball.x - p.x, ball.y - p.y) < 3.2) {
        ball.vx = dir * 8.2;
        ball.vy = 4.0;
        ball.isGreenShot = false;
        ball.isGuaranteedGreen = false;
        ball.lastTouchTeam = p.team;
        p.lastBlockOrStealTimer = 2.0;
        if (p.team === 'blue') world.matchStats.blocks += 1;
        world.events.push({ type: 'block', x: ball.x, y: ball.y, intensity: 0.95, team: p.team });
      }
      break;
    }

    case 'char_jrsmith': {
      p.abilityActiveTimer = 0.95;
      p.grounded = false;
      p.vx = -dir * 6.8;
      p.vy = 6.2;
      p.angle = dir * 0.55;
      fireAbilityShot(world, p, {
        apexBoost: 2.15,
        isGreen: true,
        isGuaranteedGreen: true,
        heatCheck: true,
        spin: -dir * 24,
      });
      break;
    }

    case 'char_mikal': {
      p.abilityActiveTimer = 1.8;
      p.armStretchTimer = 1.8;
      p.armStretchScale = 1.45;
      if (opp) {
        const slideDir = Math.sign(opp.x - p.x) || dir;
        p.vx = slideDir * 8.6;
      }
      break;
    }

    case 'char_agordon': {
      p.abilityActiveTimer = 0.85;
      p.vy = 11.4;
      launchAbilityDunk(world, p, 'behind_back', 0.5);
      break;
    }

    case 'char_naz': {
      p.abilityActiveTimer = 0.9;
      p.grounded = false;
      const distToRim = Math.abs(targetHoop.rimX - p.x);
      if (distToRim < 4.2) {
        p.vy = 7.0;
        p.vx = dir * 3.8;
        p.layupPhase = 'jelly';
        p.layupTimer = 0.55;
        p.jellySwitchPhase = 0;
        fireAbilityShot(world, p, {
          apexBoost: 1.35,
          isGreen: true,
          isGuaranteedGreen: true,
          isLayup: true,
          isJelly: true,
          englishMagnet: true,
        });
      } else {
        p.vy = 5.2;
        fireAbilityShot(world, p, {
          apexBoost: 2.0,
          isGreen: true,
          isGuaranteedGreen: true,
        });
      }
      break;
    }

    case 'char_blopez': {
      p.abilityActiveTimer = 1.4;
      if (p.hasBall) {
        p.grounded = false;
        p.vy = 4.4;
        fireAbilityShot(world, p, {
          apexBoost: 2.25,
          isGreen: true,
          isGuaranteedGreen: false,
          heavyBall: true,
        });
      } else {
        p.anchorTimer = 1.4;
        p.armStretchTimer = 1.4;
        p.armStretchScale = 1.45;
        p.vy = 7.8;
        p.grounded = false;
      }
      break;
    }
  }

  // Trigger mini zoom-in cutscene for signature character abilities
  const shouldCutscene =
    char.hasMiniCutscene ||
    char.rarity === 'mythic' ||
    char.rarity === 'legendary' ||
    char.rarity === 'epic';
  if (shouldCutscene) {
    const cutDur = Math.max(0.82, char.abilityCutsceneDuration || 0.85);
    world.abilityCamera = {
      active: true,
      characterId: char.id,
      characterName: char.name.toUpperCase(),
      abilityName: char.abilityName.toUpperCase(),
      accentHex: char.jerseyHex,
      playerId: p.id,
      focusX: p.x,
      focusY: Math.max(1.4, p.y + 0.45),
      zoom: char.id === 'char_shaq' || char.id === 'char_mj' || char.id === 'char_ant' ? 1.65 : 1.48,
      timer: cutDur,
      duration: cutDur,
      slomoScale:
        char.id === 'char_luka' || char.id === 'char_curry'
          ? 0.34
          : char.id === 'char_mj' || char.id === 'char_shaq' || char.id === 'char_wemby'
            ? 0.42
            : 0.52,
    };
  }

  // Shaq Backboard Breaker visibly destroys the target hoop assembly
  if (p.characterId === 'char_shaq') {
    targetHoop.destroyed = true;
    targetHoop.destroyType = 'shaq_shatter';
    if (opp) {
      opp.ragdollMode = 'poster';
      opp.ragdollTimer = 1.65;
      opp.ragdollSpin = (opp.x >= p.x ? 1 : -1) * 14;
      opp.ragdollLimbFlail = 1.0;
    }
  } else if (
    (p.characterId === 'char_giannis' || p.characterId === 'char_ant' || p.characterId === 'char_jb') &&
    opp &&
    Math.abs(opp.x - p.x) < 4.5
  ) {
    opp.ragdollMode = 'poster';
    opp.ragdollTimer = 1.35;
    opp.ragdollSpin = dir * 12;
    opp.ragdollLimbFlail = 1.0;
  }

  world.cameraTrauma = Math.min(1, world.cameraTrauma + 0.32);
  world.events.push({
    type: 'skill',
    x: p.x,
    y: p.y + 0.4,
    intensity: 1.0,
    team: p.team,
    characterId: p.characterId,
  });
  return true;
}
