// Playing in your family's world (step 6), on top of worlds.js:
//   MOMENTS (MOMENTS in config) - the reason to come home:
//     🍽️ Family dinner  - you all sit round the table, a feast pops onto it (clink, steam), everyone
//                          eats (bites), chats, hearts float up
//     📖 Bedtime story   - you snuggle into the big bed (lying pose), a grown-up reads (page flips, a
//                          music-box lullaby), stars twinkle over the canopy, Zzz... "Sweet dreams!"
//     📸 Family photo    - stand under the arch, everyone poses, 3-2-1 SAY CHEESE!, flash + shutter,
//                          a polaroid of the real frame slides onto the screen
//     First time per family = coins (later visits a little). Saved (store.moments) for the Album (step 8).
//   BOUNCE pads (combo pitch-up like the trampolines, floaty in low gravity), TREASURES to collect,
//   PROPS to kick (each kind has its own thump).
import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { sfx } from '../audio.js'
import { MOMENTS, ROUND } from '../config.js'
import { player, resetPlayer } from '../player.js'
import { syncYawToPlayer } from '../camera.js'
import { SIT, seatHip } from '../seating.js'

const ease = (t) => t * t * (3 - 2 * t)
const clamp01 = (t) => Math.max(0, Math.min(1, t))
const EAT = { ...SIT, ArmR1: { x: -2.3, z: -0.3 }, ArmR2: { x: -1.4 } }
const CHEESE = { ArmL1: { x: -2.9, z: 0.5 }, ArmR1: { x: -2.9, z: -0.5 } }
const DUR = { dinner: 6.5, story: 7, photo: 5.2 }

