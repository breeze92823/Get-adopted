// Every tunable constant lives here; the rest of src/ holds no theme values.

// --- Identity -------------------------------------------------------------
export const GAME_SLUG = 'get-adopted' // slug registered on bloxity.io
export const GAME_TITLE = 'Get Adopted!'

// Forces the Bloxity SDK and avatar CDN to be treated as unavailable (see .env.example).
export const DEV_MODE = import.meta.env.VITE_DEV_MODE === 'true'

// --- World (metres: +X east, +Z south, +Y up) -------------------------------
export const SPAWN = { x: -15, y: 0.05, z: -2 } // Get Adopted: the dormitory aisle (respawn point)
export const SPAWN_FACING = Math.PI // yaw the character faces on spawn

// --- Economy: coins only (never premium currency) ------------------------------
export const START_COINS = 0
// --- Audio (audio.js): everything synthesised, no files ----------------------------
export const AUDIO = { volume: 0.8, storageKey: 'getadopted-audio', music: 0.42 }

// --- Player modes (modes.js) -------------------------------------------------
// 'character' = third-person chase cam with the avatar on screen.
// 'player' = first-person, the camera is the player's eyes and the avatar is hidden.
export const MODES = ['character', 'player']
export const START_MODE = 'character'

// --- Physics (physics.js, player.js) ------------------------------------------
export const PHYSICS = {
  gravity: -22, // m/s^2 for dynamic bodies and the player
  fixedStep: 1 / 60, // s per physics tick; rendering interpolates between ticks
  maxSubSteps: 5, // a long frame never runs more ticks than this
  walkSpeed: 8, // m/s
  sprintSpeed: 14, // m/s with Shift held
  accel: 70, // m/s^2 toward the target velocity on the ground
  airAccel: 22, // m/s^2 steering while airborne
  decel: 60, // m/s^2 when no key is held
  turnSpeed: 12, // rad/s the body turns toward its heading
  jumpSpeed: 8.5, // m/s
  coyoteTime: 0.1, // s after leaving a ledge a jump still counts
  jumpBuffer: 0.12, // s a jump pressed before landing is remembered
  stepHeight: 0.45, // m autostep
  maxSlope: 50, // degrees the player can walk up
  snapToGround: 0.4, // m the controller stays glued to downward steps and slopes
  pushMass: 80, // kg the character weighs when shoving crates
  killY: -6, // sank this far: respawn
}
export const PLAYER_DIMS = { radius: 0.75, height: 1.8 } // capsule the character controller moves

// --- Look ------------------------------------------------------------------
export const RENDER = { exposure: 1.0 }
export const FOG = { near: 170, far: 650 }
// The two lighting moods lighting.js blends between (key N toggles).
export const TIME_OF_DAY = {
  transition: 2.5, // s to blend day <-> night
  day: {
    zenith: '#1576f0',
    horizon: '#a9e2ff',
    sunColor: '#fff4de',
    // Sun + hemi + env together keep the pale sand (#eed39c) near its own tan;
    // much more and ACES washes it (and the props) out to grey-white.
    sunIntensity: 2.4,
    sunElevation: 55, // degrees above the horizon
    sunAzimuth: 35, // degrees, 0 = from +Z
    hemiSky: '#e4f2ff',
    hemiGround: '#d8c39a',
    hemiIntensity: 0.8,
    envIntensity: 0.45,
    lampIntensity: 0,
    stars: 0,
    exposure: 0.95,
  },
  night: {
    zenith: '#050b22',
    horizon: '#24345e',
    sunColor: '#9fb4ff', // the moon
    sunIntensity: 0.55,
    sunElevation: 38,
    sunAzimuth: -60,
    hemiSky: '#3a4c80',
    hemiGround: '#1a1a22',
    hemiIntensity: 0.35,
    envIntensity: 0.25,
    lampIntensity: 30,
    stars: 1,
    exposure: 1.15,
  },
}
export const LIGHT = {
  shadowRange: 40, // half-width of the sun's shadow box around the player
  lampColor: '#ffb35c',
  lampDistance: 22,
}

// Default (fallback) character look, used only when player.glb cannot load.
export const CHARACTER_COLORS = { skin: '#f2c79a', suit: '#2f6fd0', hair: '#4a2f1c' }

export const MATERIAL_PBR = {
  PLAYER: { roughness: 0.7, metalness: 0 },
  GROUND: { roughness: 0.95, metalness: 0 },
}

// --- Graphics presets, picked by the Bloxity graphics_quality setting ----------
export const GRAPHICS_PRESETS = {
  Low: { shadows: false, shadowMap: 512, antialias: false, dpr: 1, bloom: false, particles: 0.35 },
  Medium: { shadows: true, shadowMap: 1024, antialias: false, dpr: 1.25, bloom: false, particles: 0.6 },
  High: { shadows: true, shadowMap: 2048, antialias: true, dpr: 2, bloom: true, particles: 1 },
  Ultra: { shadows: true, shadowMap: 4096, antialias: true, dpr: 2, bloom: true, particles: 1 },
}

// Bloom (postfx.js): only HDR-bright pixels (above threshold, linear, before
// tone mapping) glow: neon rails, waterfall, VIP gate, particles. Sunlit sand
// stays under the threshold.
export const BLOOM = { strength: 0.6, radius: 0.35, threshold: 2.0 }
// Neon materials (propkit.js): k = HDR colour multiplier with bloom on; with
// bloom off they are capped at plainMax so they stay coloured, not white.
export const NEON = { k: 3.5, plainMax: 1.2 }

// Phones and tablets default to a lighter preset when the portal sends no value,
// and any preset is capped there (a phone at DPR 3 renders 9x the pixels; bloom
// is a full-screen multi-pass blur, so it stays off on phones).
export const COARSE_POINTER = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
export const DEFAULT_GRAPHICS = COARSE_POINTER ? 'Medium' : 'High'
export const MOBILE_GRAPHICS_CAP = { dpr: 1.5, shadowMap: 1024, particles: 0.6 }

// The preset to render with on this device.
export function graphicsPreset(name) {
  const p = GRAPHICS_PRESETS[name] ?? GRAPHICS_PRESETS[DEFAULT_GRAPHICS]
  if (!COARSE_POINTER) return p
  const cap = MOBILE_GRAPHICS_CAP
  return { ...p, dpr: Math.min(p.dpr, cap.dpr), shadowMap: Math.min(p.shadowMap, cap.shadowMap), bloom: false, particles: Math.min(p.particles, cap.particles) }
}

// --- Touch controls (touch.js) --------------------------------------------------
export const TOUCH = {
  deadZone: 0.12, // fraction of the joystick radius that does nothing
  lookScale: 1.5, // touch drag pixels -> look, relative to a mouse pixel
  pinchPixelsPerNotch: 30, // finger spread change that equals one wheel notch
}

// --- Camera (camera.js) -------------------------------------------------------
export const CAMERA = {
  fov: 70,
  near: 0.1,
  far: 1200,
  startPitch: 0.14, // radians above the horizon (low chase cam)
  minPitch: -0.35,
  maxPitch: 1.25,
  firstPersonPitch: 1.45, // |pitch| limit looking up/down in player mode
  eyeHeight: 0.92, // eye height as a fraction of player height (player mode)
  distance: 9.5, // resting boom length, m
  minDistance: 2.5, // wheel in past this enters player mode
  maxDistance: 26,
  followLerp: 14, // 1/s: the one smoothing stage, on the point the camera follows
  targetHeight: 1.2, // look-at point as a fraction of player height
  lookSensitivity: 0.0026, // rad per pixel of mouse movement
  zoomStep: 0.9, // m per wheel notch
  zoomEase: 12, // 1/s the zoom glides to its target
  speedFov: 6, // degrees the FOV widens at sprint speed
  speedEase: 3, // 1/s the speed framing eases in and out
  clearEase: 6, // 1/s the boom eases back out once a wall stops blocking it
}

