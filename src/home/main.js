// GET ADOPTED! — entry point (index.html loads this).
// Boot: Bloxity SDK -> renderer -> Rapier -> lighting, particles, sky -> the Children's Home
// (building.js) -> staff + families (people.js), the other kids (remote.js), your body + avatar ->
// the round (stages.js: wake -> breakfast -> playroom -> stage -> family) -> loop tick(dt).
//
// Shared game feel lives here so every system can use it through `ctx`:
//   ctx.pose     - what the systems want your avatar to do this frame: body (a placed + tilted body:
//                  lying in bed, riding the slide), overlay + weight (arm / leg poses), squash (spring)
//   ctx.cam.shot - a directed camera for this frame (pos, look, fov, follow rate); when nobody asks
//                  for one the chase cam blends back in
//   ctx.shake, ctx.hitStop, ctx.fovPunch / fovKick - impact feel
//   ctx.earn     - coins that fly from the world into the HUD
import { ACESFilmicToneMapping, Clock, Group, PCFSoftShadowMap, PerspectiveCamera, Quaternion, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer } from 'three'
import { CAMERA, FAMILIES, graphicsPreset, HOME, PARENT, RENDER } from '../config.js'
import * as bloxity from '../bloxity.js'
import { install as installInput, onKey } from '../input.js'
import { installTouch } from '../touch.js'
import { createPlayerBody, interpolate as interpolatePlayer, player, resetPlayer } from '../player.js'
import { setCameraSensitivity, syncYawToPlayer, update as updateCamera } from '../camera.js'
import { onModeChanged, toggleMode } from '../modes.js'
import { bodyCount, initPhysics, stepPhysics } from '../physics.js'
import { createLighting } from '../lighting.js'
import { createSky } from '../world.js'
import { createPostFx } from '../postfx.js'
import { setNeonBloom } from '../propkit.js'
import { buildDefaultCharacter, loadBaseCharacter } from '../avatar/character.js'
import { applyProportions, attachEquippedAccessories, setGrownUp } from '../avatar/loader.js'
import { disposeAnimator, makeAnimator } from '../avatar/animator.js'
import { initAudio, setAdMute, setVolume, sfx } from '../audio.js'
import { createFx } from '../fx.js'
import { createCrowd } from '../crowd.js'
import { store } from '../store.js'
import { homeOnline, initNet, mySession, net, onHome, sendEmote, sendHome, sendPresence, setPresenceSource } from '../net.js'
import { createRemotePassengers } from '../remote.js'
import { createEmotePlayer } from '../emotes.js'
import { SIT as SIT_POSE, seatRender, updateSeating, seating, setSeatHip } from '../seating.js'
import { registerHomeSounds } from './sounds.js'
import { createMusic } from './music.js'
import { buildHome } from './building.js'
import { createPeople } from './people.js'
import { createHomeHud } from './hud.js'
import { createWake } from './wake.js'
import { createBreakfast } from './breakfast.js'
import { createPlayroom } from './playroom.js'
import { createReveal } from './reveal.js'
import { createStages } from './stages.js'
import { createRide } from './ride.js'
import { createWorldPlay } from './worldplay.js'
import { createMakeover } from './makeover.js'
import { createManners } from './manners.js'
import { createBook } from './book.js'
import { createClues } from './clues.js'
import { createParent } from './parent.js'
import { makeParts } from './people.js'
import { addPhoto } from './photos.js'
import { DEFAULT_OUTFIT, animateOutfit, auraColors, decodeOutfit, encodeOutfit, takeOff, wearOutfit } from './outfit.js'

let lighting = null
let renderer = null
let postfx = null
let fx = null

function applySetting(key, value) {
  if (key === 'camera_sensitivity') setCameraSensitivity(value)
  else if (key === 'master_volume') setVolume(value / 100)
  else if (key === 'fullscreen') bloxity.requestFullscreen(value)
  else if (key === 'graphics_quality' && renderer) {
    const next = graphicsPreset(value)
    renderer.shadowMap.enabled = next.shadows
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, next.dpr))
    lighting?.setShadows(next)
    postfx?.configure(next)
    setNeonBloom(next.bloom)
    fx?.setDensity(next.particles)
    postfx?.setSize(window.innerWidth, window.innerHeight)
  }
}
bloxity.onSetting(applySetting)
bloxity.init()

