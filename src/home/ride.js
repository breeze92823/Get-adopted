// The ride home (step 6). After the reveal your family's vehicle swoops down onto the front lawn
// (HOME.pad). Walk up to it: RIDE HOME.
//   board   - you and your grown-ups hop into the seats (pop, pop, pop)
//   depart  - engines / wings / beams power up (the rocket counts down 3-2-1), shake, exhaust + sparkle
//             trail, it lifts off and soars away while the camera watches from the lawn
//   swap    - a white-out; the Home is left behind and the family's world is built (worlds.js), with
//             its sky, gravity and music theme
//   arrive  - it comes down out of the sky onto the world's landing pad: touchdown thump, dust ring,
//             fanfare, confetti in the family's colours
//   unboard - everyone hops out; the family follows you again. First visit to a world pays coins.
// In the world the vehicle stays parked: the same button takes you back to the Children's Home (and
// back again). Your presence zone follows (the others in the same world see you).
import { Vector3 } from 'three'
import { sfx, setMusicLevel } from '../audio.js'
import { FAMILIES, HOME, RIDE, ROUND, TIME_OF_DAY } from '../config.js'
import { player, resetPlayer } from '../player.js'
import { syncYawToPlayer } from '../camera.js'
import { SIT, seatHip } from '../seating.js'
import { makeVehicle } from './vehicles.js'
import { buildWorld, skyFor, worldOf } from './worlds.js'

const ease = (t) => t * t * (3 - 2 * t)
const clamp01 = (t) => Math.max(0, Math.min(1, t))
const HOME_PAD = { x: HOME.pad.x, z: HOME.pad.z, yaw: Math.PI / 2 }