// --- Bloxity (bloxity.js, avatar/) -------------------------------------------------
// SDK setting keys this game listens for; registering a listener makes the control
// appear in the portal's settings menu.
export const SETTINGS = {
  graphics_quality: { def: DEFAULT_GRAPHICS, type: 'enum', values: ['Low', 'Medium', 'High', 'Ultra'] },
  camera_sensitivity: { def: '1', type: 'number', min: 0.1, max: 5 },
  show_fps: { def: 'false', type: 'bool' },
  fullscreen: { def: 'false', type: 'bool' },
  master_volume: { def: '80', type: 'number', min: 0, max: 100 },
}

// The base rig, measured from player.glb: origin at the feet, 6.4 units tall at bind pose.
export const RIG_HEIGHT = 6.4
// Bind-pose values of the rig nodes the SDK proportions drive.
export const RIG = { armOffsetX: 2, legOffsetX: 0.6, neckOffsetY: 0.6, legLength: 2.4 }
// Every kid (local + remote, Bloxity avatar or the procedural fallback) is drawn with child
// proportions on top of their SDK proportions: short legs, a small torso + arms, a big head, a
// little shorter overall. Parents (parent mode) keep the adult shape. Rig-space multipliers.
export const CHILD_LOOK = {
  legs: 0.72, // leg length (the rig drops by what the legs lose, so feet stay on the ground)
  torso: 0.85, // torso + arms, uniform (no shear on the elbows)
  head: 1.4, // head size vs the adult head
  overall: 0.9, // whole character, after the above
}
// getProportions() ranges, straight from the SDK spec; clamped before they reach the scene graph.
export const PROPORTIONS = {
  height: { def: 1, min: 0.5, max: 1.6 },
  shoulderWidth: { def: 1, min: 0.5, max: 1.5 },
  armLength: { def: 1, min: 0.05, max: 3 },
  legOffsetX: { def: 1, min: -0.7, max: 5 },
  torsoScaleX: { def: 1, min: 0.3, max: 2 },
  neckHeight: { def: 1, min: 0.94, max: 1.2 },
  headScale: { def: 1, min: 0.3, max: 2.6 },
}

// Procedural animation (avatar/animator.js), ported from Clean Leaves for Loot.
// Rotations are radians in CHARACTER space: +X swings a limb backward, +Y yaws, +Z rolls.
const deg = (d) => (d * Math.PI) / 180
export const ANIM = {
  airborneDelay: 0.07, // s off the ground before the air pose (ignores a step down a ledge)
  // Walk -> run is one cycle at two depths; phase advances with distance travelled.
  locomotion: {
    minFrequency: 0.7,
    maxFrequency: 3.6,
    strideDistance: 3.8, // m per cycle
    idleSpeed: 0.6,
    walkSpeed: 2.5,
    runSpeed: 8,
    sprintSpeed: 13,
    hipSwing: { walk: deg(22), run: deg(42), sprint: deg(56) },
    kneeBend: { walk: deg(30), run: deg(58), sprint: deg(72) },
    armSwing: { walk: deg(18), run: deg(36), sprint: deg(52) },
    elbowBend: { walk: deg(14), run: deg(44), sprint: deg(70) },
    torsoTwist: { walk: deg(4), run: deg(7), sprint: deg(9) },
    torsoLean: { walk: deg(3), run: deg(10), sprint: deg(18) },
    headCounterTwist: { walk: deg(2), run: deg(4), sprint: deg(5) },
    torsoRoll: { walk: deg(2), run: deg(3), sprint: deg(3) },
    bob: { walk: 0.03, run: 0.07, sprint: 0.09 }, // m, on the avatar root
    bankAngle: deg(9),
    bankRate: 8,
  },
  idle: {
    breathFrequency: 0.35,
    breathAmount: deg(1.8),
    breathBob: 0.007,
    basePose: {
      ArmL1: { x: deg(-4), z: deg(8) },
      ArmL2: { x: deg(12) },
      ArmR1: { x: deg(-4), z: deg(-8) },
      ArmR2: { x: deg(12) },
      LegL1: { x: deg(-4) },
      LegR1: { x: deg(4) },
    },
  },
  airborne: {
    rise: {
      LegL1: { x: deg(-38) }, LegR1: { x: deg(8) }, LegL2: { x: deg(62) }, LegR2: { x: deg(40) },
      ArmL1: { x: deg(-40), z: deg(34) }, ArmR1: { x: deg(-30), z: deg(-34) },
      ArmL2: { x: deg(30) }, ArmR2: { x: deg(30) }, Spine1: { x: deg(6) },
    },
    fall: {
      LegL1: { x: deg(-14) }, LegR1: { x: deg(10) }, LegL2: { x: deg(22) }, LegR2: { x: deg(18) },
      ArmL1: { x: deg(-70), z: deg(40) }, ArmR1: { x: deg(-60), z: deg(-40) },
      ArmL2: { x: deg(20) }, ArmR2: { x: deg(20) }, Spine1: { x: deg(-4) },
    },
    velocityReference: 8, // m/s vertical speed that reads as fully rising / falling
  },
  landing: {
    duration: 0.16,
    pose: {
      LegL1: { x: deg(-34) }, LegR1: { x: deg(-34) }, LegL2: { x: deg(58) }, LegR2: { x: deg(58) },
      ArmL1: { x: deg(-18), z: deg(20) }, ArmR1: { x: deg(-18), z: deg(-20) }, Spine1: { x: deg(14) },
    },
    bobY: -0.2,
  },
  transitions: { toLocomotion: 0.14, toAirborne: 0.12, toLanding: 0.06 }, // s to blend a pose change
}

export function clamp(n, min, max) {
  return n < min ? min : n > max ? max : n
}

// Coerce one raw SDK string against its SETTINGS entry.
export function coerceSetting(key, raw) {
  const spec = SETTINGS[key]
  if (!spec) return raw
  const value = raw === '' || raw == null ? spec.def : raw
  if (spec.type === 'bool') return value === 'true' || value === true
  if (spec.type === 'enum') return spec.values.includes(value) ? value : spec.def
  const n = Number(value)
  return clamp(Number.isFinite(n) ? n : Number(spec.def), spec.min, spec.max)
}

// --- Server link (net.js; ../Get-adopted-backend) ----------------------------------
// Dev talks to a local `npm start` backend (VITE_SERVER_URL_DEV overrides); production resolves the
// Bloxity Legion endpoint through the SDK. Without a server the game plays on the browser save.
export const SERVER_URL = import.meta.env.DEV ? import.meta.env.VITE_SERVER_URL_DEV || 'ws://localhost:2567' : ''
export const NET = {
  saveEvery: 4, // s between saves while something changed
  requestTimeout: 6, // s a daily claim waits for the server's answer
  retry: 3, // s before the first reconnect attempt (doubles up to retryMax)
  retryMax: 60,
  rejoin: 2, // s after a dropped room before rejoining
}

