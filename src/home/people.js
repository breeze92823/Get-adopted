// Grown-ups (crowd.js NPCs): the staff who run the Home, and the families who adopt.
//
// Staff: Big Bertha behind the breakfast counter (flipping pancakes: steam, sizzle, a pancake that
// flips in the air), Miss Daisy who wakes the dorm and then strolls the corridor, Ms. Hattie on her
// rounds through the playroom and the stage hall. Each says a line now and then when you're near.
//
// Families (FAMILIES in config): two grown-ups per family, built from crowd NPCs in the family's
// colours plus `parts` (hats, antennae, capes, tails...) as one small baked mesh that rides on each
// NPC. After the reveal they follow you everywhere: walking when you walk, hopping when you jump,
// waving, sparkling in their colours and saying their line now and then.
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, Vector3 } from 'three'
import { FAMILIES, HOME, MANNERS, STAFF } from '../config.js'
import { sfx } from '../audio.js'

const HEAD_Y = 1.55 // crowd.js HEAD.y (unit scale)
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

// The accessory mesh for one family member (parts relative to the NPC's feet, unit scale).
export function makeParts(fam) {
  const g = new Group()
  for (const p of fam.parts ?? []) {
    let geo
    if (p.s === 'cyl') geo = new CylinderGeometry(p.r, p.r, p.h, 18, 1, !!p.open)
    else if (p.s === 'cone') geo = new ConeGeometry(p.r, p.h, 16)
    else if (p.s === 'sphere') geo = new SphereGeometry(p.r, 16, 12)
    else geo = new BoxGeometry(p.w, p.h, p.d)
    const mat = new MeshStandardMaterial({
      color: p.c,
      roughness: p.glass ? 0.1 : 0.55,
      metalness: p.glass ? 0.1 : 0,
      transparent: !!p.glass,
      opacity: p.glass ? 0.45 : 1,
      emissive: p.glow ? p.c : '#000000',
      emissiveIntensity: p.glow ? 1.2 : 0,
      depthWrite: !p.glass,
    })
    const m = new Mesh(geo, mat)
    m.castShadow = !p.glass
    m.position.set(p.x ?? 0, (p.at === 'head' ? HEAD_Y : 0) + (p.y ?? 0), p.z ?? 0)
    if (p.sy) m.scale.y = p.sy
    m.rotation.set(p.rx ?? p.tilt ?? 0, 0, p.rz ?? 0)
    g.add(m)
  }
  return g
}