// --- Renderer ---------------------------------------------------------------------------------------
const preset = graphicsPreset(bloxity.settings.graphics_quality)
renderer = new WebGLRenderer({ antialias: preset.antialias, powerPreference: 'high-performance', preserveDrawingBuffer: false })
renderer.outputColorSpace = SRGBColorSpace
renderer.toneMapping = ACESFilmicToneMapping
renderer.toneMappingExposure = RENDER.exposure
renderer.shadowMap.enabled = preset.shadows
renderer.shadowMap.type = PCFSoftShadowMap
renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.dpr))
document.body.appendChild(renderer.domElement)
installInput(() => bloxity.showMenu(), renderer.domElement)

const scene = new Scene()
const camera = new PerspectiveCamera(CAMERA.fov, 1, CAMERA.near, CAMERA.far)
const chaseCam = new PerspectiveCamera(CAMERA.fov, 1, CAMERA.near, CAMERA.far)
let viewH = 800
postfx = createPostFx(renderer, scene, camera)
postfx.configure(preset)
function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight)
  postfx.setSize(window.innerWidth, window.innerHeight)
  for (const c of [camera, chaseCam]) {
    c.aspect = window.innerWidth / window.innerHeight
    c.updateProjectionMatrix()
  }
  viewH = renderer.getDrawingBufferSize(new Vector2()).y || window.innerHeight
}
window.addEventListener('resize', resize)
resize()
for (const key of Object.keys(bloxity.settings)) applySetting(key, bloxity.settings[key])

initAudio()
registerHomeSounds()
const music = createMusic()

// --- Physics + world ------------------------------------------------------------------------------------
bloxity.loadingStep('Starting physics')
await initPhysics()
lighting = createLighting(scene, renderer, preset)
fx = createFx(scene)
fx.setDensity(preset.particles)
createSky(scene)
bloxity.loadingStep("Building the Children's Home")
const home = buildHome(scene, { fx })
const crowd = createCrowd(scene, 48)
const remote = createRemotePassengers({ scene, crowd, me: () => ctx.zone })
createPlayerBody()
const hud = createHomeHud()
hud.setCamera(camera)

// --- Player avatar ------------------------------------------------------------------------------------------
const playerGroup = new Group()
playerGroup.rotation.order = 'YXZ'
scene.add(playerGroup)
let avatar = null
let animator = null
let generation = 0
let avatarReady = false
function setAvatar(next) {
  if (avatar) playerGroup.remove(avatar)
  disposeAnimator(animator)
  avatar = next
  playerGroup.add(avatar)
  avatar.rotation.set(0, 0, 0)
  avatar.position.y = 0
  animator = makeAnimator(avatar)
  worn = null // the old avatar took its outfit with it
  applyOutfit()
  measureHip()
}
// How high your hips are above your feet (for every seat, bed and ride): read off the rig's hip joint
// in the avatar's own space, so it is right for any Bloxity proportions, the kid look and a parent's size.
const hipTmp = new Vector3()
function measureHip() {
  const n = avatar?.nodes?.LegL1
  if (!n) return
  avatar.updateWorldMatrix(true, true)
  n.getWorldPosition(hipTmp)
  avatar.worldToLocal(hipTmp)
  setSeatHip(hipTmp.y * avatar.scale.y * parentScale)
}
// Head squash for this frame only (chewing cheeks). The head bone's own scale belongs to applyProportions
// (Bloxity proportions + the kid look), so we multiply on top of it and put it back next frame; if
// something else rescaled the bone meanwhile (a proportions change) that new scale becomes the base.
// Hats, hair and masks ride on the same bone, so any Bloxity look chews along.
const headBase = new Vector3()
const headWrote = new Vector3()
let headActive = false
function applyHeadSquash(h) {
  const n = avatar?.nodes?.Neck1
  if (!n) return
  if (headActive && n.scale.equals(headWrote)) n.scale.copy(headBase)
  headActive = false
  if (!h) return
  headBase.copy(n.scale)
  n.scale.set(headBase.x * h.x, headBase.y * h.y, headBase.z * h.z)
  headWrote.copy(n.scale)
  headActive = true
}