// --- Multiplayer: the other kids (net.js, remote.js; backend presence.ts) ------------------------
export const REMOTE = {
  poseEvery: 0.1, // s between pose updates sent
  tripEvery: 0.5, // s between checks for a changed trip (zone / stage / outfit / parent / look)
  delay: 0.15, // s others are drawn behind real time (smooth interpolation)
  drawDist: 70, // m: kids further away are hidden
  maxDrawn: 24, // full avatars drawn at once (the nearest)
  tagDist: 26, // m: name tags shown this close
  aliveEvery: 1, // s between `alive` beats from the game loop (no beat for 5 s = away for the others)
  activeEvery: 2, // s between `active` messages while the player gives input (none for 60 s = idle)
}
// --- Bloxity leaderboards: the ids the backend reports to (constants.ts BOARDS). define() makes the
// portal's trophy button show them.
export const LEADERBOARDS = [
  { id: 'adoptions', label: 'Times Adopted', order: 'desc', mode: 'best', format: 'number', reset: 'none' },
  { id: 'families', label: 'Families Collected', order: 'desc', mode: 'best', format: 'number', reset: 'none' },
  { id: 'coins', label: 'Richest Kids', order: 'desc', mode: 'latest', format: 'compact', reset: 'none' },
]
// --- Bloxity emotes (emotes.js): the portal's emote wheel; an emote stops when you move.
export const EMOTES = {
  blendIn: 0.12, // s
  stopSpeed: 0.6, // m/s of movement that cancels an emote
}

// =====================================================================================================
// --- GET ADOPTED! (src/home/*) ------------------------------------------------------------------------
// The Children's Home: wake up in your dorm bed, eat Big Bertha's breakfast (find the GOLDEN pancake!),
// play in the playroom until your name is called, then the curtain rises on your new family.
// Everything is earned or bought with coins only: nothing in the game costs premium currency.
// Layout (metres, +X east, +Z south, floor y 0): one building x -30..30, z -40..20, open-topped
// (a doll's house the chase cam can look into), rooms off one corridor:
//
//   z -40 ┌──────── STAGE HALL ───────┬──────── PLAYROOM ─────────┐
//         │  stage + curtain (north)  │ ball pit, slide, trampoline│
//   z -14 ├────────door───────────────┴───────────door───────────┤
//         │                    CORRIDOR                           │
//   z  -6 ├────────door───────────────┬───────────door───────────┤
//         │         DORMITORY         │       DINING HALL         │
//   z  20 └───────────────────────────┴───────────────────────────┘
//        x -30                       x 0                          x 30
export const HOME = {
  bounds: { x0: -30, x1: 30, z0: -40, z1: 20 },
  wallH: 8, // under the ceiling (the roof sits on top: building.js)
  roof: { rise: 6.5, overhang: 1.4, color: '#e0705a', ceiling: '#fff6ea' },
  wallT: 0.4,
  doorW: 5,
  rooms: {
    dorm: { x0: -30, x1: 0, z0: -6, z1: 20, door: { x: -15, z: -6 }, name: 'Dormitory', wall: '#ffd9e6', trim: '#ff8fb4', floor: '#d9a06b' },
    dining: { x0: 0, x1: 30, z0: -6, z1: 20, door: { x: 15, z: -6 }, name: "Big Bertha's Breakfast", wall: '#fff1c9', trim: '#ffb347', floor: '#c98a5a' },
    corridor: { x0: -30, x1: 30, z0: -14, z1: -6, name: 'Hallway', wall: '#d8f1ff', trim: '#59b7ff', floor: '#b98458' },
    playroom: { x0: 0, x1: 30, z0: -40, z1: -14, door: { x: 15, z: -14 }, name: 'Playroom', wall: '#dcffd9', trim: '#4fd67a', floor: '#e0a96e' },
    stage: { x0: -30, x1: 0, z0: -40, z1: -14, door: { x: -15, z: -14 }, name: 'Family Stage', wall: '#ece0ff', trim: '#a46bff', floor: '#a8714a' },
  },
  // Dorm beds: head against the wall, you lie facing up, feet toward the aisle. 12 beds.
  bed: { len: 2.7, w: 1.5, top: 0.62 },
  beds: [
    ...[-1, 3, 7, 11, 15].map((z) => ({ x: -28.4, z, yaw: Math.PI / 2 })),
    ...[-1, 3, 7, 11, 15].map((z) => ({ x: -1.6, z, yaw: -Math.PI / 2 })),
    ...[-20.5, -9.5].map((x) => ({ x, z: 18.4, yaw: Math.PI })),
  ],
  // Dining: Bertha's counter along the south wall, three long tables (benches both sides).
  counter: { x0: 5, x1: 25, z: 17.4, pickup: { x: 15, z: 14.6 }, bertha: { x: 15, z: 18.9 } },
  tables: [7, 15, 23].map((x) => ({ x, z0: -1.5, z1: 9.5 })),
  seatZ: [0, 2.6, 5.2, 7.8],
  seatOff: 1.15, // m from the table's centre line to a bench seat
  seatH: 0.5,
  tableH: 0.86,
  // Playroom toys.
  pit: { x0: 18, x1: 28.6, z0: -38.6, z1: -29, wallH: 0.95, balls: 260, ballsMobile: 140, ballR: 0.3 },
  slide: { x: 13.2, z: -33.8, top: 3.3, end: { x: 19.4, z: -33.8 } },
  trampolines: [{ x: 5, z: -19.5 }, { x: 9.5, z: -19.5 }, { x: 5, z: -24 }],
  trampoline: { r: 1.55, h: 0.55, launch: 17, comboUp: 1.2, comboMax: 6 },
  blocks: { x: 6.5, z: -33, n: 18 },
  plush: [{ x: 3.5, z: -27, kind: 'bear' }, { x: 26, z: -18, kind: 'bunny' }, { x: 12, z: -26, kind: 'bear' }, { x: 23, z: -24, kind: 'ball' }, { x: 16, z: -20, kind: 'ball' }, { x: 3.5, z: -38, kind: 'bunny' }],
  // Stage hall: the stage along the north wall, the curtain across it, the reveal mark at the front.
  frontDoor: { x: 30, z: -10 }, // the corridor's east end opens onto the porch + lawn
  // Where a family's vehicle lands on the front lawn (east of the porch).
  pad: { x: 47, z: -10 },
  stage: { x0: -27, x1: -3, z0: -40, z1: -28.5, h: 1.2, curtainZ: -33.2, curtainX0: -25, curtainX1: -5, curtainH: 5.6, mark: { x: -15, z: -30.2 }, familyZ: -35.4 },
  benches: [-24, -20.5, -17].flatMap((z) => [{ x: -21, z }, { x: -9, z }]),
}