export function createWorldPlay(ctx) {
  const { scene, hud, fx, people } = ctx
  let st = null // a running moment
  const tmp = new Vector3()
  const look = new Vector3()
  const bounce = { combo: 0, last: -9 }

  // the feast (built once, moved to the table)
  const feast = new Group()
  {
    const plate = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 })
    feast.add(new Mesh(new CylinderGeometry(0.55, 0.5, 0.05, 24), plate))
    const pie = new Mesh(new CylinderGeometry(0.42, 0.45, 0.22, 24), new MeshStandardMaterial({ color: '#e7a85a', roughness: 0.6 }))
    pie.position.y = 0.14
    feast.add(pie)
    const top = new Mesh(new TorusGeometry(0.36, 0.06, 6, 24).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: '#c8783a' }))
    top.position.y = 0.26
    feast.add(top)
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.5
      const p = new Mesh(new CylinderGeometry(0.25, 0.22, 0.03, 18), plate)
      p.position.set(Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05)
      feast.add(p)
      const cup = new Mesh(new CylinderGeometry(0.08, 0.07, 0.2, 12), new MeshStandardMaterial({ color: ['#ff9ab8', '#7fc8ff', '#ffd84a'][k], roughness: 0.3 }))
      cup.position.set(Math.cos(a + 0.4) * 1.0, 0.1, Math.sin(a + 0.4) * 1.0)
      feast.add(cup)
      const fruit = new Mesh(new SphereGeometry(0.09, 10, 8), new MeshStandardMaterial({ color: ['#ff3a3a', '#7cff6b', '#ffb02a'][k] }))
      fruit.position.set(Math.cos(a) * 1.05, 0.08, Math.sin(a) * 1.05)
      feast.add(fruit)
    }
    feast.traverse((o) => (o.castShadow = true))
    feast.visible = false
    scene.add(feast)
  }

  const members = () => people.family?.members ?? []

  function start(id) {
    const w = ctx.world
    if (!w || st) return
    st = { id, t: 0, cues: new Set(), w, from: { x: player.position.x, z: player.position.z } }
    player.frozen = true
    player.auto = null
    for (const m of members()) m.follow = false
    hud.letterbox(true)
    hud.action(null)
  }
  function once(id, at, fn) {
    if (st.t >= at && !st.cues.has(id)) {
      st.cues.add(id)
      fn()
    }
  }
  function end() {
    const { id, w } = st
    st = null
    player.frozen = false
    hud.letterbox(false)
    for (const m of members()) {
      m.follow = true
      m.npc.mode = 'idle'
    }
    feast.visible = false
    const first = ctx.store.addMoment(w.famId, id)
    const at = { x: player.position.x, y: 2.2, z: player.position.z }
    ctx.earn(first ? ROUND.coins.moment : ROUND.coins.momentRepeat, at)
    const done = MOMENTS.filter((m) => ctx.store.hasMoment(w.famId, m.id)).length
    hud.toast(first ? `Moment saved for your Album! (${done}/${MOMENTS.length})` : 'Another lovely moment!', '📖')
    if (first && done === MOMENTS.length) {
      setTimeout(() => {
        hud.big('ALL MOMENTS!\n💖 BEST FAMILY 💖', 'gold', 2.4)
        sfx('fanfare', { tier: 3 })
        fx.confetti(player.position.x, 3, player.position.z, 60)
      }, 900)
    }
  }

  // --- The three moments -------------------------------------------------------------------------------
  function dinner(dt) {
    const s = st.w.spots.dinner
    const T = st.t
    const seat = s.seats[0]
    ctx.pose.body = { x: seat.x, y: seat.y + 0.08 - seatHip, z: seat.z, yaw: seat.yaw, rx: 0 }
    const biting = T > 2.2 && T < 5.4 && Math.sin(T * 5) > 0.3
    ctx.pose.overlay = biting ? EAT : SIT
    ctx.pose.weight = 1
    members().forEach((m, i) => {
      const n = m.npc
      const sp = s.seats[i + 1]
      n.x += (sp.x - n.x) * Math.min(1, dt * 6)
      n.z += (sp.z - n.z) * Math.min(1, dt * 6)
      n.y = 0.55 + 0.08 - 0.9 * n.k
      n.yaw = sp.yaw
      n.mode = 'sit'
      n.speed = 0
      n.data.talk = T > 2 && T < 5.5 && i === Math.floor(T) % 2
      people.placeParts(m)
    })
    once('feast', 1.0, () => {
      feast.position.set(s.table.x, s.table.y, s.table.z)
      feast.visible = true
      feast.scale.setScalar(0.01)
      sfx('plateDown')
      sfx('sparkleUp')
      fx.sparkle(s.table.x, s.table.y + 0.5, s.table.z, { count: 30, color: '#ffe066', speed: 3, up: 3 })
    })
    if (feast.visible) feast.scale.setScalar(Math.min(1, feast.scale.x + dt * 4) * (T > 5.6 ? Math.max(0.01, 1 - (T - 5.6) * 2) : 1))
    if (feast.visible && Math.random() < dt * 4) fx.puff(s.table.x, s.table.y + 0.4, s.table.z, { count: 1, color: '#ffffff', size: 0.2, grow: 3, alpha: 0.25, up: 0.6, speed: 0.1, life: 1.4 })
    once('clink', 1.6, () => sfx('ding', { pitch: 1.5 }))
    for (const at of [2.4, 3.3, 4.2, 5.1]) once(`b${at}`, at, () => sfx('bite', { pitch: 0.9 + at * 0.05, vol: 0.35 }))
    once('chat', 2.6, () => {
      const m = members()[0]
      if (m) {
        people.say(m.npc, ['Pass the pie, please!', 'This is the BEST dinner!', `Welcome to ${m.fam.world}!`][Math.floor(Math.random() * 3)], 2.6)
        sfx('voice', { kind: m.fam.voice, vol: 0.3 })
      }
    })
    once('hearts', 4.6, () => {
      sfx('heart')
      for (let i = 0; i < 4; i++) setTimeout(() => fx.sparkle(s.table.x, s.table.y + 1.4, s.table.z, { count: 10, color: i % 2 ? '#ff5f8f' : '#ff9ad0', speed: 1.5, up: 2.4, grav: -0.5, size: 0.3, life: 1.6 }), i * 150)
    })
    const a = T * 0.25
    tmp.set(s.x + Math.cos(a) * 5.5, 3.2, s.z + Math.sin(a) * 5.5)
    look.set(s.x, 1.2, s.z)
    ctx.cam.shot(tmp, look, 52, T < 0.05 ? 0 : 2)
  }

  function story(dt) {
    const s = st.w.spots.story
    const T = st.t
    const b = s.bed
    // climb in, then lie back (rotated about the hips like waking up, in reverse)
    const k = ease(clamp01((T - 0.5) / 1.0))
    const theta = -(Math.PI / 2) * k
    const hipY = b.top + 0.17 - (1 - k) * 0.09
    ctx.pose.body = { x: b.x, y: hipY - seatHip * Math.cos(theta), z: b.z - seatHip * Math.sin(theta) - 0.2, yaw: 0, rx: theta }
    ctx.pose.overlay = SIT
    ctx.pose.weight = 1 - k
    members().forEach((m, i) => {
      const n = m.npc
      const tx = b.x + (i ? 2.4 : -2.4)
      const tz = b.z + 0.3
      n.x += (tx - n.x) * Math.min(1, dt * 5)
      n.z += (tz - n.z) * Math.min(1, dt * 5)
      n.y = 0
      n.speed = 0
      n.yaw = Math.atan2(b.x - n.x, b.z - n.z)
      n.mode = i === 0 && T > 1.5 && T < 5.5 ? 'hold' : 'idle'
      people.placeParts(m)
    })
    once('in', 0.4, () => sfx('blanket'))
    for (const at of [1.8, 3.0, 4.2]) once(`page${at}`, at, () => sfx('whoosh', { vol: 0.12, dur: 0.25 }))
    once('read', 1.6, () => {
      const m = members()[0]
      if (m) people.say(m.npc, 'Once upon a time, a kid found the perfect family...', 3.5)
    })
    once('lullaby', 2.2, () => {
      const notes = [1.0, 1.26, 1.5, 1.26, 1.0, 0.84, 1.0]
      notes.forEach((p, i) => setTimeout(() => sfx('ding', { pitch: p * 0.7, vol: 0.2 }), i * 380))
    })
    if (T > 2 && Math.random() < dt * 14) fx.trail(b.x + (Math.random() - 0.5) * 3, 3.3, b.z + (Math.random() - 0.5) * 3, { glow: true, color: Math.random() < 0.5 ? '#fff6c0' : '#c8b8ff', size: 0.16, size1: 0.02, life: 1.5, vy: -0.3, alpha: 1, grav: 0 })
    if (T > 4 && Math.random() < dt * 2) fx.trail(b.x, b.top + 0.8, b.z - 0.9, { color: '#ffffff', size: 0.25, size1: 0.5, life: 1.6, vy: 0.8, alpha: 0.6, grav: 0 })
    once('snore', 4.6, () => sfx('snore', { vol: 0.2 }))
    once('night', 5.6, () => {
      hud.big('SWEET DREAMS! 🌙', 'pink', 1.4)
      sfx('jingle')
    })
    tmp.set(b.x + 3.2, 4.2, b.z + 4.4)
    look.set(b.x, 1.2, b.z - 0.3)
    ctx.cam.shot(tmp, look, 50, T < 0.05 ? 0 : 2)
  }

  function photo(dt) {
    const s = st.w.spots.photo
    const T = st.t
    // you in the middle, them either side, all facing the camera (+z)
    ctx.pose.body = { x: s.x, y: 0.3, z: s.z, yaw: 0, rx: 0 }
    ctx.pose.overlay = T > 3.1 ? CHEESE : null
    ctx.pose.weight = 1
    members().forEach((m, i) => {
      const n = m.npc
      const tx = s.x + (i ? 1.4 : -1.4)
      const tz = s.z - 0.3
      n.x += (tx - n.x) * Math.min(1, dt * 6)
      n.z += (tz - n.z) * Math.min(1, dt * 6)
      n.y = 0.3
      n.speed = 0
      n.yaw = 0
      n.mode = T > 3.0 ? (i ? 'hold' : 'wave') : 'idle'
      people.placeParts(m)
    })
    once('3', 0.9, () => {
      hud.big('3', 'pink', 0.6)
      sfx('uiClick')
    })
    once('2', 1.6, () => {
      hud.big('2', 'pink', 0.6)
      sfx('uiClick')
    })
    once('1', 2.3, () => {
      hud.big('1', 'pink', 0.6)
      sfx('uiClick')
    })
    once('cheese', 3.0, () => {
      hud.big('SAY CHEESE! 😁', 'gold', 0.9)
      for (const m of members()) m.npc.scare = 1.4
    })
    once('snap', 3.35, () => {
      const url = ctx.capture?.()
      hud.flash('#ffffff', 0.6, 1)
      sfx('stamp', { vol: 0.25 })
      sfx('ding', { pitch: 2, vol: 0.25 })
      if (url) {
        hud.polaroid(url, `${st.w.fam.name} · ${st.w.fam.world}`)
        ctx.snap(`Family photo in ${st.w.fam.world} 📸`, st.w.famId, 'photo', url)
      }
    })
    tmp.set(s.cam.x, s.cam.y, s.cam.z)
    look.set(s.x, 1.5, s.z)
    ctx.cam.shot(tmp, look, 45, T < 0.05 ? 0 : 3)
  }

  // --- Prompts --------------------------------------------------------------------------------------
  function nearSpot() {
    const w = ctx.world
    if (!w) return null
    const q = player.renderPosition
    for (const m of MOMENTS) {
      const s = w.spots[m.id]
      const d = Math.hypot(q.x - s.x, q.z - s.z)
      if (d < (m.id === 'dinner' ? 3.6 : 3.4)) return m
    }
    return null
  }

  return {
    get active() {
      return !!st
    },
    prompt() {
      if (st || !ctx.world) return null
      const m = nearSpot()
      if (!m) return null
      const done = ctx.store.hasMoment(ctx.world.famId, m.id)
      return { icon: m.icon, text: `${m.label}${done ? '' : ' ✨'}`, color: '#ff5f8f', pri: 7, onTap: () => start(m.id) }
    },
    // the next moment you haven't had yet (guide arrow)
    target() {
      const w = ctx.world
      if (!w || st) return null
      for (const m of MOMENTS) if (!ctx.store.hasMoment(w.famId, m.id)) return { x: w.spots[m.id].x, y: 0, z: w.spots[m.id].z }
      return null
    },
    hint() {
      const w = ctx.world
      if (!w) return null
      const done = MOMENTS.filter((m) => ctx.store.hasMoment(w.famId, m.id)).length
      const tr = w.treasures.filter((t) => t.got).length
      return `💖 Moments ${done}/${MOMENTS.length} · ✨ Treasures ${tr}/${w.treasures.length}`
    },
    update(dt, t) {
      const w = ctx.world
      if (!w) {
        st = null
        return
      }
      if (st) {
        st.t += dt
        if (st.id === 'dinner') dinner(dt)
        else if (st.id === 'story') story(dt)
        else photo(dt)
        if (st.t >= DUR[st.id]) {
          // back on your feet next to the spot
          const s = w.spots[st.id]
          const away = st.id === 'story' ? { x: s.x - 3.2, z: s.z + 2.2 } : st.id === 'dinner' ? { x: s.x + 3.4, z: s.z + 1.2 } : { x: s.x, z: s.z + 3.5 }
          resetPlayer({ x: away.x, y: 0.3, z: away.z }, 0)
          syncYawToPlayer()
          end()
        }
        return
      }
      const q = player.position
      // bounce pads
      const g = Math.sqrt(player.gravityK || 1)
      for (const b of w.bounces) {
        const d = Math.hypot(q.x - b.x, q.z - b.z)
        if (player.grounded && d < 1.5 && q.y > b.top - 0.3 && q.y < b.top + 0.5 && player.velocity.y <= 0.5) {
          bounce.combo = t - bounce.last < 1.8 ? Math.min(6, bounce.combo + 1) : 1
          bounce.last = t
          player.velocity.y = 15 * g * (1 + (bounce.combo - 1) * 0.08)
          b.dipV = -3.5
          ctx.pose.squash = 0.7
          sfx('boing', { pitch: 0.85 + bounce.combo * 0.12 })
          fx.sparkle(q.x, b.top + 0.3, q.z, { count: 6 + bounce.combo * 3, color: w.fam.fx[bounce.combo % w.fam.fx.length], speed: 3, up: 3 })
          fx.puff(b.x, b.top, b.z, { count: 6, color: '#ffffff', size: 0.3, spread: 1, speed: 2, up: 0.2, alpha: 0.4, life: 0.5 })
          if (bounce.combo >= 3) hud.big(`BOING x${bounce.combo}!`, bounce.combo >= 5 ? 'gold' : 'pink', 0.8)
        }
        b.dipV += (-b.dip * 120 - b.dipV * 9) * dt
        b.dip += b.dipV * dt
        b.mesh.scale.set(1 - b.dip * 0.15, 1 + b.dip * 0.4, 1 - b.dip * 0.15)
      }
      // treasures
      for (const tr of w.treasures) {
        if (tr.got) continue
        if (Math.hypot(q.x - tr.x, q.z - tr.z) < 1.4 && q.y < 3) {
          tr.got = true
          tr.m.visible = false
          sfx('sparkleUp')
          sfx('cashDing', { vol: 0.25 })
          fx.sparkle(tr.x, 1.4, tr.z, { count: 30, color: w.fam.fx[0], speed: 4, up: 4 })
          ctx.earn(ROUND.coins.treasure, { x: tr.x, y: 1.6, z: tr.z })
          const n = w.treasures.filter((x) => x.got).length
          hud.big(n === w.treasures.length ? 'ALL TREASURES! ✨' : `TREASURE ${n}/${w.treasures.length}`, n === w.treasures.length ? 'gold' : 'pink', 1)
        }
      }
      // props: each kind thumps its own way
      for (const p of w.props) {
        const v = p.body.linvel()
        const sp = Math.hypot(v.x, v.y, v.z)
        p.cool -= dt
        if (p.prevV - sp > 2.5 && p.cool <= 0) {
          p.cool = 0.25
          const s = { hay: 'blanket', barrel: 'thud', rock: 'blockClack', egg: 'squeak', pumpkin: 'bite', ball: 'ballPop' }[p.kind]
          sfx(s, { vol: 0.3, pitch: 0.7 })
          fx.puff(p.mesh.position.x, p.mesh.position.y - 0.4, p.mesh.position.z, { count: 3, color: '#ffffff', size: 0.25, alpha: 0.3 })
        }
        p.prevV = sp
      }
    },
  }
}