// --- Sunday-best outfit (outfit.js): worn on the avatar, saved, sent to the others ----------------------
let outfit = decodeOutfit(store.data.outfit) ?? { ...DEFAULT_OUTFIT }
let parentParts = null
let parentScale = 1
let worn = null
function applyOutfit() {
  if (!avatar) return
  takeOff(worn)
  // wear it on the plain bind pose, upright and unscaled (then the bones carry it)
  animator?.rig.resetToBindPose()
  avatar.rotation.set(0, 0, 0)
  avatar.position.y = 0
  const rot = playerGroup.rotation.clone()
  const sc = playerGroup.scale.clone()
  playerGroup.rotation.set(0, rot.y, 0)
  playerGroup.scale.set(1, 1, 1)
  worn = wearOutfit(avatar, playerGroup, outfit)
  playerGroup.rotation.copy(rot)
  playerGroup.scale.copy(sc)
}
setAvatar(buildDefaultCharacter())
async function loadAvatar() {
  const mine = ++generation
  try {
    const group = await loadBaseCharacter()
    if (mine !== generation) return
    const equipped = bloxity.authState.user ? bloxity.getEquippedAvatar() : null
    await attachEquippedAccessories(group, equipped, { skinTextureUrl: bloxity.getSkinTextureUrl() })
    if (mine !== generation) return
    applyProportions(group, bloxity.authState.user ? bloxity.getProportions() : null, parentScale !== 1)
    setAvatar(group)
  } finally {
    if (mine === generation) avatarReady = true
  }
}
let signedIn = null
bloxity.subscribeAuth((s) => {
  const now = !!s.user
  if (now !== signedIn) {
    signedIn = now
    loadAvatar()
  }
})
bloxity.onAvatarChanged(loadAvatar)
bloxity.onProportionsChanged(() => {
  applyProportions(avatar, bloxity.getProportions(), parentScale !== 1)
  measureHip()
})
const playerName = () => {
  const u = bloxity.authState.user
  return (u && (u.username || u.displayName || u.name)) || net.you?.username || 'Kiddo'
}