// The flow of one round (stages.js). Order = the HUD tracker.
export const ROUND = {
  steps: [
    { id: 'wake', icon: '🛏️', label: 'Wake up' },
    { id: 'makeover', icon: '🎀', label: 'Makeover' },
    { id: 'breakfast', icon: '🥞', label: 'Breakfast' },
    { id: 'manners', icon: '📝', label: 'Manners' },
    { id: 'playroom', icon: '🧸', label: 'Playroom' },
    { id: 'stage', icon: '🎭', label: 'The Stage' },
    { id: 'ride', icon: '🚀', label: 'Ride Home' },
    { id: 'world', icon: '🏡', label: 'New Home' },
  ],
  // Offline only (the server decides online): seconds in the playroom before your name is called.
  callAfter: [24, 42],
  // Rewards (coins).
  coins: { wake: 5, breakfast: 25, golden: 150, playroomTick: 2, bounceCombo: 10, ducky: 30, pitDive: 8, slide: 4, tower: 15, adopted: 60, newFamily: 120, arrive: 40, moment: 35, momentRepeat: 5, treasure: 20, makeover: 15, mannersStar: 10, mannersPerfect: 40, perfectBite: 2, perfectPlate: 20 },
  goldenChance: 1 / 30, // offline roll; the server's is GOLDEN_CHANCE (backend constants.ts)
  pancakes: 3, // stacked on your plate; the golden one (if any) is the bottom one
  bitesPerPancake: 3,
  // eating to the beat (the music's quarter notes): a tap this close to a beat (s) is PERFECT / GOOD;
  // either keeps the combo going. Taps off the beat still eat (nobody gets stuck), they just break it.
  eatBeat: { perfect: 0.09, good: 0.17, milestones: [3, 5, 7, 9] },
}

export const RARITY = {
  common: { label: 'COMMON', color: '#e8eef6', glow: '#ffffff', weight: 10 },
  rare: { label: 'RARE', color: '#4fb4ff', glow: '#3aa0ff', weight: 4.5 },
  epic: { label: 'EPIC', color: '#c06bff', glow: '#a646ff', weight: 1.6 },
  legendary: { label: 'LEGENDARY', color: '#ffc93c', glow: '#ffb000', weight: 0.6 },
  secret: { label: 'SECRET', color: '#ff5fd2', glow: '#ff4fd8', weight: 0.25 },
}