export function createRide(ctx) {
  const { scene, hud, fx, people, music, lighting } = ctx
  let vehicle = null
  let fam = null
  let where = 'home' // where the vehicle (and you, after a ride) are: home | world
  let parked = null // { x, z, yaw } in the world
  let current = null // the built family world
  let st = null // the running sequence
  let arriveIn = -1 // the summon swoop
  const tmp = new Vector3()
  const tmp2 = new Vector3()

  function place(x, y, z, yaw, tilt = 0) {
    vehicle.root.position.set(x, y, z)
    vehicle.root.rotation.set(tilt, yaw, 0, 'YXZ')
    vehicle.root.updateMatrixWorld(true)
  }
  function seatWorld(i, out) {
    const s = vehicle.seats[i]
    return vehicle.root.localToWorld(out.set(s.x, s.y, s.z))
  }
  function members() {
    return people.family?.members ?? []
  }

  // --- After the reveal: the vehicle comes for you --------------------------------------------------------
  function summon(famId) {
    dispose()
    fam = FAMILIES.find((f) => f.id === famId) ?? FAMILIES[0]
    const { vehicle: kind } = worldOf(fam.id)
    vehicle = makeVehicle(kind, fam)
    scene.add(vehicle.root)
    where = 'home'
    arriveIn = 0
    sfx('whoosh', { vol: 0.4, dur: 1.4 })
    hud.toast(`Your ${fam.ride} is landing on the front lawn!`, '🚀')
  }

  function dispose() {
    if (st) return
    vehicle?.dispose()
    vehicle = null
    if (current) {
      current.clear()
      current = null
    }
    ctx.world = null
    player.gravityK = 1
    lighting.setMoods(TIME_OF_DAY)
    music.setTheme('home')
    ctx.zone = { zone: 'home', dest: 0 }
    where = 'home'
    arriveIn = -1
  }

  function padHere() {
    return where === 'home' ? HOME_PAD : parked
  }

  // --- The ride ---------------------------------------------------------------------------------------
  function go() {
    if (st || !vehicle) return
    const to = where === 'home' ? 'world' : 'home'
    st = { to, phase: 'board', t: 0, cues: new Set(), from: { ...padHere() } }
    player.frozen = true
    player.auto = null
    for (const m of members()) m.follow = false
    hud.letterbox(true)
    hud.action(null)
    music.setMix('family', 0.6)
  }
  function once(id, fn) {
    if (!st.cues.has(id)) {
      st.cues.add(id)
      fn()
    }
  }

  function swap() {
    // white-out while the other place is built / cleared
    if (st.to === 'world') {
      current = buildWorld(scene, fam.id, { fx })
      ctx.world = current
      parked = { x: current.pad.x, z: current.pad.z, yaw: 0 }
      lighting.setMoods(skyFor(fam.id))
      player.gravityK = current.gravity
      music.setTheme(current.music)
      ctx.zone = { zone: 'world', dest: FAMILIES.findIndex((f) => f.id === fam.id) }
    } else {
      current?.clear()
      current = null
      ctx.world = null
      lighting.setMoods(TIME_OF_DAY)
      player.gravityK = 1
      music.setTheme('home')
      ctx.zone = { zone: 'home', dest: 0 }
    }
    where = st.to
  }

  function departPath(k, from, out) {
    // where the vehicle is k (0..1) into its departure from `from`
    const kind = vehicle.kind
    const fwd = { x: Math.sin(from.yaw), z: Math.cos(from.yaw) }
    let rise = 0
    let ahead = 0
    if (kind === 'rocket') {
      rise = Math.pow(k, 2.2) * 70
    } else if (kind === 'car' || kind === 'carriage') {
      ahead = Math.min(k, 0.4) * 30 + Math.max(0, k - 0.4) * 60
      rise = Math.pow(Math.max(0, k - 0.3) / 0.7, 1.8) * 40
    } else if (kind === 'saucer') {
      rise = k < 0.5 ? ease(k / 0.5) * 6 : 6 + Math.pow((k - 0.5) / 0.5, 2) * 70
      ahead = k > 0.5 ? Math.pow((k - 0.5) / 0.5, 2) * 40 : 0
    } else {
      ahead = Math.pow(k, 1.6) * 60
      rise = Math.pow(k, 1.5) * 40
    }
    out.set(from.x + fwd.x * ahead, rise, from.z + fwd.z * ahead)
    return out
  }

  function seatEveryone() {
    seatWorld(0, tmp)
    ctx.pose.body = { x: tmp.x, y: tmp.y + 0.08 - seatHip, z: tmp.z, yaw: vehicle.root.rotation.y, rx: 0 }
    ctx.pose.overlay = { ...SIT, ArmL1: { x: -2.6, z: 0.5 }, ArmR1: { x: -2.6, z: -0.5 } }
    ctx.pose.weight = 1
    player.renderPosition.x = tmp.x
    player.renderPosition.y = tmp.y
    player.renderPosition.z = tmp.z
    members().forEach((m, i) => {
      seatWorld(i + 1, tmp2)
      m.npc.x = tmp2.x
      m.npc.y = tmp2.y + 0.08 - 0.9 * m.npc.k
      m.npc.z = tmp2.z
      m.npc.yaw = vehicle.root.rotation.y
      m.npc.mode = 'sit'
      m.npc.speed = 0
      people.placeParts(m)
    })
  }

  function finish() {
    const to = st.to
    st = null
    hud.letterbox(false)
    player.frozen = false
    for (const m of members()) {
      m.follow = true
      m.npc.mode = 'idle'
    }
    setMusicLevel(1, 1)
    if (to === 'world') {
      const first = ctx.store.visitWorld(fam.id)
      hud.big(`WELCOME TO\n${fam.world.toUpperCase()}!`, 'gold', 2.4)
      sfx('fanfare', { tier: 2 })
      if (first) {
        ctx.snap(`Welcome to ${fam.world}! 🚀`, fam.id, 'arrive')
        ctx.earn(ROUND.coins.arrive, { x: player.position.x, y: 2, z: player.position.z })
        hud.toast('Find the family moments: dinner, a story and a photo!', '💖')
      }
      ctx.onArrived?.()
    } else {
      hud.big('BACK AT THE HOME! 🏠', 'pink', 1.6)
      sfx('jingle')
    }
  }

  function update(dt, t) {
    if (!vehicle) return
    // --- the summon swoop onto the lawn
    if (arriveIn >= 0) {
      arriveIn += dt
      const k = clamp01(arriveIn / RIDE.arrive)
      const e = 1 - Math.pow(1 - k, 3)
      const p = HOME_PAD
      place(p.x - Math.sin(p.yaw) * (1 - e) * 50, (1 - e) * 45 + Math.sin(k * Math.PI) * 2, p.z - Math.cos(p.yaw) * (1 - e) * 50, p.yaw, (1 - e) * 0.3)
      vehicle.update(dt, t, 1 - k * 0.7, 1 - k)
      if (Math.random() < dt * 20) fx.trail(vehicle.root.position.x, vehicle.root.position.y + 1, vehicle.root.position.z, { glow: true, color: fam.fx[Math.floor(Math.random() * fam.fx.length)], size: 0.4, size1: 0.05, life: 1, alpha: 1, grav: 0 })
      if (k >= 1) {
        arriveIn = -1
        sfx('land', { vol: 0.6 })
        sfx('confettiPop', { vol: 0.35 })
        fx.puff(p.x, 0.2, p.z, { count: 20, color: '#e8dcc8', size: 0.8, spread: 2.5, speed: 3, up: 0.6, alpha: 0.4 })
        fx.confetti(p.x, 3, p.z, 40)
        ctx.shake(0.06, 0.25)
      }
      return
    }
    if (!st) {
      const pad = padHere()
      if (pad) place(pad.x, Math.sin(t * 1.6) * (vehicle.kind === 'saucer' || vehicle.kind === 'dragon' ? 0.15 : 0.02), pad.z, pad.yaw)
      vehicle.update(dt, t, vehicle.kind === 'saucer' ? 0.2 : 0, 0)
      if (current) current.update(dt, t, player.renderPosition)
      return
    }

    // --- the sequence
    st.t += dt
    const T = st.t
    const from = st.from
    if (st.phase === 'board') {
      place(from.x, 0, from.z, from.yaw)
      vehicle.update(dt, t, 0.15, 0)
      // hop into the seats in an arc
      const k = clamp01(T / RIDE.board)
      seatWorld(0, tmp)
      const sx = player.position.x
      const sz = player.position.z
      const e = ease(k)
      ctx.pose.body = { x: sx + (tmp.x - sx) * e, y: (tmp.y + 0.08 - seatHip) * e + Math.sin(k * Math.PI) * 1.4, z: sz + (tmp.z - sz) * e, yaw: vehicle.root.rotation.y, rx: 0 }
      ctx.pose.overlay = SIT
      ctx.pose.weight = e
      members().forEach((m, i) => {
        const kk = clamp01((T - 0.2 * (i + 1)) / RIDE.board)
        seatWorld(i + 1, tmp2)
        const n = m.npc
        if (kk <= 0) return
        n.x += (tmp2.x - n.x) * Math.min(1, dt * 8 * kk + kk * kk)
        n.z += (tmp2.z - n.z) * Math.min(1, dt * 8 * kk + kk * kk)
        n.y = (tmp2.y + 0.08 - 0.9 * n.k) * kk + Math.sin(kk * Math.PI) * 1.2
        n.mode = kk > 0.8 ? 'sit' : 'idle'
        n.yaw = vehicle.root.rotation.y
        people.placeParts(m)
      })
      for (const [id, at] of [['p0', 0.3], ['p1', 0.55], ['p2', 0.8]]) if (T > at) once(id, () => sfx('uiPop', { pitch: 1 + st.cues.size * 0.15 }))
      tmp.set(from.x + Math.sin(from.yaw + 1.1) * 9, 4, from.z + Math.cos(from.yaw + 1.1) * 9)
      ctx.cam.shot(tmp, tmp2.set(from.x, 2, from.z), 55, 3)
      if (k >= 1) {
        st.phase = 'depart'
        st.t = 0
        if (vehicle.kind === 'rocket') hud.big('3', 'pink', 0.7)
      }
      return
    }
    if (st.phase === 'depart') {
      const k = clamp01(T / RIDE.depart)
      if (vehicle.kind === 'rocket') {
        if (T > 0.8) once('2', () => hud.big('2', 'pink', 0.7))
        if (T > 1.6) once('1', () => hud.big('1', 'pink', 0.7))
        if (T > 2.4) once('go', () => {
          hud.big('BLAST OFF! 🚀', 'gold', 1)
          sfx('bassDrop')
        })
      }
      const kk = vehicle.kind === 'rocket' ? clamp01((T - 2.4) / (RIDE.depart - 2.4)) : k
      departPath(kk, from, tmp)
      place(tmp.x, tmp.y, tmp.z, from.yaw, -Math.min(0.35, kk * 0.6) * (vehicle.kind === 'rocket' ? 0 : 1))
      const power = vehicle.kind === 'rocket' ? (T < 2.4 ? 0.3 + Math.random() * 0.2 : 1) : 0.4 + k * 0.6
      vehicle.update(dt, t, power, 1 + k * 3)
      seatEveryone()
      once('roar', () => {
        sfx('whoosh', { vol: 0.5, dur: RIDE.depart })
        sfx('rumble', { vol: 0.4 })
        sfx('cheer', { vol: 0.25 })
        sfx('voice', { kind: fam.voice, vol: 0.4 })
      })
      if (Math.random() < dt * 30 * power) {
        for (const ex of vehicle.exhaust) {
          vehicle.root.localToWorld(tmp2.set(ex.x, ex.y, ex.z))
          fx.puff(tmp2.x, tmp2.y, tmp2.z, { count: 2, color: vehicle.kind === 'rocket' ? '#ffffff' : '#f4ecff', size: 0.6, grow: 3, alpha: 0.5, up: -0.5, speed: 1, life: 1.4 })
          fx.sparkle(tmp2.x, tmp2.y, tmp2.z, { count: 2, color: fam.fx[Math.floor(Math.random() * fam.fx.length)], speed: 2, up: 0, grav: 2 })
        }
      }
      ctx.shake(0.03 + power * 0.05, 0.1)
      // the camera watches from the ground, then tilts up after it
      tmp2.set(from.x + Math.sin(from.yaw + 1.2) * 12, 2.5, from.z + Math.cos(from.yaw + 1.2) * 12)
      ctx.cam.shot(tmp2, vehicle.root.position, 58, 3)
      if (k > 0.82) once('white', () => hud.flash('#ffffff', 1.1, 1))
      if (k >= 1) {
        swap()
        st.phase = 'arrive'
        st.t = 0
        hud.flash('#ffffff', 0.9, 1)
      }
      return
    }
    const dest = padHere()
    if (st.phase === 'arrive') {
      const k = clamp01(T / RIDE.arriveWorld)
      const e = 1 - Math.pow(1 - k, 3)
      const back = { x: -Math.sin(dest.yaw), z: -Math.cos(dest.yaw) }
      const bounce = k > 0.85 ? Math.sin(((k - 0.85) / 0.15) * Math.PI) * 0.4 : 0
      place(dest.x + back.x * (1 - e) * 45, (1 - e) * 50 + bounce, dest.z + back.z * (1 - e) * 45, dest.yaw, (1 - e) * 0.3)
      vehicle.update(dt, t, 1 - k * 0.8, 1 - k)
      seatEveryone()
      if (Math.random() < dt * 25) fx.trail(vehicle.root.position.x, vehicle.root.position.y + 1, vehicle.root.position.z, { glow: true, color: fam.fx[Math.floor(Math.random() * fam.fx.length)], size: 0.4, size1: 0.05, life: 1.2, alpha: 1, grav: 0 })
      tmp.set(dest.x + Math.sin(dest.yaw + 0.9) * 16, 3.5, dest.z + Math.cos(dest.yaw + 0.9) * 16)
      ctx.cam.shot(tmp, vehicle.root.position, 55, T < 0.05 ? 0 : 3)
      if (k >= 1) {
        once('touch', () => {
          sfx('land', { vol: 0.7 })
          sfx('confettiPop', { vol: 0.4 })
          ctx.shake(0.1, 0.3)
          fx.puff(dest.x, 0.3, dest.z, { count: 24, color: '#e8dcc8', size: 0.9, spread: 3, speed: 4, up: 0.5, alpha: 0.4 })
          for (let i = 0; i < 3; i++) setTimeout(() => fx.confetti(dest.x, 4, dest.z, 40), i * 120)
        })
        st.phase = 'unboard'
        st.t = 0
      }
      return
    }
    if (st.phase === 'unboard') {
      const k = clamp01(T / RIDE.unboard)
      place(dest.x, 0, dest.z, dest.yaw)
      vehicle.update(dt, t, 0.1, 0)
      // hop out to the side
      const side = { x: Math.cos(dest.yaw), z: -Math.sin(dest.yaw) }
      seatWorld(0, tmp)
      const tx = dest.x + side.x * 4.5
      const tz = dest.z + side.z * 4.5
      const e = ease(k)
      ctx.pose.body = { x: tmp.x + (tx - tmp.x) * e, y: (tmp.y + 0.08 - seatHip) * (1 - e) + Math.sin(k * Math.PI) * 1.5, z: tmp.z + (tz - tmp.z) * e, yaw: dest.yaw, rx: 0 }
      ctx.pose.overlay = SIT
      ctx.pose.weight = 1 - e
      members().forEach((m, i) => {
        const n = m.npc
        seatWorld(i + 1, tmp2)
        const mx = tx + side.x * 0.2 + (i ? 1 : -1) * Math.sin(dest.yaw) * 1.6
        const mz = tz + side.z * 0.2 + (i ? 1 : -1) * Math.cos(dest.yaw) * 1.6
        const kk = clamp01((T - 0.15 * (i + 1)) / RIDE.unboard)
        n.x = tmp2.x + (mx - tmp2.x) * ease(kk)
        n.z = tmp2.z + (mz - tmp2.z) * ease(kk)
        n.y = (tmp2.y + 0.08 - 0.9 * n.k) * (1 - ease(kk)) + Math.sin(kk * Math.PI) * 1.2
        n.mode = kk < 0.3 ? 'sit' : 'idle'
        people.placeParts(m)
      })
      tmp.set(dest.x + side.x * 12 + Math.sin(dest.yaw) * 4, 3.5, dest.z + side.z * 12 + Math.cos(dest.yaw) * 4)
      ctx.cam.shot(tmp, tmp2.set(tx, 1.4, tz), 55, 3)
      if (k >= 1) {
        // facing the same way as the vehicle's tail -> nose... turned away, so the chase cam sits clear of it
        resetPlayer({ x: tx, y: 0.3, z: tz }, dest.yaw + Math.PI)
        syncYawToPlayer()
        fx.puff(tx, 0.1, tz, { count: 8, color: '#ffffff', size: 0.35, alpha: 0.4 })
        sfx('land', { vol: 0.4 })
        finish()
      }
    }
  }

  return {
    get active() {
      return !!st
    },
    get where() {
      return where
    },
    get world() {
      return current
    },
    get family() {
      return fam
    },
    summon,
    dispose,
    go,
    update,
    // the ride button, when you're next to the vehicle
    prompt() {
      if (!vehicle || st || arriveIn >= 0) return null
      const pad = padHere()
      const q = player.renderPosition
      if (Math.hypot(q.x - pad.x, q.z - pad.z) > 6.5) return null
      return where === 'home' ? { icon: '🚀', text: `Ride home in the ${fam.ride}!`, color: '#ff5f8f', pri: 8, onTap: go } : { icon: '🏠', text: 'Visit the Children’s Home', color: '#3aa0ff', pri: 3, onTap: go }
    },
    target() {
      if (!vehicle || st || arriveIn >= 0) return null
      const pad = padHere()
      return { x: pad.x, y: 0, z: pad.z }
    },
    // respawn / New Day: back home without the ride
    reset() {
      dispose()
    },
  }
}