// --- Game feel: shared context -----------------------------------------------------------------------------------
const shot = { want: false, pos: new Vector3(), look: new Vector3(), fov: 55, rate: 3, active: false, cur: { pos: new Vector3(), look: new Vector3(), fov: 55 } }
let shakeAmp = 0
let shakeT = 0
let stopT = 0
const ctx = {
  scene,
  camera,
  crowd,
  fx,
  hud,
  home,
  music,
  lighting,
  store,
  net: { sendHome, onHome, online: homeOnline, mySession },
  // head: { x, y, z } multipliers on the head bone this frame (chewing cheeks), null = none
  pose: { body: null, overlay: null, weight: 0, squash: 1, head: null },
  // your mouth in world space: where bites fly to. A Bloxity head is a 1.6-unit block on the Neck1
  // bone (character faces +Z), so the mouth is low on its front face in that bone's space: it follows
  // every head size / proportion, the chewing nods and the cheek squash.
  mouth(out) {
    const n = avatar?.nodes?.Neck1
    if (!n) return out.set(owner.x, owner.y + 1.0, owner.z)
    n.updateWorldMatrix(true, false)
    return n.localToWorld(out.set(0, 0.4, 0.85))
  },
  zone: { zone: 'home', dest: 0 }, // where you are for the other kids (ride.js: a family world)
  world: null, // the family world you're in (ride.js)
  // this frame as a picture (the family photo)
  capture() {
    postfx.render()
    try {
      return renderer.domElement.toDataURL('image/jpeg', 0.85)
    } catch {
      return null
    }
  },
  onArrived: () => stages.onArrived(),
  onMakeoverDone: () => stages.onMakeoverDone(),
  stage: () => stages.stage,
  remoteKids: () => remote.actors([]),
  onParentEnter: () => stages.toParent(),
  onParentLeave: () => stages.newDay(),
  // parent mode: a grown-up's size + the family's look (people.js makeParts) on your avatar
  setParentLook(famId) {
    if (parentParts) {
      parentParts.removeFromParent()
      parentParts = null
    }
    parentScale = famId ? PARENT.scale : 1
    setGrownUp(avatar, !!famId) // parents have the adult shape, kids the kid look
    measureHip()
    if (!famId) return
    const fam = FAMILIES.find((f) => f.id === famId)
    parentParts = makeParts(fam)
    playerGroup.add(parentParts)
  },
  // A snapshot of this moment for the Album (photos.js keeps it on this device). `url` = an already
  // captured frame (the family photo), else this frame is captured a beat later (after the burst).
  snap(caption, fam = '', kind = 'photo', url = null) {
    const go = (u) => {
      if (!u) return
      addPhoto({ url: u, caption, fam, kind }).then(() => {
        book?.photoAdded()
        hud.toast('Saved to your Album!', '📸')
      })
    }
    if (url) return go(url)
    setTimeout(() => {
      sfx('ding', { pitch: 2.2, vol: 0.12 })
      go(ctx.capture())
    }, 280)
  },
  onMannersDone: (score) => stages.onMannersDone(score),
  outfit: {
    get: () => outfit,
    set(o) {
      outfit = { ...o }
      store.set('outfit', encodeOutfit(outfit))
      applyOutfit()
    },
  },
  fovPunch: 0,
  fovKick: 0,
  playerName,
  cam: {
    shot(pos, look, fov = 55, rate = 3) {
      shot.want = true
      shot.pos.copy(pos)
      shot.look.copy(look)
      shot.fov = fov
      shot.rate = rate
    },
    release() {},
  },
  shake(amp, dur = 0.3) {
    shakeAmp = Math.max(shakeAmp, amp)
    shakeT = Math.max(shakeT, dur)
  },
  hitStop(s) {
    stopT = Math.max(stopT, s)
  },
  earn(n, from) {
    store.addCoins(n, from)
    hud.coins(n, from)
  },
  announce(text) {
    hud.toast(text, '📣')
  },
  seatTaken(s) {
    for (const p of remote.actors([])) if (p.state?.anim === 'sit' && Math.hypot(p.x - s.x, p.z - s.z) < 0.45) return true
    return false
  },
  otherPositions: () => remote.actors([]),
  getPlayer: null,
  golden: () => breakfast.golden,
  fallbackFamily: () => stages.fallbackFamily(),
  onBreakfastDone: () => stages.onBreakfastDone(),
}
const owner = { x: 0, y: 0, z: 0, facing: 0, speed: 0, grounded: true }
ctx.getPlayer = () => owner
const people = createPeople({ scene, crowd, fx, getPlayer: () => owner })
ctx.people = people
const wake = createWake(ctx)
const breakfast = createBreakfast(ctx)
const playroom = createPlayroom(ctx)
const reveal = createReveal(ctx)
const ride = createRide(ctx)
const worldplay = createWorldPlay(ctx)
const makeover = createMakeover(ctx)
const manners = createManners(ctx)
const clues = createClues(ctx)
const parent = createParent(ctx)
const stages = createStages(ctx, { wake, breakfast, playroom, reveal, ride, worldplay, makeover, manners, clues, parent })
const book = createBook(ctx)
hud.onBook(() => book.toggle())
initNet()