// 16 families + 2 secret ones. Look: crowd NPC colours + `parts` (simple shapes on the head / body /
// back, relative to the NPC's feet, +Z = front) + a particle theme for the reveal and following.
// `world` / `ride` name where they live (the ride home is the next build step).
// Keep ids in step with the backend's FAMILY_IDS / weights (constants.ts).
export const FAMILIES = [
  { id: 'farmers', name: 'The Farmers', rarity: 'common', world: 'Sunny Farm', ride: 'Tractor', skin: '#f1c27d', shirt: '#d9483b', pants: '#3b5fa8', hair: '#7a4a21', fx: ['#ffd84a', '#7cff6b'], line: 'Yeehaw, welcome to the family!', voice: 'cheer',
    parts: [{ s: 'cyl', at: 'head', r: 0.36, h: 0.05, y: 0.12, c: '#e8c36a' }, { s: 'cyl', at: 'head', r: 0.2, h: 0.18, y: 0.22, c: '#e8c36a' }] },
  { id: 'chefs', name: 'The Chefs', rarity: 'common', world: 'Cake Kitchen', ride: 'Food Truck', skin: '#e9b48a', shirt: '#ffffff', pants: '#2b2b33', hair: '#2a1a10', fx: ['#ffffff', '#ffb0c8'], line: 'Mmm! Who wants cookies?', voice: 'cheer',
    parts: [{ s: 'cyl', at: 'head', r: 0.2, h: 0.32, y: 0.3, c: '#ffffff' }, { s: 'sphere', at: 'head', r: 0.24, y: 0.5, c: '#ffffff', sy: 0.6 }] },
  { id: 'cowboys', name: 'The Cowboys', rarity: 'common', world: 'Dusty Ranch', ride: 'Horse Wagon', skin: '#d8a274', shirt: '#b5652a', pants: '#3a4f7a', hair: '#4a2a14', fx: ['#e8b06a', '#ffd84a'], line: 'Howdy, partner!', voice: 'cheer',
    parts: [{ s: 'cyl', at: 'head', r: 0.42, h: 0.04, y: 0.1, c: '#8a5a2b' }, { s: 'cyl', at: 'head', r: 0.2, h: 0.24, y: 0.22, c: '#8a5a2b' }] },
  { id: 'clowns', name: 'The Clowns', rarity: 'common', world: 'Big Top Circus', ride: 'Clown Car', skin: '#fff3ee', shirt: '#ff4f9a', pants: '#3aa0ff', hair: '#ff6a2a', fx: ['#ff4f6d', '#4fd6ff', '#ffd84a'], line: 'Honk honk! Surprise!', voice: 'honk',
    parts: [{ s: 'sphere', at: 'head', r: 0.075, y: -0.02, z: 0.2, c: '#ff2a2a' }, { s: 'sphere', at: 'head', r: 0.2, x: -0.2, y: 0.12, c: '#ff6a2a' }, { s: 'sphere', at: 'head', r: 0.2, x: 0.2, y: 0.12, c: '#ff6a2a' }] },
  { id: 'royals', name: 'The Royals', rarity: 'common', world: 'Candy Castle', ride: 'Golden Carriage', skin: '#f3cfa8', shirt: '#7a2ad9', pants: '#ffd84a', hair: '#e8c36a', fx: ['#ffd84a', '#c06bff'], line: 'Welcome, little prince or princess!', voice: 'fanfare',
    parts: [{ s: 'cyl', at: 'head', r: 0.2, h: 0.14, y: 0.24, c: '#ffcf3a', open: true }, { s: 'sphere', at: 'head', r: 0.045, y: 0.34, z: 0.18, c: '#ff3a6a' }] },
  { id: 'ninjas', name: 'The Ninjas', rarity: 'common', world: 'Hidden Dojo', ride: 'Paper Kite', skin: '#e1b088', shirt: '#22222c', pants: '#22222c', hair: '#111', fx: ['#c8d2e8', '#ff4f4f'], line: '...Hi-YAH! Welcome.', voice: 'whoosh',
    parts: [{ s: 'box', at: 'head', w: 0.42, h: 0.1, d: 0.42, y: 0.08, c: '#d62a3a' }, { s: 'box', at: 'head', w: 0.06, h: 0.32, d: 0.04, x: -0.1, y: 0.02, z: -0.22, c: '#d62a3a' }] },
  { id: 'pirates', name: 'The Pirates', rarity: 'rare', world: 'Treasure Sea', ride: 'Pirate Ship', skin: '#d9a47a', shirt: '#f2efe4', pants: '#3a2a1a', hair: '#2a1a10', fx: ['#ffd84a', '#4fd6ff'], line: 'Arrr! Ye be one of us now!', voice: 'arr',
    parts: [{ s: 'box', at: 'head', w: 0.62, h: 0.16, d: 0.3, y: 0.18, c: '#1d1d24' }, { s: 'sphere', at: 'head', r: 0.06, x: 0.08, y: 0.03, z: 0.19, c: '#111' }, { s: 'sphere', at: 'head', r: 0.05, y: 0.22, z: 0.16, c: '#ffffff' }] },
  { id: 'superheroes', name: 'The Superheroes', rarity: 'rare', world: 'Hero City', ride: 'Hero Jet', skin: '#f0c49a', shirt: '#2a6aff', pants: '#2a6aff', hair: '#1a1410', fx: ['#ff3a3a', '#ffd84a', '#2a6aff'], line: 'Up, up and HOME we go!', voice: 'fanfare',
    parts: [{ s: 'box', at: 'body', w: 0.6, h: 1.0, d: 0.05, y: 0.75, z: -0.2, c: '#ff2a3a', tilt: 0.15 }, { s: 'box', at: 'head', w: 0.4, h: 0.09, d: 0.06, y: 0.03, z: 0.18, c: '#111' }] },
  { id: 'wizards', name: 'The Wizards', rarity: 'rare', world: 'Starlight Tower', ride: 'Flying Broom', skin: '#f2d0b4', shirt: '#3b2aa8', pants: '#3b2aa8', hair: '#d8d8e8', fx: ['#a98bff', '#7cf0ff', '#ffffff'], line: 'Abraca-family!', voice: 'magic',
    parts: [{ s: 'cone', at: 'head', r: 0.28, h: 0.7, y: 0.45, c: '#3b2aa8' }, { s: 'cyl', at: 'head', r: 0.36, h: 0.04, y: 0.12, c: '#3b2aa8' }, { s: 'sphere', at: 'head', r: 0.05, y: 0.5, z: 0.14, c: '#ffe14a', glow: true }] },
  { id: 'robots', name: 'The Robots', rarity: 'rare', world: 'Gear Planet', ride: 'Rocket Train', skin: '#b8c4d4', shirt: '#7f8ea6', pants: '#56627a', hair: '#7f8ea6', fx: ['#7cf0ff', '#ffffff'], line: 'BEEP BOOP. FAMILY. DETECTED.', voice: 'robot',
    parts: [{ s: 'cyl', at: 'head', r: 0.02, h: 0.3, y: 0.32, c: '#56627a' }, { s: 'sphere', at: 'head', r: 0.07, y: 0.5, c: '#ff4f4f', glow: true }, { s: 'box', at: 'head', w: 0.36, h: 0.08, d: 0.05, y: 0.04, z: 0.19, c: '#7cf0ff', glow: true }] },
  { id: 'mermaids', name: 'The Merfolk', rarity: 'rare', world: 'Coral Kingdom', ride: 'Bubble Sub', skin: '#bfe8e0', shirt: '#2ad1c0', pants: '#18a89a', hair: '#ff6ab4', fx: ['#7cf0ff', '#ffffff', '#ff8fd0'], line: 'Bloop! Welcome under the sea!', voice: 'bubble',
    parts: [{ s: 'cone', at: 'body', r: 0.32, h: 0.4, y: 0.06, z: -0.35, c: '#18a89a', rx: -1.2 }, { s: 'sphere', at: 'head', r: 0.06, x: 0.16, y: 0.16, z: 0.08, c: '#ffd0ea' }] },
  { id: 'vampires', name: 'The Vampires', rarity: 'epic', world: 'Moonlit Manor', ride: 'Bat Carriage', skin: '#e9e4f0', shirt: '#1b1b24', pants: '#1b1b24', hair: '#141018', fx: ['#ff2a4a', '#5a2aa8'], line: 'Bleh-bleh! We vant to adopt you!', voice: 'vamp',
    parts: [{ s: 'box', at: 'body', w: 0.8, h: 1.25, d: 0.05, y: 0.75, z: -0.2, c: '#a8122a', tilt: 0.1 }, { s: 'box', at: 'body', w: 0.8, h: 0.3, d: 0.3, y: 1.38, z: -0.08, c: '#1b1b24', tilt: -0.35 }, { s: 'cone', at: 'head', r: 0.018, h: 0.06, x: -0.05, y: -0.12, z: 0.18, c: '#ffffff', rx: Math.PI }, { s: 'cone', at: 'head', r: 0.018, h: 0.06, x: 0.05, y: -0.12, z: 0.18, c: '#ffffff', rx: Math.PI }] },
  { id: 'aliens', name: 'The Aliens', rarity: 'epic', world: 'Planet Zorb', ride: 'Flying Saucer', skin: '#7cff6b', shirt: '#b14bff', pants: '#2a1a5a', hair: '#7cff6b', fx: ['#7cff6b', '#c06bff', '#7cf0ff'], line: 'Greetings, Earth child! Zib zib!', voice: 'alien',
    parts: [{ s: 'cyl', at: 'head', r: 0.018, h: 0.34, x: -0.1, y: 0.32, c: '#58d84a', rz: 0.3 }, { s: 'cyl', at: 'head', r: 0.018, h: 0.34, x: 0.1, y: 0.32, c: '#58d84a', rz: -0.3 }, { s: 'sphere', at: 'head', r: 0.06, x: -0.15, y: 0.48, c: '#ff5fd2', glow: true }, { s: 'sphere', at: 'head', r: 0.06, x: 0.15, y: 0.48, c: '#ff5fd2', glow: true }] },
  { id: 'astronauts', name: 'The Astronauts', rarity: 'epic', world: 'Moon Base', ride: 'Space Rocket', skin: '#f0c49a', shirt: '#f2f4f8', pants: '#f2f4f8', hair: '#3a2a1a', fx: ['#ffffff', '#7cf0ff', '#ffd84a'], line: '3, 2, 1... FAMILY!', voice: 'radio',
    parts: [{ s: 'sphere', at: 'head', r: 0.32, y: 0.02, c: '#cfe8ff', glass: true }, { s: 'box', at: 'body', w: 0.46, h: 0.56, d: 0.26, y: 1.05, z: -0.26, c: '#dfe4ee' }] },
  { id: 'dinosaurs', name: 'The Dinosaurs', rarity: 'legendary', world: 'Dino Island', ride: 'Volcano Raft', skin: '#5ccf4a', shirt: '#5ccf4a', pants: '#3a9a2e', hair: '#ff9a2a', fx: ['#7cff6b', '#ffb02a', '#ff5a2a'], line: 'RAAAWR! (That means welcome!)', voice: 'rawr',
    parts: [{ s: 'cone', at: 'body', r: 0.24, h: 1.0, y: 0.5, z: -0.6, c: '#3a9a2e', rx: -1.3 }, { s: 'cone', at: 'head', r: 0.08, h: 0.18, y: 0.24, c: '#ff9a2a' }, { s: 'cone', at: 'body', r: 0.08, h: 0.18, y: 1.4, z: -0.18, c: '#ff9a2a', rx: -0.5 }, { s: 'cone', at: 'body', r: 0.08, h: 0.18, y: 1.1, z: -0.24, c: '#ff9a2a', rx: -0.7 }, { s: 'box', at: 'head', w: 0.3, h: 0.16, d: 0.2, y: -0.04, z: 0.22, c: '#5ccf4a' }] },
  { id: 'dragons', name: 'The Dragon Riders', rarity: 'legendary', world: 'Ember Peaks', ride: 'Real Dragon', skin: '#e9b48a', shirt: '#c8321e', pants: '#5a1a12', hair: '#2a120a', fx: ['#ff5a2a', '#ffb02a', '#ffd84a'], line: 'Hold on tight, little one!', voice: 'roar',
    parts: [{ s: 'cone', at: 'head', r: 0.06, h: 0.3, x: -0.14, y: 0.26, c: '#ffd84a', rz: 0.4 }, { s: 'cone', at: 'head', r: 0.06, h: 0.3, x: 0.14, y: 0.26, c: '#ffd84a', rz: -0.4 }, { s: 'box', at: 'body', w: 1.4, h: 0.6, d: 0.04, y: 1.2, z: -0.26, c: '#c8321e', tilt: 0.25 }] },
  // Secret families: never shown in the Collection until found ("???").
  { id: 'ghosts', name: 'The Friendly Ghosts', rarity: 'secret', secret: true, world: 'Misty Mansion', ride: 'Floating Bedsheet', skin: '#f4f8ff', shirt: '#f4f8ff', pants: '#f4f8ff', hair: '#f4f8ff', fx: ['#ffffff', '#b8d8ff'], line: 'Boo! ...We mean, hello!', voice: 'boo', hint: 'A lantern glows in the dorm... but only in the dark 🌙',
    parts: [{ s: 'cone', at: 'body', r: 0.55, h: 1.7, y: 0.85, c: '#f4f8ff', glass: true }] },
  { id: 'unicorns', name: 'The Rainbow Unicorns', rarity: 'secret', secret: true, world: 'Cloud Kingdom', ride: 'Rainbow Bridge', skin: '#fff0fb', shirt: '#ff9ad8', pants: '#a6e1ff', hair: '#c79bff', fx: ['#ff4f6d', '#ffd84a', '#7cff6b', '#4fd6ff', '#c77dff'], line: 'Sparkle sparkle! You are magical!', voice: 'magic', hint: 'Something sparkles deep in the ball pit... 🌈',
    parts: [{ s: 'cone', at: 'head', r: 0.06, h: 0.38, y: 0.3, z: 0.12, c: '#ffd84a', rx: 0.35, glow: true }, { s: 'sphere', at: 'head', r: 0.14, x: 0, y: 0.18, z: -0.18, c: '#ff9ad8' }] },
  { id: 'timetravelers', name: 'The Time Travellers', rarity: 'secret', secret: true, world: 'Clockwork Rift', ride: 'Time Saucer', skin: '#f0c49a', shirt: '#2ad1c0', pants: '#3b2aa8', hair: '#e8e8f4', fx: ['#7cf0ff', '#c79bff', '#ffd84a'], line: 'We came from tomorrow to find YOU!', voice: 'radio', hint: 'A golden key hides in the dining hall... and an old clock waits 🔑',
    parts: [{ s: 'box', at: 'head', w: 0.44, h: 0.1, d: 0.08, y: -0.02, z: 0.2, c: '#7cf0ff', glow: true }, { s: 'cyl', at: 'body', r: 0.16, h: 0.05, y: 0.95, z: 0.16, c: '#ffd84a', rx: Math.PI / 2 }] },
  { id: 'yetis', name: 'The Snow Yetis', rarity: 'secret', secret: true, world: 'Frosty Peaks', ride: 'Snow Sleigh', skin: '#eef6ff', shirt: '#eef6ff', pants: '#d8e8ff', hair: '#ffffff', fx: ['#ffffff', '#9fe4ff'], line: 'Brrr-ILLIANT! Big snowy hugs!', voice: 'roar', hint: "Peek in Big Bertha's freezer... if you're lucky ❄️",
    parts: [{ s: 'sphere', at: 'body', r: 0.42, y: 1.05, c: '#ffffff', sy: 1.25 }, { s: 'cone', at: 'head', r: 0.06, h: 0.2, x: -0.16, y: 0.2, c: '#9fe4ff', rz: 0.4 }, { s: 'cone', at: 'head', r: 0.06, h: 0.2, x: 0.16, y: 0.2, c: '#9fe4ff', rz: -0.4 }] },
]
// Golden pancake this round: rare+ weights x this (the server uses the same rule).
export const GOLDEN_LUCK = 2.2

