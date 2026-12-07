// Derby Senja — one clear job: every number the game shares, in one place.

export const MATCH_SECONDS = 90; // a match lasts 90 real seconds
export const PITCH_W = 960;
export const PITCH_H = 600;
export const PITCH_LEFT = 24;
export const PITCH_RIGHT = 936;
export const PITCH_TOP = 40;
export const PITCH_BOTTOM = 560;
export const GOAL_TOP = 230; // goal mouth: y 230..370
export const GOAL_BOTTOM = 370;
export const GOAL_CX = 300; // goal mouth centre y
export const PLAYER_R = 18;
export const BALL_R = 10;
export const WALK_SPEED = 170; // px per second
export const SPRINT_SPEED = 250;
export const SPRINT_DRAIN = 25; // stamina per second while sprinting
export const STAMINA_REGEN = 12; // stamina per second while not sprinting
export const KICK_SPEED = 520; // ball speed on a kick
export const SHOT_SPEED = 640; // ball speed on an AI shot
export const DRIBBLE_DIST = 30; // ball sticks to its owner inside this range
export const STEAL_DIST = 24; // a defender this close can win the ball
export const GOAL_PAUSE = 2.5; // seconds the GOAL celebration lasts
export const KICKOFF_PAUSE = 1.2; // seconds the kickoff banner shows
export const PENALTY_SPOT_X = 760; // where the penalty is taken from
export const SEED = 20261207; // fixed seed: every match is deterministic

export const TEAM_RED = 'red';
export const TEAM_BLUE = 'blue';

// Kickoff formation: [x, y] per role, red attacks the right goal.
export const FORMATION_RED = {
  gk: [70, 300],
  df: [330, 200],
  mf: [330, 400],
  fw: [470, 300],
};

// Blue mirrors red and attacks the left goal. The forwards start 136 px
// apart and off the kickoff lane: at kickoff the other forward must stay
// out of the centre circle, or the ball is stolen before the whistle fades.
export const FORMATION_BLUE = {
  gk: [890, 300],
  df: [630, 200],
  mf: [630, 400],
  fw: [580, 220],
};