// --- Multiplayer presence ---------------------------------------------------------------------------------------
setPresenceSource(() => ({
  pose: { x: owner.x, y: owner.y, z: owner.z, yaw: owner.facing, speed: owner.speed, grounded: owner.grounded, anim: seatedNow || ctx.pose.body ? 'sit' : '' },
  trip: { stage: stages.stage, parent: parent.family, zone: ctx.zone.zone, dest: ctx.zone.dest, hold: '', suitcase: 'purple', hat: encodeOutfit(outfit), vip: false, pack: false, bag: false, cls: -1, crew: false },
}))
const emote = createEmotePlayer()
bloxity.onEmote((id) => {
  if (id) emote.play(id)
  else emote.stop()
  sendEmote(id)
})
bloxity.onChat((m) => {
  if (m.mine) return crowd.say(owner, m.text, 4)
  const p = remote.find(m.userId, m.username)
  if (p) remote.say(p, m.text)
})
let adBreak = false
bloxity.onAdBreak((on) => {
  adBreak = on
  setAdMute(on)
  if (!on) clock.getDelta()
})
bloxity.onRespawnRequest(() => stages.bedRespawn())

// --- Keys + touch ----------------------------------------------------------------------------------------------
let firstPerson = false
onModeChanged((mode) => (firstPerson = mode === 'player'))
onKey('KeyV', toggleMode)
onKey('KeyN', () => lighting.toggleDayNight())
onKey('KeyR', () => stages.bedRespawn())
onKey('KeyC', () => book.toggle())
installTouch({ mode: toggleMode, day: () => lighting.toggleDayNight(), respawn: () => stages.bedRespawn() })

// --- Loop --------------------------------------------------------------------------------------------------------
const clock = new Clock()
const animIn = { grounded: true, speed: 0, verticalVelocity: 0, turn: 0, overlay: null, overlayWeight: 0 }
const focus = new Vector3()
const lastPos = new Vector3()
const blendFrom = { pos: new Vector3(), quat: new Quaternion(), fov: CAMERA.fov }
let blend = 1
let seatedNow = false
let stepDist = 0
let wasGrounded = true
let airPeak = 0
let simTime = 0
let shownLoading = true
let readySince = 0
let sq = 1
let sqV = 0
let punch = 0
let punchV = 0
const camFwd = new Vector3()

resetPlayer({ x: -15, y: 0.05, z: 2 }, 0)
syncYawToPlayer()
stages.start()

renderer.setAnimationLoop(() => {
  const real = Math.min(clock.getDelta(), 0.1)
  if (adBreak) return
  // hit-stop: the world nearly freezes for a beat on big moments
  stopT = Math.max(0, stopT - real)
  tick(stopT > 0 ? real * 0.06 : real, real)
})

