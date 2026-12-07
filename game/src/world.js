// Derby Senja — one clear job: the whole match as pure data.
// No DOM here, so Node can import this file and simulate a full match headless.
// States: kickoff -> playing -> goal -> kickoff ... -> penalty -> fulltime.

import {
  BALL_R, DRIBBLE_DIST, FORMATION_BLUE, FORMATION_RED, GOAL_BOTTOM, GOAL_CX,
  GOAL_PAUSE, GOAL_TOP, KICKOFF_PAUSE, KICK_SPEED, MATCH_SECONDS, PENALTY_SPOT_X,
  PITCH_BOTTOM, PITCH_LEFT, PITCH_RIGHT, PITCH_TOP, PLAYER_R, SEED, SHOT_SPEED,
  SPRINT_DRAIN, SPRINT_SPEED, STAMINA_REGEN, STEAL_DIST, TEAM_BLUE, TEAM_RED,
  WALK_SPEED,
} from './config.js';
import { mulberry32, range } from './random.js';

function makePlayer(team, role, x, y) {
  return { team, role, x, y, vx: 0, vy: 0, stamina: 100, faceX: team === TEAM_RED ? 1 : -1, faceY: 0, diveErr: null };
}

function formation(team) {
  const f = team === TEAM_RED ? FORMATION_RED : FORMATION_BLUE;
  return [
    makePlayer(team, 'gk', f.gk[0], f.gk[1]),
    makePlayer(team, 'df', f.df[0], f.df[1]),
    makePlayer(team, 'mf', f.mf[0], f.mf[1]),
    makePlayer(team, 'fw', f.fw[0], f.fw[1]),
  ];
}

export function createWorld(seed = SEED) {
  const rng = mulberry32(seed);
  const world = {
    rng,
    state: 'kickoff',
    stateTime: 0,
    clock: 0, // match seconds played, 0..90
    scoreRed: 0,
    scoreBlue: 0,
    players: [...formation(TEAM_RED), ...formation(TEAM_BLUE)],
    ball: { x: 480, y: 300, vx: 0, vy: 0, z: 0, vz: 0, owner: null },
    controlled: null, // the red outfield player the human drives
    crowd: 0.3, // 0..1, rises on goals, drives the crowd reaction
    trail: [], // last ball positions: chasers aim at where the ball WAS
    message: 'KICK-OFF',
    result: '',
    shootout: null, // set by the penalty decider: 'red' or 'blue'
    penalty: { phase: 'aim', aimZone: 0, gkZone: 0, scored: false, timer: 0 },
    lastScorer: null,
  };
  world.controlled = world.players[3]; // red forward starts with the ball
  world.ball.owner = world.controlled;
  return world;
}