// Staff (crowd NPCs, scale = grown-ups).
export const STAFF = {
  bertha: { name: 'Big Bertha', scale: 1.28, shirt: '#ffffff', pants: '#ff8fb4', skin: '#c98a5a', hair: '#2a1a10', hat: true, hatColor: '#ffffff', lines: ['Pancakes! Get your pancakes!', 'Eat up, sweetie!', 'Who wants syrup?', 'Hot off the griddle!', 'One of these is GOLDEN, you know...'] },
  daisy: { name: 'Miss Daisy', scale: 1.2, shirt: '#ffb347', pants: '#5a4ad9', skin: '#f2c79a', hair: '#e8c36a', lines: ['Rise and shine, little ones!', 'Time for breakfast!', 'Big day today!', 'Families are visiting today!'] },
  hattie: { name: 'Ms. Hattie', scale: 1.22, shirt: '#5a4ad9', pants: '#2a2a3a', skin: '#e9c4a8', hair: '#bbbbc8', lines: ['Mind your manners!', 'Walk, do not run!', 'Who will be adopted next?', 'Ooh, I love Family Day.'] },
}

// Adaptive music (home/music.js): stems mixed per room. 0..1 per stem.
export const MUSIC = {
  bpm: 104,
  mixes: {
    wake: { pad: 0.7, box: 0.9, bass: 0, drums: 0, bells: 0.2, shaker: 0 },
    dorm: { pad: 0.7, box: 0.8, bass: 0.35, drums: 0, bells: 0.3, shaker: 0.2 },
    corridor: { pad: 0.6, box: 0.5, bass: 0.5, drums: 0.25, bells: 0.3, shaker: 0.4 },
    dining: { pad: 0.55, box: 0.5, bass: 0.7, drums: 0.45, bells: 0.6, shaker: 0.6 },
    playroom: { pad: 0.5, box: 0.6, bass: 0.85, drums: 0.8, bells: 0.8, shaker: 0.8 },
    stage: { pad: 0.8, box: 0.3, bass: 0.55, drums: 0.2, bells: 0.5, shaker: 0.1 },
    tension: { pad: 0.9, box: 0, bass: 0, drums: 0, bells: 0, shaker: 0 },
    silent: { pad: 0, box: 0, bass: 0, drums: 0, bells: 0, shaker: 0 },
    family: { pad: 0.7, box: 0.7, bass: 0.8, drums: 0.7, bells: 0.9, shaker: 0.6 },
  },
}