function tick(dt, real = dt, draw = true) {
  simTime += dt
  const t = simTime

  updateSeating(dt)
  stepPhysics(dt)
  interpolatePlayer()
  seatedNow = !!seatRender()

  // systems ask for poses / camera shots fresh each frame
  ctx.pose.body = null
  ctx.pose.overlay = null
  ctx.pose.weight = 0
  ctx.pose.head = null
  ctx.fovKick = 0
  shot.want = false

  const p = player.renderPosition
  owner.x = p.x
  owner.y = p.y
  owner.z = p.z
  owner.facing = player.facing
  owner.speed = Math.hypot(player.velocity.x, player.velocity.z)
  owner.grounded = player.grounded

  wake.update(dt)
  breakfast.update(dt, t)
  playroom.update(dt, t, home.roomAt(p.x, p.z) === 'playroom')
  reveal.update(dt, t)
  ride.update(dt, t)
  worldplay.update(dt, t)
  makeover.update(dt, t)
  manners.update(dt)
  parent.update(dt, t)
  if (!ctx.world) clues.update(dt, t)
  stages.update(dt)
  people.update(dt, t)
  music.update(real)

  // --- Draw the avatar -----------------------------------------------------------------------------------
  const body = ctx.pose.body
  if (body) {
    playerGroup.position.set(body.x, body.y, body.z)
    playerGroup.rotation.set(body.rx ?? 0, body.yaw, 0)
    owner.x = body.x
    owner.y = body.y
    owner.z = body.z
  } else {
    playerGroup.position.set(p.x, p.y, p.z)
    playerGroup.rotation.set(0, player.facing, 0)
  }
  playerGroup.visible = !firstPerson || !!body
  animIn.grounded = body ? true : player.grounded
  animIn.speed = body || seatedNow ? 0 : owner.speed
  animIn.verticalVelocity = body ? 0 : player.velocity.y
  animIn.overlay = ctx.pose.overlay
  animIn.overlayWeight = ctx.pose.weight
  if (seatedNow && !ctx.pose.overlay) {
    animIn.overlay = SIT_POSE
    animIn.overlayWeight = 1
  } else if (seatedNow && ctx.pose.overlay) {
    // seated + an arm pose (eating): merge the arm on top of sitting
    animIn.overlay = { ...SIT_POSE, ...ctx.pose.overlay }
    animIn.overlayWeight = 1
  }
  animator?.update(dt, animIn)
  applyHeadSquash(ctx.pose.head)
  if (emote.apply(avatar, animator, dt, seatedNow || body ? 99 : owner.speed + (animIn.grounded ? 0 : 99))) sendEmote('')
  // the outfit moves with you (cape sways, wings flap), and your sparkle aura trails behind
  animateOutfit(worn, t, body ? 0 : owner.speed)
  const aura = auraColors(outfit)
  if (aura && playerGroup.visible && Math.random() < dt * (6 + owner.speed * 3)) {
    fx.trail(owner.x + (Math.random() - 0.5) * 0.7, owner.y + 0.3 + Math.random() * 1.6, owner.z + (Math.random() - 0.5) * 0.7, { glow: true, color: aura[Math.floor(Math.random() * aura.length)], size: 0.14, size1: 0.02, life: 0.9, vy: 0.4, alpha: 1, grav: 0 })
  }
  // squash & stretch (a spring): landings squash, fast rises stretch
  if (ctx.pose.squash !== 1) {
    sq = ctx.pose.squash
    ctx.pose.squash = 1
  }
  const stretch = !player.grounded && player.velocity.y > 6 && !body ? 1.08 : 1
  sqV += ((stretch - sq) * 220 - sqV * 14) * dt
  sq += sqV * dt
  const s = Math.max(0.6, Math.min(1.4, sq))
  playerGroup.scale.set(parentScale / Math.sqrt(s), parentScale * s, parentScale / Math.sqrt(s))

  // --- Footsteps, landings, bouncy beds ---------------------------------------------------------------------
  const moved = Math.hypot(owner.x - lastPos.x, owner.z - lastPos.z)
  lastPos.set(owner.x, owner.y, owner.z)
  if (!body && !seatedNow && animIn.grounded && moved < 2) {
    stepDist += moved
    const stride = 0.55 + owner.speed * 0.11
    if (stepDist > stride && owner.speed > 0.8) {
      stepDist = 0
      sfx('step', { vol: 0.28 * Math.min(1, owner.speed / 5 + 0.4) })
    }
  }
  if (!player.grounded) airPeak = Math.max(airPeak, player.position.y)
  if (player.grounded && !wasGrounded && !body) {
    const drop = airPeak - player.position.y
    if (drop > 0.4) {
      sfx('land', { vol: Math.min(0.6, 0.2 + drop * 0.12) })
      fx.puff(owner.x, owner.y + 0.05, owner.z, { count: 5 + Math.round(drop * 2), size: 0.3, alpha: 0.3, life: 0.6, color: '#f3e6d6' })
      ctx.pose.squash = Math.max(0.7, 1 - drop * 0.06)
      if (drop > 2.5) ctx.shake(0.05, 0.15)
      // a bouncy dorm bed
      const bed = home.beds.find((b) => Math.abs(player.position.y - b.top) < 0.2 && Math.hypot(player.position.x - b.x, player.position.z - b.z) < 1.3)
      if (bed && drop > 0.5) {
        player.velocity.y = 8.5 + Math.min(3, drop)
        sfx('bedBoing', { pitch: 0.9 + Math.random() * 0.3 })
        fx.puff(owner.x, owner.y + 0.1, owner.z, { count: 4, color: '#ffffff', size: 0.2, alpha: 0.5 })
      }
    }
    airPeak = player.position.y
  }
  if (player.grounded) airPeak = player.position.y
  wasGrounded = player.grounded

  // --- Others ---------------------------------------------------------------------------------------------
  remote.update(dt, camera)
  sendPresence(dt)

  // --- Camera: a directed shot, else the chase cam (blended back in after one) ---------------------------------
  if (shot.want) {
    if (!shot.active) {
      shot.active = true
      shot.cur.pos.copy(camera.position)
      camera.getWorldDirection(camFwd)
      shot.cur.look.copy(camera.position).addScaledVector(camFwd, 8)
      shot.cur.fov = camera.fov
    }
    const k = shot.rate <= 0 ? 1 : 1 - Math.exp(-shot.rate * real)
    shot.cur.pos.lerp(shot.pos, k)
    shot.cur.look.lerp(shot.look, k)
    shot.cur.fov += (shot.fov - shot.cur.fov) * k
    camera.position.copy(shot.cur.pos)
    camera.lookAt(shot.cur.look)
    camera.fov = shot.cur.fov
    updateCamera(chaseCam, dt)
  } else {
    if (shot.active) {
      shot.active = false
      blend = 0
      blendFrom.pos.copy(camera.position)
      blendFrom.quat.copy(camera.quaternion)
      blendFrom.fov = camera.fov
    }
    if (blend < 1) {
      updateCamera(chaseCam, dt)
      blend = Math.min(1, blend + real / 1.0)
      const e = blend * blend * (3 - 2 * blend)
      camera.position.lerpVectors(blendFrom.pos, chaseCam.position, e)
      camera.quaternion.slerpQuaternions(blendFrom.quat, chaseCam.quaternion, e)
      camera.fov = blendFrom.fov + (chaseCam.fov - blendFrom.fov) * e
    } else updateCamera(camera, dt)
  }
  // FOV punch (spring) + kick, then shake
  if (ctx.fovPunch) {
    punch = ctx.fovPunch
    ctx.fovPunch = 0
  }
  punchV += (-punch * 160 - punchV * 12) * real
  punch += punchV * real
  camera.fov += punch + ctx.fovKick
  camera.updateProjectionMatrix()
  if (shakeT > 0) {
    shakeT -= real
    const a = shakeAmp * Math.min(1, shakeT * 4)
    camera.position.x += (Math.random() - 0.5) * 2 * a
    camera.position.y += (Math.random() - 0.5) * 2 * a
    camera.position.z += (Math.random() - 0.5) * 2 * a
    if (shakeT <= 0) shakeAmp = 0
  }

  crowd.update(dt, camera)
  focus.copy(playerGroup.position)
  if (!ctx.world) {
    home.setNight(lighting.isNight())
    home.update(dt, t, focus)
  }
  fx.setViewport(viewH, camera)
  fx.update(dt)
  lighting.update(dt, focus)
  if (draw) postfx.render()

  if (shownLoading) {
    readySince += dt
    if (avatarReady || readySince > 5) {
      shownLoading = false
      bloxity.notifyFirstFrame()
    }
  }
}
window.addEventListener('beforeunload', bloxity.teardown)

if (import.meta.env.DEV) {
  const teleport = (x, y, z, facing = player.facing) => {
    resetPlayer({ x, y, z }, facing)
    syncYawToPlayer()
  }
  const advance = (seconds, step = 1 / 30) => {
    for (let k = 0; k < seconds / step - 1; k++) tick(step, step, false)
    tick(step, step, true)
  }
  // straight to the ride home with a family (testing step 6): __game.devWorld('aliens')
  const devWorld = (famId = 'aliens') => {
    const f = people.spawnFamily(famId, player.position.x - 2, player.position.z - 2, 0)
    for (const m of f.members) m.follow = true
    people.adoptFamily(f)
    stages.dev.toRide?.()
    ride.summon(famId)
  }
  window.__game = { advance, devWorld, ride, worldplay, makeover, manners, ctx, book, clues, lighting, parent, teleport, player, scene, renderer, camera, home, crowd, store, hud, stages, wake, breakfast, playroom, reveal, people, remote, net, seating, bodies: bodyCount, HOME }
}