export function createPeople({ scene, crowd, fx, getPlayer }) {
  // --- Staff --------------------------------------------------------------------------------------
  const staff = {}
  function addStaff(id, x, z, yaw, mode = 'idle') {
    const s = STAFF[id]
    const n = crowd.add({ x, y: 0, z, yaw, name: s.name, scale: s.scale, shirt: s.shirt, pants: s.pants, skin: s.skin, hair: s.hair, hat: s.hat, hatColor: s.hatColor, bag: false, pack: false, mode })
    n.data.lines = s.lines
    n.data.talkIn = 4 + Math.random() * 6
    staff[id] = n
    return n
  }
  const C = HOME.counter
  const bertha = addStaff('bertha', C.bertha.x, C.bertha.z, Math.PI, 'type')
  const daisy = addStaff('daisy', -15, 8, 0)
  const hattie = addStaff('hattie', 6, -12, Math.PI / 2)
  // An apron for Bertha (a pink box on her front) rides along like a family part.
  const apron = makeParts({ parts: [{ s: 'box', at: 'body', w: 0.6, h: 0.75, d: 0.04, y: 0.95, z: 0.17, c: '#ff8fb4' }] })
  scene.add(apron)

  // Walking routes (looped).
  const routes = {
    daisy: [[-15, 4], [-15, -10], [0, -10], [20, -10], [0, -10], [-15, -10], [-15, 4], [-8, 10], [-22, 10]],
    hattie: [[8, -12], [15, -18], [24, -22], [8, -26], [4, -20], [15, -10], [-15, -10], [-15, -20], [-22, -22], [-8, -22], [-15, -12]],
  }
  const walkers = { daisy: { i: 0, wait: 6 }, hattie: { i: 0, wait: 2 } }
  let flipIn = 3
  const flip = { mesh: null, t: -1 }
  {
    const m = new Mesh(new CylinderGeometry(0.24, 0.24, 0.06, 18), new MeshStandardMaterial({ color: '#e7a85a', roughness: 0.6 }))
    m.visible = false
    m.castShadow = true
    scene.add(m)
    flip.mesh = m
  }
  // Miss Daisy's morning wake-up call (stages.js asks for it).
  let daisyHold = 0

  // Ms. Hattie behind her desk for the Manners Test (manners.js)
  let hattieHold = false
  function walkStaff(id, n, dt) {
    const w = walkers[id]
    if (id === 'hattie' && hattieHold) {
      const tx = MANNERS.desk.x
      const tz = MANNERS.desk.z - 0.9
      if (Math.hypot(tx - n.x, tz - n.z) > 4) {
        fx.puff(n.x, 1, n.z, { count: 6, color: '#ffffff' })
        n.x = tx
        n.z = tz
        fx.sparkle(tx, 1.6, tz, { count: 10, color: '#c8b8ff' })
      }
      n.x += (tx - n.x) * Math.min(1, dt * 4)
      n.z += (tz - n.z) * Math.min(1, dt * 4)
      n.speed = 0
      n.yaw += wrap(0 - n.yaw) * Math.min(1, dt * 6)
      return
    }
    if (daisyHold > 0 && id === 'daisy') {
      n.speed = 0
      return
    }
    const route = routes[id]
    if (w.wait > 0) {
      w.wait -= dt
      n.speed = 0
      return
    }
    const [tx, tz] = route[w.i]
    const dx = tx - n.x
    const dz = tz - n.z
    const d = Math.hypot(dx, dz)
    if (d < 0.3) {
      w.i = (w.i + 1) % route.length
      w.wait = Math.random() < 0.4 ? 2 + Math.random() * 4 : 0
      n.speed = 0
      return
    }
    const sp = 1.6
    n.x += (dx / d) * sp * dt
    n.z += (dz / d) * sp * dt
    n.speed = sp
    n.yaw += wrap(Math.atan2(dx, dz) - n.yaw) * Math.min(1, dt * 6)
  }

  function chatter(n, dt, p) {
    n.data.talkIn -= dt
    if (n.data.talkIn > 0) return
    n.data.talkIn = 7 + Math.random() * 9
    if (Math.hypot(n.x - p.x, n.z - p.z) < 14) crowd.say(n, n.data.lines[Math.floor(Math.random() * n.data.lines.length)], 3.2)
  }

  // --- Families ----------------------------------------------------------------------------------
  // members: [{ npc, parts, fam, off: [side, back], hug }]
  let family = null
  const shows = [] // other kids' families on stage (seen from the audience): same shape, no following

  function spawnFamily(famId, x, z, yaw) {
    const fam = FAMILIES.find((f) => f.id === famId) ?? FAMILIES[0]
    const members = []
    const offs = [[-0.9, 0], [0.9, 0]]
    for (let i = 0; i < 2; i++) {
      const [sx] = offs[i]
      const c = Math.cos(yaw)
      const s = Math.sin(yaw)
      const npc = crowd.add({ x: x + sx * c, y: 0, z: z - sx * s, yaw, name: `${fam.name.replace(/^The /, '')} ${i ? 'Papa' : 'Mama'}`, scale: i ? 1.24 : 1.16, shirt: fam.shirt, pants: fam.pants, skin: fam.skin, hair: fam.hair, bag: false, pack: false, face: i ? 0 : 1 })
      const parts = makeParts(fam)
      scene.add(parts)
      members.push({ npc, parts, fam, off: offs[i], follow: false })
    }
    return { fam, members, sparkleIn: 0, lineIn: 6, waveT: 0 }
  }
  function despawn(f) {
    if (!f) return
    for (const m of f.members) {
      crowd.remove(m.npc)
      m.parts.removeFromParent()
      m.parts.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose()
          o.material.dispose()
        }
      })
    }
  }
  function placeParts(m) {
    const n = m.npc
    m.parts.position.set(n.x, n.y + (n.scare > 0 ? Math.abs(Math.sin((1.4 - n.scare) * 7)) * 0.35 * Math.min(1, n.scare * 2) : 0), n.z)
    m.parts.rotation.set(0, n.yaw, 0)
    m.parts.scale.setScalar(n.k)
  }

  const tmp = new Vector3()
  function followUpdate(f, dt, p) {
    const c = Math.cos(p.facing)
    const s = Math.sin(p.facing)
    f.lineIn -= dt
    f.sparkleIn -= dt
    let near = 0
    f.members.forEach((m, i) => {
      const n = m.npc
      if (!m.follow) return
      // a spot behind you, one either side
      // diagonally behind you, one each side, so the chase cam looks between them
      const side = m.off[0] * 1.6
      const back = -1.0 - i * 0.3
      const tx = p.x + side * c + back * s
      const tz = p.z - side * s + back * c
      const dx = tx - n.x
      const dz = tz - n.z
      const d = Math.hypot(dx, dz)
      const toYou = Math.atan2(p.x - n.x, p.z - n.z)
      if (d > 18) {
        // left far behind (a teleport, the slide): catch up at once with a poof
        fx.puff(n.x, n.y + 1, n.z, { count: 8, color: m.fam.fx[0] })
        n.x = tx
        n.z = tz
        fx.sparkle(n.x, n.y + 1.2, n.z, { count: 10, color: m.fam.fx[0] })
      } else if (d > 0.35) {
        const sp = d > 6 ? 9 : Math.min(p.speed + 3, Math.max(2, d * 2.4))
        n.x += (dx / d) * sp * dt
        n.z += (dz / d) * sp * dt
        n.speed = sp
        n.yaw += wrap(Math.atan2(dx, dz) - n.yaw) * Math.min(1, dt * 8)
        n.mode = 'idle'
      } else {
        n.speed = 0
        n.yaw += wrap(toYou - n.yaw) * Math.min(1, dt * 4)
        near++
      }
      // follow you up and down (stage steps, beds)
      n.y += (Math.max(0, p.y) - n.y) * Math.min(1, dt * 6)
      if (!p.grounded && n.scare <= 0 && Math.random() < dt * 2) n.scare = 1.4 // they hop with you
      placeParts(m)
    })
    // their colours sparkle round them now and then
    if (f.sparkleIn <= 0) {
      f.sparkleIn = 0.35
      const m = f.members[Math.floor(Math.random() * f.members.length)]
      const col = m.fam.fx[Math.floor(Math.random() * m.fam.fx.length)]
      fx.trail(m.npc.x + (Math.random() - 0.5), m.npc.y + 0.6 + Math.random() * 1.6, m.npc.z + (Math.random() - 0.5), { glow: true, color: col, size: 0.14, size1: 0.02, life: 1.2, alpha: 0.9, vy: 0.5, drag: 1, grav: 0 })
    }
    if (f.lineIn <= 0 && near) {
      f.lineIn = 14 + Math.random() * 10
      const m = f.members[Math.floor(Math.random() * f.members.length)]
      crowd.say(m.npc, Math.random() < 0.5 ? m.fam.line : pickFamilyChat(m.fam), 3.5)
      sfx('voice', { kind: m.fam.voice, vol: 0.25 })
      m.npc.mode = 'wave'
      setTimeout(() => (m.npc.mode = 'idle'), 1500)
    }
    void tmp
  }

  function pickFamilyChat(fam) {
    const lines = ['We love you!', 'Want a snack, sweetie?', `Can't wait to show you ${fam.world}!`, `The ${fam.ride} is ready when you are!`, 'Look at our kid go!', 'High five!']
    return lines[Math.floor(Math.random() * lines.length)]
  }

  return {
    staff,
    bertha,
    // stages.js: Daisy stands by the beds for the morning call
    daisyWake(bed, at) {
      daisyHold = 9
      daisy.x = at.x
      daisy.z = at.z
      daisy.yaw = Math.atan2(bed.x - daisy.x, bed.z - daisy.z)
      daisy.speed = 0
      walkers.daisy.i = 0
    },
    hattieDesk(on) {
      hattieHold = on
    },
    say(n, text, d = 3) {
      crowd.say(n, text, d)
    },
    // Family members, standing (the reveal) or following you.
    spawnFamily(famId, x, z, yaw) {
      return spawnFamily(famId, x, z, yaw)
    },
    adoptFamily(f) {
      despawn(family)
      family = f
    },
    get family() {
      return family
    },
    // Another kid's reveal seen from the audience.
    show(f, seconds = 14) {
      shows.push({ f, t: seconds })
    },
    dismissFamily() {
      if (!family) return
      for (const m of family.members) {
        fx.sparkle(m.npc.x, m.npc.y + 1.2, m.npc.z, { count: 20, color: m.fam.fx[0] })
        fx.puff(m.npc.x, m.npc.y + 0.6, m.npc.z, { count: 10, color: '#ffffff' })
      }
      despawn(family)
      family = null
    },
    despawn,
    placeParts,
    update(dt, t) {
      const p = getPlayer()
      // Bertha: the griddle (flip a pancake every few seconds), chatter
      flipIn -= dt
      if (flipIn <= 0) {
        flipIn = 3 + Math.random() * 3
        flip.t = 0
        flip.mesh.visible = true
        sfx('flip', { vol: Math.max(0, 0.4 - Math.hypot(p.x - C.bertha.x, p.z - C.bertha.z) * 0.02) })
      }
      if (flip.t >= 0) {
        flip.t += dt
        const k = Math.min(1, flip.t / 0.7)
        flip.mesh.position.set(C.bertha.x + 0.2, 1.05 + Math.sin(k * Math.PI) * 1.1, C.bertha.z + 0.55)
        flip.mesh.rotation.x = k * Math.PI * 2
        if (k >= 1) {
          flip.t = -1
          flip.mesh.visible = false
          fx.puff(C.bertha.x + 0.2, 1.1, C.bertha.z + 0.55, { count: 5, color: '#ffffff', size: 0.25, alpha: 0.35, up: 1 })
        }
      }
      if (Math.random() < dt * 2) fx.puff(C.bertha.x + (Math.random() - 0.5) * 4, 1.05, 19.4, { count: 1, color: '#ffffff', size: 0.25, alpha: 0.25, up: 1.2, life: 1.6 })
      apron.position.set(bertha.x, bertha.y, bertha.z)
      apron.rotation.y = bertha.yaw
      apron.scale.setScalar(bertha.k)
      daisyHold = Math.max(0, daisyHold - dt)
      walkStaff('daisy', daisy, dt)
      walkStaff('hattie', hattie, dt)
      for (const n of [bertha, daisy, hattieHold ? null : hattie]) if (n) chatter(n, dt, p)
      if (family) followUpdate(family, dt, p)
      for (let i = shows.length - 1; i >= 0; i--) {
        const s = shows[i]
        s.t -= dt
        for (const m of s.f.members) placeParts(m)
        if (s.t <= 0) {
          for (const m of s.f.members) fx.sparkle(m.npc.x, m.npc.y + 1.2, m.npc.z, { count: 12, color: m.fam.fx[0] })
          despawn(s.f)
          shows.splice(i, 1)
        }
      }
      void t
    },
  }
}