function resetKickoff(world, scoredBy) {
  world.players = [...formation(TEAM_RED), ...formation(TEAM_BLUE)];
  world.ball = { x: 480, y: 300, vx: 0, vy: 0, z: 0, vz: 0, owner: null };
  // The team that conceded kicks off.
  const kicker = scoredBy === TEAM_RED
    ? world.players[7] // blue forward
    : world.players[3]; // red forward
  world.ball.owner = kicker;
  world.controlled = world.players[3]; // the human always drives the red forward
  world.trail = [];
  world.state = 'kickoff';
  world.stateTime = 0;
  world.message = 'KICK-OFF';
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function movePlayer(p, dx, dy, dt, sprint) {
  const wantSprint = sprint && p.stamina > 1;
  const speed = (wantSprint ? SPRINT_SPEED : WALK_SPEED) * (0.55 + 0.45 * (p.stamina / 100));
  const len = Math.hypot(dx, dy);
  if (len > 0.01) {
    p.vx = (dx / len) * speed;
    p.vy = (dy / len) * speed;
    p.faceX = dx / len;
    p.faceY = dy / len;
    if (wantSprint) p.stamina = Math.max(0, p.stamina - SPRINT_DRAIN * dt);
  } else {
    p.vx = 0;
    p.vy = 0;
  }
  if (!wantSprint) p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
  p.x = clamp(p.x + p.vx * dt, PITCH_LEFT + PLAYER_R, PITCH_RIGHT - PLAYER_R);
  p.y = clamp(p.y + p.vy * dt, PITCH_TOP + PLAYER_R, PITCH_BOTTOM - PLAYER_R);
}

// The controlled red player dribbles: the ball sticks just ahead of them.
function dribbleBall(world, owner) {
  const b = world.ball;
  b.x = owner.x + owner.faceX * 22;
  b.y = owner.y + owner.faceY * 22;
  b.vx = owner.vx;
  b.vy = owner.vy;
  b.z = 0;
  b.vz = 0;
}

function kickBall(world, owner, dirX, dirY, power, lift) {
  const b = world.ball;
  const len = Math.hypot(dirX, dirY) || 1;
  b.vx = (dirX / len) * power + owner.vx * 0.3;
  b.vy = (dirY / len) * power + owner.vy * 0.3;
  b.z = 0;
  b.vz = lift;
  b.owner = null;
}

function goalFor(world, team) {
  if (team === TEAM_RED) world.scoreRed += 1;
  else world.scoreBlue += 1;
  world.lastScorer = team;
  world.crowd = 1;
  world.state = 'goal';
  world.stateTime = 0;
  world.message = team === TEAM_RED ? 'GOOOL! MERAH!' : 'GOOOL! BIRU!';
}

function stepBallFree(world, dt) {
  const b = world.ball;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  // A shot rises: gravity pulls the ball back down.
  if (b.z > 0 || b.vz !== 0) {
    b.z += b.vz * dt;
    b.vz -= 520 * dt;
    if (b.z <= 0) { b.z = 0; b.vz = 0; }
  }
  const friction = Math.pow(0.35, dt);
  b.vx *= friction;
  b.vy *= friction;
  if (Math.abs(b.vx) < 4) b.vx = 0;
  if (Math.abs(b.vy) < 4) b.vy = 0;
  // Goal detection first: the mouth is open on both ends.
  if (b.x - BALL_R <= PITCH_LEFT && b.y > GOAL_TOP && b.y < GOAL_BOTTOM) {
    goalFor(world, TEAM_BLUE);
    return;
  }
  if (b.x + BALL_R >= PITCH_RIGHT && b.y > GOAL_TOP && b.y < GOAL_BOTTOM) {
    goalFor(world, TEAM_RED);
    return;
  }
  // Otherwise the ball bounces off the pitch walls.
  if (b.x < PITCH_LEFT + BALL_R) { b.x = PITCH_LEFT + BALL_R; b.vx = Math.abs(b.vx) * 0.6; }
  if (b.x > PITCH_RIGHT - BALL_R) { b.x = PITCH_RIGHT - BALL_R; b.vx = -Math.abs(b.vx) * 0.6; }
  if (b.y < PITCH_TOP + BALL_R) { b.y = PITCH_TOP + BALL_R; b.vy = Math.abs(b.vy) * 0.6; }
  if (b.y > PITCH_BOTTOM - BALL_R) { b.y = PITCH_BOTTOM - BALL_R; b.vy = -Math.abs(b.vy) * 0.6; }
  // A free ball low enough to trap can be picked up by whoever reaches it.
  // A rocket shot is harder to hold: only a hand right on its line stops it.
  // A ball still high in the air (z >= 40) sails over everyone.
  if (b.z < 40) {
    const speed = Math.hypot(b.vx, b.vy);
    const reach = speed > 380 ? 24 : PLAYER_R + BALL_R + 4;
    for (const p of world.players) {
      if (dist(p.x, p.y, b.x, b.y) < reach) {
        b.owner = p;
        break;
      }
    }
  }
}

// Blue AI: chase the ball, dribble at the red goal, shoot in range.
// The red goalkeeper and the red outfielders the human does not drive
// hold their shape and step toward the ball.
function stepAI(world, dt) {
  const b = world.ball;
  const blues = world.players.filter((p) => p.team === TEAM_BLUE);
  const reds = world.players.filter((p) => p.team === TEAM_RED);
  const redGk = reds[0];
  const blueGk = blues[0];
  // Goalkeepers track the ball along their line. A fast shot makes them
  // dive — and a dive is a guess: the keeper picks an error once per shot
  // and commits to it, so a well-placed shot beats them.
  for (const gk of [redGk, blueGk]) {
    const lineX = gk.team === TEAM_RED ? PITCH_LEFT + 34 : PITCH_RIGHT - 34;
    const diving = Math.abs(b.vx) > 320 && ((gk.team === TEAM_RED && b.vx < 0) || (gk.team === TEAM_BLUE && b.vx > 0));
    if (diving && gk.diveErr === null) gk.diveErr = range(world.rng, -45, 45);
    if (!diving) gk.diveErr = null;
    const targetY = clamp(b.y + (gk.diveErr || 0), GOAL_TOP + 20, GOAL_BOTTOM - 20);
    const speed = diving ? 340 : 130;
    const dy = clamp(targetY - gk.y, -1, 1);
    gk.x = lineX;
    gk.y = clamp(gk.y + dy * speed * dt, GOAL_TOP + 10, GOAL_BOTTOM - 10);
    gk.vx = 0;
    gk.vy = dy * speed;
  }
  // Blue outfield: the nearest chases, the carrier attacks. The chaser
  // aims at where the ball was a moment ago, not where it is now.
  const carrier = b.owner;
  const hunt = world.trail.length > 6 ? world.trail[0] : { x: b.x, y: b.y };
  const chasers = blues.slice(1);
  if (carrier && carrier.team === TEAM_BLUE) {
    // Blue has the ball: carrier dribbles at the red goal, shoots in range.
    const goalX = PITCH_LEFT + 10;
    const dGoal = dist(carrier.x, carrier.y, goalX, GOAL_CX);
    if (dGoal < 240) {
      // Shoot at a spot across the mouth, not always the centre: a corner
      // tests the keeper, a central ball is theirs to hold.
      const err = range(world.rng, -55, 55);
      kickBall(world, carrier, goalX - carrier.x, GOAL_CX + err - carrier.y, SHOT_SPEED, range(world.rng, 90, 170));
    } else {
      movePlayer(carrier, goalX - carrier.x, GOAL_CX - carrier.y, dt, false);
    }
    // The other blues push up in support.
    for (const p of chasers) {
      if (p === carrier) continue;
      movePlayer(p, (carrier.x + 140) - p.x, (carrier.y + (p.role === 'df' ? -90 : 90)) - p.y, dt, false);
    }
  } else {
    // Red has the ball (or it is loose): nearest blue presses it.
    let nearest = chasers[0];
    for (const p of chasers) {
      if (dist(p.x, p.y, hunt.x, hunt.y) < dist(nearest.x, nearest.y, hunt.x, hunt.y)) nearest = p;
    }
    movePlayer(nearest, hunt.x - nearest.x, hunt.y - nearest.y, dt, b.owner !== null);
    for (const p of chasers) {
      if (p === nearest) continue;
      movePlayer(p, (b.x - 160) - p.x, (b.y + (p.role === 'df' ? -80 : 80)) - p.y, dt, false);
    }
  }
  // Red outfielders the human does not drive: the two nearest press the
  // blue carrier, the rest hold their shape near the ball.
  const redOutfield = reds.slice(1).filter((p) => p !== world.controlled);
  if (b.owner && b.owner.team === TEAM_BLUE && redOutfield.length > 0) {
    const sorted = [...redOutfield].sort((a, c2) => dist(a.x, a.y, hunt.x, hunt.y) - dist(c2.x, c2.y, hunt.x, hunt.y));
    const pressers = sorted.slice(0, 2);
    for (const p of pressers) movePlayer(p, hunt.x - p.x, hunt.y - p.y, dt, true);
    for (const p of redOutfield) {
      if (pressers.includes(p)) continue;
      const home = FORMATION_RED[p.role];
      const tx = clamp(home[0] + (b.x - 480) * 0.35, PITCH_LEFT + 40, PITCH_RIGHT - 40);
      const ty = clamp(home[1] + (b.y - 300) * 0.35, PITCH_TOP + 40, PITCH_BOTTOM - 40);
      movePlayer(p, tx - p.x, ty - p.y, dt, false);
    }
  } else {
    for (const p of redOutfield) {
      const home = FORMATION_RED[p.role];
      const tx = clamp(home[0] + (b.x - 480) * 0.35, PITCH_LEFT + 40, PITCH_RIGHT - 40);
      const ty = clamp(home[1] + (b.y - 300) * 0.35, PITCH_TOP + 40, PITCH_BOTTOM - 40);
      movePlayer(p, tx - p.x, ty - p.y, dt, false);
    }
  }
  // A tackle: any outfield defender glued to the carrier can win the ball,
  // but not during the carrier's first touch. The chance is per second of
  // contact, so the carrier gets a moment to turn away — and the human's
  // own tackles matter most.
  if (b.owner && (b.hold || 0) > 0.6) {
    const carrier = b.owner;
    const defenders = world.players.filter((p) => p.team !== carrier.team && p.role !== 'gk');
    for (const d of defenders) {
      const rate = d === world.controlled ? 2.5 : d.team === TEAM_RED ? 2.0 : 1.5;
      if (dist(d.x, d.y, b.x, b.y) < STEAL_DIST && world.rng() < rate * dt) {
        b.owner = d;
        break;
      }
    }
  }
}

function stepPlaying(world, dt, input) {
  world.clock += dt;
  world.crowd = Math.max(0.25, world.crowd - dt * 0.05);
  const c = world.controlled;
  // Switch the driven player: Q / Tab picks the red outfielder nearest the ball.
  if (input.switch) {
    const reds = world.players.filter((p) => p.team === TEAM_RED && p.role !== 'gk');
    let best = reds[0];
    for (const p of reds) {
      if (dist(p.x, p.y, world.ball.x, world.ball.y) < dist(best.x, best.y, world.ball.x, world.ball.y)) best = p;
    }
    world.controlled = best;
  }
  // Move the driven player from keys or from the mouse target.
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (mx === 0 && my === 0 && input.mouseDown && input.mouseX !== null) {
    mx = input.mouseX - c.x;
    my = input.mouseY - c.y;
  }
  movePlayer(c, mx, my, dt, input.sprint);
  // Kick: the ball leaves in the direction the player faces; near the
  // opponent goal it bends toward the goal mouth instead.
  if (input.kick && world.ball.owner === c) {
    const goalX = PITCH_RIGHT - 6;
    const dGoal = dist(c.x, c.y, goalX, GOAL_CX);
    if (dGoal < 300) {
      kickBall(world, c, goalX - c.x, GOAL_CX + range(world.rng, -18, 18) - c.y, KICK_SPEED, range(world.rng, 60, 130));
    } else {
      kickBall(world, c, c.faceX, c.faceY, KICK_SPEED, 0);
    }
  }
  stepAI(world, dt);
  // The ball either rides with its owner or rolls free.
  if (world.ball.owner) dribbleBall(world, world.ball.owner);
  else stepBallFree(world, dt);
  // Full time: 90 seconds of play decide, or a tied match goes to penalties.
  if (world.state === 'playing' && world.clock >= MATCH_SECONDS) {
    if (world.scoreRed === world.scoreBlue) {
      world.state = 'penalty';
      world.stateTime = 0;
      world.message = 'ADU PENALTI!';
      world.penalty = { phase: 'aim', aimZone: 0, gkZone: 0, scored: false, timer: 0 };
      world.ball = { x: PENALTY_SPOT_X, y: 300, vx: 0, vy: 0, z: 0, vz: 0, owner: null };
    } else {
      finishMatch(world);
    }
  }
}

function finishMatch(world) {
  world.state = 'fulltime';
  world.stateTime = 0;
  // A shootout decides the match even when the score is level.
  if (world.shootout === 'red') {
    world.result = 'MERAH MENANG! (ADU PENALTI)';
    world.message = 'FULL-TIME';
  } else if (world.shootout === 'blue') {
    world.result = 'BIRU MENANG! (ADU PENALTI)';
    world.message = 'FULL-TIME';
  } else if (world.scoreRed > world.scoreBlue) {
    world.result = 'MERAH MENANG!';
    world.message = 'FULL-TIME';
  } else if (world.scoreBlue > world.scoreRed) {
    world.result = 'BIRU MENANG!';
    world.message = 'FULL-TIME';
  } else {
    world.result = 'SERI';
    world.message = 'FULL-TIME';
  }
  world.crowd = 0.9;
}

function stepPenalty(world, dt, input) {
  const pen = world.penalty;
  pen.timer += dt;
  const blueGk = world.players[4]; // blue goalkeeper
  if (pen.phase === 'aim') {
    // The keeper shuffles on the line while the shooter aims.
    blueGk.y += (300 - blueGk.y) * Math.min(1, dt * 4);
    blueGk.x = PITCH_RIGHT - 34;
    // Aim left / centre / right with the arrow keys, shoot with Space.
    if (input.left) pen.aimZone = -1;
    else if (input.right) pen.aimZone = 1;
    else if (input.up || input.down) pen.aimZone = 0;
    if (input.kick) {
      pen.gkZone = Math.floor(world.rng() * 3) - 1; // the keeper dives somewhere
      pen.scored = pen.aimZone !== pen.gkZone;
      pen.phase = 'flight';
      pen.timer = 0;
      const targetY = GOAL_CX + pen.aimZone * 90;
      world.ball.vx = 560;
      world.ball.vy = (targetY - world.ball.y) * 2.2;
      world.ball.vz = 60;
    }
    return;
  }
  if (pen.phase === 'flight') {
    // The ball flies for 0.7 s, then the result lands. The keeper dives
    // at the zone they guessed while the ball is in the air.
    world.ball.x += world.ball.vx * dt;
    world.ball.y += world.ball.vy * dt;
    const diveTarget = GOAL_CX + pen.gkZone * 90;
    blueGk.y += Math.max(-400 * dt, Math.min(400 * dt, diveTarget - blueGk.y));
    blueGk.x = PITCH_RIGHT - 34;
    if (pen.timer > 0.7) {
      if (pen.scored) {
        world.scoreRed += 1;
        world.shootout = 'red';
        world.message = 'GOOOL! PENALTI MASUK!';
      } else {
        world.shootout = 'blue';
        world.message = 'DITEPIS KIPER!';
      }
      world.crowd = 1;
      pen.phase = 'done';
      pen.timer = 0;
    }
    return;
  }
  // Done: hold the result for 2 s, then the match ends.
  if (pen.timer > 2) finishMatch(world);
}

export function stepWorld(world, dt, input) {
  const safeDt = Math.min(Math.max(dt, 0), 0.05);
  world.stateTime += safeDt;
  // Remember where the ball was: a chaser reacts to the ball's old spot,
  // so a zigzag dribble genuinely shakes a defender off.
  world.trail.push({ x: world.ball.x, y: world.ball.y });
  if (world.trail.length > 12) world.trail.shift();
  // First touch: a player who just won the ball holds it for 0.6 s before
  // anyone can tackle them, so a dribble can actually start.
  if (world.ball.owner !== world._owner) {
    world._owner = world.ball.owner;
    world.ball.hold = 0;
  } else {
    world.ball.hold = (world.ball.hold || 0) + safeDt;
  }
  if (world.state === 'kickoff') {
    if (world.stateTime > KICKOFF_PAUSE) {
      world.state = 'playing';
      world.stateTime = 0;
      world.message = '';
    }
    return;
  }
  if (world.state === 'playing') {
    stepPlaying(world, safeDt, input);
    return;
  }
  if (world.state === 'goal') {
    world.crowd = Math.max(0.4, world.crowd - safeDt * 0.1);
    if (world.stateTime > GOAL_PAUSE) resetKickoff(world, world.lastScorer);
    return;
  }
  if (world.state === 'penalty') {
    stepPenalty(world, safeDt, input);
    return;
  }
  // fulltime: R (or Enter) restarts a fresh match with the same seed.
  if (world.state === 'fulltime' && input.restart) {
    const fresh = createWorld(SEED);
    Object.assign(world, fresh);
  }
}