// --- Step 6: the ride home + the family worlds (home/vehicles.js, worlds.js, ride.js, moments.js) ------
// Every family world is built at WORLD_ORIGIN when you get there (one at a time, colliders removed when
// you leave). `biome` picks the builder, the rest tints it per family. Other kids in the same family's
// world see you there (presence zone 'world', dest = the family's index in FAMILIES).
export const WORLD_ORIGIN = { x: 3000, z: 0 }
export const WORLD_R = 46 // m: playable radius (invisible wall beyond)
// sky: day palette overrides on TIME_OF_DAY.day (night = a night-time world), gravity: x on the player,
// music: home/music.js theme, fx: ambient particle kind.
export const BIOMES = {
  space: { sky: { zenith: '#05031a', horizon: '#3a1a6a', sunColor: '#d8c8ff', sunIntensity: 1.6, hemiSky: '#8a7aff', hemiGround: '#3a2a5a', hemiIntensity: 0.7, stars: 1, exposure: 1.1, sunElevation: 40 }, gravity: 0.42, music: 'space', fx: 'twinkle', ground: '#8f86a8', ground2: '#6f6690' },
  sea: { sky: { zenith: '#1a8ff0', horizon: '#bff0ff', sunColor: '#fff2d0' }, gravity: 1, music: 'sea', fx: 'bubbles', ground: '#f2d9a0', ground2: '#e8c888' },
  sky: { sky: { zenith: '#ff9ad8', horizon: '#ffe8f6', sunColor: '#fff4e0', hemiSky: '#ffe0f4', hemiGround: '#ffffff', exposure: 1.0 }, gravity: 0.7, music: 'sky', fx: 'sparkles', ground: '#ffffff', ground2: '#f2f4ff' },
  farm: { sky: { zenith: '#3a9af0', horizon: '#d8f0ff', sunColor: '#fff0c8' }, gravity: 1, music: 'farm', fx: 'leaves', ground: '#8fd86a', ground2: '#b88a52' },
  castle: { sky: { zenith: '#6ab8ff', horizon: '#ffe0f0', sunColor: '#fff2e0' }, gravity: 1, music: 'castle', fx: 'sparkles', ground: '#9be07a', ground2: '#d8c0e8' },
  spooky: { sky: { zenith: '#0a0620', horizon: '#4a2a6a', sunColor: '#c8b8ff', sunIntensity: 0.9, hemiSky: '#6a5aa8', hemiGround: '#2a1a3a', hemiIntensity: 0.6, stars: 1, exposure: 1.15, sunElevation: 30 }, gravity: 0.9, music: 'spooky', fx: 'wisps', ground: '#4a5a4a', ground2: '#3a3a4a' },
  volcano: { sky: { zenith: '#ff8a3a', horizon: '#ffd8a0', sunColor: '#ffe0b0', hemiSky: '#ffd0a0', hemiGround: '#6a3a1a' }, gravity: 1, music: 'volcano', fx: 'embers', ground: '#6fbf4a', ground2: '#5a3a2a' },
  town: { sky: { zenith: '#4aa8ff', horizon: '#e0f4ff', sunColor: '#fff4e0' }, gravity: 1, music: 'town', fx: 'confetti', ground: '#e8d8c0', ground2: '#ffb8d0' },
  snow: { sky: { zenith: '#7ab8ff', horizon: '#f0f8ff', sunColor: '#ffffff', hemiSky: '#e8f4ff', hemiGround: '#c8d8f0', exposure: 0.8, sunIntensity: 2.0 }, gravity: 1, music: 'snow', fx: 'snow', ground: '#f4f8ff', ground2: '#d8e8ff' },
  time: { sky: { zenith: '#1a0a4a', horizon: '#2ad1c0', sunColor: '#e0d0ff', sunIntensity: 1.4, hemiSky: '#9a8aff', hemiGround: '#2a1a5a', hemiIntensity: 0.8, stars: 1, exposure: 1.1, sunElevation: 45 }, gravity: 0.6, music: 'time', fx: 'clocks', ground: '#3a2a7a', ground2: '#2ad1c0' },
}
// family id -> [biome, vehicle kind, centrepiece]
export const FAMILY_WORLD = {
  farmers: ['farm', 'car', 'barn'],
  cowboys: ['farm', 'carriage', 'ranch'],
  chefs: ['town', 'car', 'cake'],
  clowns: ['town', 'car', 'circus'],
  royals: ['castle', 'carriage', 'castle'],
  ninjas: ['town', 'jet', 'dojo'],
  pirates: ['sea', 'ship', 'treasure'],
  superheroes: ['town', 'jet', 'towers'],
  wizards: ['castle', 'carriage', 'tower'],
  robots: ['space', 'rocket', 'gears'],
  mermaids: ['sea', 'ship', 'coral'],
  vampires: ['spooky', 'carriage', 'manor'],
  aliens: ['space', 'saucer', 'pods'],
  astronauts: ['space', 'rocket', 'base'],
  dinosaurs: ['volcano', 'dragon', 'eggs'],
  dragons: ['volcano', 'dragon', 'peaks'],
  ghosts: ['spooky', 'carriage', 'mansion'],
  unicorns: ['sky', 'carriage', 'rainbow'],
  timetravelers: ['time', 'saucer', 'clocktower'],
  yetis: ['snow', 'carriage', 'igloo'],
}
// The ride (ride.js): seconds per part.
export const RIDE = { arrive: 3.2, board: 1.4, depart: 3.4, arriveWorld: 3.6, unboard: 1.4 }
// Family moments in each world (moments.js): first time per family pays `moment` coins.
export const MOMENTS = [
  { id: 'dinner', icon: '🍽️', label: 'Family dinner' },
  { id: 'story', icon: '📖', label: 'Bedtime story' },
  { id: 'photo', icon: '📸', label: 'Family photo' },
]

// --- Step 7: the Sunday-best makeover (home/makeover.js, outfit.js) + Ms. Hattie's Manners Test -------
// Mirrors in the dorm's Makeover Corner (south wall, between the two end beds).
export const MAKEOVER = { mirrors: [-17, -15, -13].map((x) => ({ x, z: 19.3 })), stand: 3.2 }
// Wardrobe: five slots, one item each. price 0 = everyone has it; anything else is bought once with
// coins (never premium currency). Item ids are single characters so a whole outfit fits the presence
// `hat` field as "o-" + one char per slot (outfit.js encode / decode).
export const WARDROBE = {
  hat: [
    { id: '0', name: 'None', icon: '🚫', price: 0 },
    { id: 'b', name: 'Big Bow', icon: '🎀', price: 0 },
    { id: 'f', name: 'Flower Crown', icon: '🌸', price: 0 },
    { id: 'p', name: 'Party Hat', icon: '🥳', price: 60 },
    { id: 'r', name: 'Beret', icon: '🎨', price: 80 },
    { id: 't', name: 'Top Hat', icon: '🎩', price: 120 },
    { id: 'c', name: 'Cowboy Hat', icon: '🤠', price: 140 },
    { id: 'e', name: 'Bunny Ears', icon: '🐰', price: 160 },
    { id: 'i', name: 'Tiara', icon: '👑', price: 240 },
    { id: 'k', name: 'Royal Crown', icon: '👑', price: 400 },
  ],
  neck: [
    { id: '0', name: 'None', icon: '🚫', price: 0 },
    { id: 'b', name: 'Bow Tie', icon: '🎀', price: 0 },
    { id: 'p', name: 'Pearls', icon: '📿', price: 90 },
    { id: 's', name: 'Cosy Scarf', icon: '🧣', price: 70 },
    { id: 'm', name: 'Gold Medal', icon: '🏅', price: 200 },
  ],
  eyes: [
    { id: '0', name: 'None', icon: '🚫', price: 0 },
    { id: 'r', name: 'Round Glasses', icon: '👓', price: 0 },
    { id: 's', name: 'Star Shades', icon: '⭐', price: 110 },
    { id: 'h', name: 'Heart Shades', icon: '💖', price: 110 },
    { id: 'm', name: 'Monocle', icon: '🧐', price: 150 },
  ],
  back: [
    { id: '0', name: 'None', icon: '🚫', price: 0 },
    { id: 'c', name: 'Hero Cape', icon: '🦸', price: 0 },
    { id: 'b', name: 'Butterfly Wings', icon: '🦋', price: 180 },
    { id: 'a', name: 'Angel Wings', icon: '👼', price: 260 },
    { id: 'd', name: 'Dragon Wings', icon: '🐉', price: 320 },
  ],
  aura: [
    { id: '0', name: 'None', icon: '🚫', price: 0 },
    { id: 'g', name: 'Gold Sparkle', icon: '✨', price: 0, colors: ['#ffe066', '#fff6c0'] },
    { id: 'h', name: 'Hearts', icon: '💗', price: 120, colors: ['#ff5f8f', '#ff9ad0'] },
    { id: 'b', name: 'Bubbles', icon: '🫧', price: 120, colors: ['#bff4ff', '#7cf0ff'] },
    { id: 'r', name: 'Rainbow', icon: '🌈', price: 350, colors: ['#ff4f6d', '#ffd84a', '#7cff6b', '#4fd6ff', '#c77dff'] },
  ],
}
export const WARDROBE_SLOTS = [
  { id: 'hat', icon: '🎩', label: 'Hat' },
  { id: 'neck', icon: '🎀', label: 'Neck' },
  { id: 'eyes', icon: '👓', label: 'Eyes' },
  { id: 'back', icon: '🦋', label: 'Back' },
  { id: 'aura', icon: '✨', label: 'Sparkle' },
]
// One colour per outfit (bows, capes, scarves...): the palette under the item grid.
export const OUTFIT_COLORS = ['#ff5f8f', '#ff9a3a', '#ffd84a', '#5ccf4a', '#3aa0ff', '#a646ff', '#ffffff', '#2a2a33']

// Ms. Hattie's Manners Test (home/manners.js): her desk in the middle of the corridor.
export const MANNERS = {
  desk: { x: 0, z: -12.6 },
  stand: { x: 0, z: -9.4 },
  questions: 4,
  time: 9, // s per question
  // perfect (4/4) manners: rare+ families x this (server adoption.ts uses the same rule)
  perfectLuck: 1.3,
  grades: ['C', 'B', 'A', 'A+', 'A++'],
  pool: [
    { q: 'Someone gives you a present. You say...', a: ['Thank you so much!', 'Is that all?', 'I wanted a pony.'] },
    { q: 'You bump into someone in the hallway.', a: ['Oops, sorry! Are you OK?', 'Run away fast!', 'Blame the wall.'] },
    { q: 'Big Bertha hands you breakfast.', a: ['Thank you, Bertha!', 'More syrup. NOW.', 'Throw it at a friend.'] },
    { q: 'A new kid looks lonely at playtime.', a: ['Invite them to play!', 'Ignore them.', 'Hide in the ball pit.'] },
    { q: 'You want the last cookie.', a: ['May I please have it?', 'Grab it and run!', 'Lick all the cookies.'] },
    { q: 'Someone is talking. You...', a: ['Wait for my turn.', 'Talk louder!', 'Sing over them.'] },
    { q: 'You knock over a tower of blocks.', a: ['Help build it again.', 'Say it was a ghost.', 'Knock over another.'] },
    { q: 'At dinner, your mouth is full. You...', a: ['Chew, then talk.', 'Talk with food in it!', 'Spray crumbs to say hi.'] },
    { q: 'A grown-up holds the door for you.', a: ['Thank you!', 'Slam it on them.', 'Walk through backwards.'] },
    { q: 'You sneeze! What do you do?', a: ['Cover it with my elbow.', 'Sneeze on my friend.', 'Pretend it was a dragon.'] },
    { q: 'Your friend wins the game.', a: ['Well done, great game!', 'Flip the table!', 'Cry for an hour.'] },
    { q: 'You meet your new family. You say...', a: ['Nice to meet you!', 'Where is the snack bar?', 'Who are you people?'] },
    { q: 'Somebody drops their teddy.', a: ['Pick it up and give it back.', 'Keep it. Finders keepers!', 'Use it as a pillow.'] },
    { q: 'You did something wrong. You...', a: ["Say sorry and fix it.", 'Hide under the bed.', 'Blame Ms. Hattie.'] },
    { q: "It's time to tidy the playroom.", a: ['Help put toys away.', 'Make it messier!', 'Take a nap instead.'] },
    { q: 'Someone says "good morning".', a: ['Good morning to you too!', 'Grumble and go away.', 'Say "good night".'] },
  ],
}

// --- Step 8: the collection book + Album (home/book.js, photos.js) -------------------------------------
// Photos are small thumbnails kept on this device (IndexedDB); the newest `max` are kept, starred ones always.
export const PHOTOS = { w: 360, h: 270, max: 48 }
// Collection milestones: claim a coin chest when you've collected `at` of the 16 families (coins only).
export const MILESTONES = [
  { id: 'm4', at: 4, coins: 100, label: 'Family Friend' },
  { id: 'm8', at: 8, coins: 250, label: 'Family Fan' },
  { id: 'm12', at: 12, coins: 500, label: 'Family Hero' },
  { id: 'm16', at: 16, coins: 1000, label: 'Family Legend' },
  { id: 'sec', at: 'secret', coins: 300, label: 'Secret Seeker' },
]
// Album stickers: earned from what's in your save (book.js checks `test(data)`).
export const STICKERS = [
  { id: 'first', icon: '🏡', label: 'First Family', hint: 'Get adopted once' },
  { id: 'golden', icon: '🥞', label: 'Golden Pancake', hint: 'Find a golden pancake' },
  { id: 'golden5', icon: '🏆', label: 'Pancake Pro', hint: 'Find 5 golden pancakes' },
  { id: 'manners', icon: '🌟', label: 'Perfect Manners', hint: 'Get 4/4 in the Manners Test' },
  { id: 'moments', icon: '💖', label: 'Memory Maker', hint: 'Have all 3 moments with a family' },
  { id: 'worlds3', icon: '🚀', label: 'World Traveller', hint: 'Visit 3 family worlds' },
  { id: 'rare', icon: '💎', label: 'Rare Find', hint: 'Get adopted by an Epic or better family' },
  { id: 'secret', icon: '🤫', label: 'Secret Keeper', hint: 'Find a secret family' },
  { id: 'style', icon: '🎀', label: 'Fashionista', hint: 'Buy 5 wardrobe items' },
  { id: 'adopt10', icon: '🎉', label: 'Super Kid', hint: 'Get adopted 10 times' },
  { id: 'parent', icon: '👪', label: 'Parent of the Year', hint: 'Adopt another kid as a parent' },
]

// --- Step 9: secret hunts (home/clues.js) ----------------------------------------------------------------
// Each clue found during a round (before your name is called) makes its secret family CLUE_LUCK x as
// likely in that round's reveal (the server keeps the same rule, adoption.ts).
export const CLUE_LUCK = 60
export const CLUES = {
  lantern: { family: 'ghosts', icon: '👻', name: 'Ghost Lantern', at: { x: -28.6, z: -4.4 }, night: true, found: 'A ghostly lantern... something spooky is watching! 👻' },
  star: { family: 'unicorns', icon: '🌈', name: 'Rainbow Star', found: 'A RAINBOW STAR! Magic is in the air... 🦄' },
  key: { family: 'timetravelers', icon: '🔑', name: 'Golden Key', found: 'A golden key! Now... where is that old clock? ⏰' },
  clock: { family: 'timetravelers', icon: '⏰', name: 'Old Clock', at: { x: -29.1, z: -12.9 }, needs: 'key', found: 'The clock whirs... time itself is opening! ⏳' },
  freezer: { family: 'yetis', icon: '❄️', name: 'Snowflake', at: { x: 27.4, z: 18.7 }, chance: 0.34, found: 'A magic SNOWFLAKE from the freezer! Brrr! ❄️', miss: ['Just ice cream...', 'Frozen peas. Yuck!', 'Nothing but ice cubes.', 'A very cold sock?!'] },
}

// --- Step 10: Parent mode (home/parent.js) -----------------------------------------------------------------
// Once you have a family you can visit the Home as one of its grown-ups (bigger, wearing their look) and
// offer to adopt a real kid who is waiting in the playroom. They accept or decline; yes = they're called
// to the stage at once and the curtain reveals YOUR family. Coins only.
export const PARENT = {
  enter: { x: 34, z: -10, yaw: -Math.PI / 2 }, // just outside the front door, facing in
  scale: 1.18,
  near: 3.6, // m: how close to a kid to offer
  offerTime: 15, // s the kid has to answer (the server keeps offers 20 s)
  reward: 150, // coins when a kid you adopted is revealed
}
