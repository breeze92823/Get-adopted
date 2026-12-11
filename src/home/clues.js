// Secret hunts (step 9): clues hidden round the Home. Each one found during a round (before your name
// is called) makes its secret family CLUE_LUCK x as likely in that round's reveal; the server keeps the
// same rule (`clue` { id }). The secret families' Collection cards hint at where to look.
//   👻 GHOST LANTERN - the dorm's far corner, only there in the dark (N / ☀ for night): a cold blue glow,
//                      a ghostly "oooo" when you get near, PICK UP = wisps swirl round you
//   🌈 RAINBOW STAR  - buried somewhere new in the ball pit each round; wade over it to dig it up
//   🔑 GOLDEN KEY    - glinting under one of the dining tables (a different one each round)...
//   ⏰ OLD CLOCK     - ...that winds the grandfather clock at the end of the hallway: chimes, the hands
//                      race round, a time portal swirls open
//   ❄️ FREEZER       - Big Bertha's freezer: PEEK IN, a puff of frost; sometimes a magic snowflake
//                      floats out (CLUES.freezer.chance), else ice cream / peas / a sock
// A found clue shows as a badge by the tracker for the rest of the round.
import { AdditiveBlending, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, SphereGeometry, TorusGeometry } from 'three'
import { sfx } from '../audio.js'
import { CLUES, FAMILIES, HOME } from '../config.js'
import { player } from '../player.js'
import { rbox } from '../detail.js'
import { solidBox } from '../propkit.js'

const P = HOME.pit
const std = (c, e) => new MeshStandardMaterial({ color: c, roughness: 0.5, ...e })
const glowMat = (c, o = 0.35) => new MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: AdditiveBlending, depthWrite: false })
function put(parent, geo, mat, x, y, z) {
  const m = new Mesh(geo, mat)
  m.position.set(x, y, z)
  m.castShadow = true
  parent.add(m)
  return m
}

export function createClues(ctx) {
  const { scene, hud, fx, people, lighting, net } = ctx
  const found = new Set() // this round
  let freezerTried = false

  // --- 👻 the lantern ---------------------------------------------------------------------------------
  const lantern = new Group()
  {
    const L = CLUES.lantern.at
    lantern.position.set(L.x, 0, L.z)
    put(lantern, new CylinderGeometry(0.18, 0.22, 0.08, 12), std('#3a3a44', { metalness: 0.6 }), 0, 0.04, 0)
    put(lantern, new CylinderGeometry(0.16, 0.16, 0.42, 12), new MeshStandardMaterial({ color: '#bfefff', emissive: '#7cd8ff', emissiveIntensity: 2.4, transparent: true, opacity: 0.85 }), 0, 0.3, 0)
    put(lantern, new TorusGeometry(0.12, 0.025, 6, 14), std('#3a3a44', { metalness: 0.6 }), 0, 0.62, 0)
    const halo = put(lantern, new SphereGeometry(0.9, 16, 12), glowMat('#7cd8ff', 0.18), 0, 0.35, 0)
    halo.castShadow = false
    lantern.userData.halo = halo
    lantern.visible = false
    scene.add(lantern)
  }
  // --- 🌈 the star ----------------------------------------------------------------------------------
  const star = new Mesh(new OctahedronGeometry(0.35), new MeshStandardMaterial({ color: '#ffffff', emissive: '#ff9ad8', emissiveIntensity: 1.5, roughness: 0.2 }))
  star.add(new Mesh(new SphereGeometry(0.7, 12, 8), glowMat('#ffd84a', 0.25)))
  scene.add(star)
  const starAt = { x: 0, z: 0 }
  // --- 🔑 the key -----------------------------------------------------------------------------------
  const key = new Group()
  {
    const gold = std('#ffcf3a', { metalness: 0.8, roughness: 0.2, emissive: '#ffae00', emissiveIntensity: 0.5 })
    put(key, new TorusGeometry(0.09, 0.025, 8, 16), gold, 0, 0, 0)
    put(key, rbox(0.24, 0.04, 0.04, 0.01), gold, 0.18, 0, 0)
    put(key, rbox(0.04, 0.08, 0.04, 0.01), gold, 0.26, -0.05, 0)
    key.rotation.x = -Math.PI / 2
    scene.add(key)
  }
  const keyAt = { x: 0, z: 0 }
  // --- ⏰ the grandfather clock ----------------------------------------------------------------------
  const clock = new Group()
  const hands = []
  const portal = new Mesh(new TorusGeometry(1.1, 0.12, 10, 40), glowMat('#7cf0ff', 0))
  {
    const C = CLUES.clock.at
    clock.position.set(C.x, 0, C.z)
    clock.rotation.y = Math.PI / 2 // facing +x, into the hallway
    const wood = std('#7a4a24', { roughness: 0.6 })
    put(clock, rbox(0.9, 2.6, 0.55, 0.06), wood, 0, 1.3, 0)
    put(clock, rbox(1.05, 0.35, 0.65, 0.08), wood, 0, 2.75, 0)
    put(clock, new CylinderGeometry(0.36, 0.36, 0.04, 24).rotateX(Math.PI / 2), std('#fff8e8'), 0, 2.2, 0.29)
    put(clock, new TorusGeometry(0.37, 0.03, 6, 24), std('#ffcf3a', { metalness: 0.7 }), 0, 2.2, 0.3)
    for (const [l, w] of [[0.26, 0.03], [0.18, 0.045]]) {
      const h = new Group()
      h.position.set(0, 2.2, 0.32)
      put(h, rbox(w, l, 0.01, 0.005), std('#1a1a22'), 0, l / 2, 0)
      clock.add(h)
      hands.push(h)
    }
    const pend = new Group()
    pend.position.set(0, 1.75, 0.2)
    put(pend, new CylinderGeometry(0.01, 0.01, 0.8, 4), std('#ffcf3a', { metalness: 0.7 }), 0, -0.4, 0)
    put(pend, new CylinderGeometry(0.11, 0.11, 0.03, 16).rotateX(Math.PI / 2), std('#ffcf3a', { metalness: 0.7 }), 0, -0.82, 0)
    clock.add(pend)
    clock.userData.pend = pend
    portal.position.set(0.8, 1.6, 0)
    portal.rotation.y = 0
    clock.add(portal)
    scene.add(clock)
    solidBox(0.3, 1.4, 0.48, C.x, 1.4, C.z)
  }
  // --- ❄️ the freezer -------------------------------------------------------------------------------
  const freezer = new Group()
  const door = new Group()
  {
    const F = CLUES.freezer.at
    freezer.position.set(F.x, 0, F.z)
    freezer.rotation.y = Math.PI // facing -z, into the dining hall
    put(freezer, rbox(1.2, 2.2, 0.9, 0.08), std('#dfe8f4', { metalness: 0.3, roughness: 0.3 }), 0, 1.1, 0)
    door.position.set(-0.58, 1.1, 0.46)
    put(door, rbox(1.16, 2.1, 0.06, 0.04), std('#eef4fc', { metalness: 0.3, roughness: 0.3 }), 0.58, 0, 0)
    put(door, rbox(0.06, 0.5, 0.06, 0.02), std('#9aa4b4', { metalness: 0.7 }), 1.0, 0.2, 0.06)
    freezer.add(door)
    put(freezer, new SphereGeometry(0.1, 10, 8), std('#9fe4ff', { emissive: '#9fe4ff', emissiveIntensity: 0.6 }), 0.35, 2.0, 0.47) // a snowflake magnet
    scene.add(freezer)
    solidBox(0.62, 1.1, 0.47, F.x, 1.1, F.z)
  }
  let doorOpen = 0
  let doorTarget = 0
  let clockSpin = 0

  // --- Each round: hide things in new places --------------------------------------------------------
  function shuffle() {
    found.clear()
    freezerTried = false
    starAt.x = P.x0 + 1.6 + Math.random() * (P.x1 - P.x0 - 3)
    starAt.z = P.z0 + 1.4 + Math.random() * (P.z1 - P.z0 - 3)
    star.visible = true
    const t = HOME.tables[Math.floor(Math.random() * HOME.tables.length)]
    const side = Math.random() < 0.5 ? -1 : 1
    keyAt.x = t.x + side * 0.45
    keyAt.z = t.z0 + 1 + Math.random() * (t.z1 - t.z0 - 2)
    key.position.set(keyAt.x, 0.06, keyAt.z)
    key.visible = true
    portal.material.opacity = 0
    doorTarget = 0
    renderBadges()
  }

  // --- The badges by the tracker --------------------------------------------------------------------
  const badges = document.createElement('div')
  badges.className = 'ga-clues'
  hud.root.appendChild(badges)
  function renderBadges() {
    badges.innerHTML = [...found].map((id) => `<span title="${CLUES[id].name}">${CLUES[id].icon}</span>`).join('')
  }

  function find(id) {
    if (found.has(id)) return
    found.add(id)
    const c = CLUES[id]
    const fam = FAMILIES.find((f) => f.id === c.family)
    net.sendHome('clue', { id })
    ctx.hitStop(0.1)
    hud.flash(fam?.fx[1] ?? '#ffffff', 0.6, 0.6)
    hud.big(`${c.icon} SECRET CLUE!`, 'gold', 1.6)
    hud.toast(c.found, '🔍')
    sfx('sparkleUp')
    sfx('choir', { vol: 0.2 })
    const q = player.renderPosition
    for (let i = 0; i < 3; i++) setTimeout(() => fx.sparkle(q.x, q.y + 1.5, q.z, { count: 26, color: fam?.fx[i % fam.fx.length] ?? '#ffffff', speed: 4, up: 4 }), i * 150)
    renderBadges()
    badges.lastChild?.classList.add('pop')
    ctx.snap?.(`Found a secret clue: ${c.name} ${c.icon}`, '', 'clue')
  }

  // --- Prompts -------------------------------------------------------------------------------------
  const near = (a, r) => Math.hypot(player.renderPosition.x - a.x, player.renderPosition.z - a.z) < r
  return {
    found,
    shuffle,
    // which secret families got a clue this round: { famId: true }
    clueFamilies() {
      const o = {}
      for (const id of found) if (id !== 'key') o[CLUES[id].family] = true
      return o
    },
    prompt(stage) {
      if (stage === 'stage' || stage === 'ride' || stage === 'world') return null
      if (lantern.visible && !found.has('lantern') && near(CLUES.lantern.at, 1.8)) return { icon: '👻', text: 'Pick up the lantern', color: '#5aa8ff', pri: 4, onTap: () => {
        find('lantern')
        lantern.visible = false
        sfx('voice', { kind: 'boo', vol: 0.4 })
      } }
      if (found.has('key') && !found.has('clock') && near(CLUES.clock.at, 2.4)) return { icon: '🔑', text: 'Wind the old clock', color: '#2ad1c0', pri: 4, onTap: () => {
        clockSpin = 3
        sfx('paChime', { vol: 0.35 })
        for (let i = 0; i < 6; i++) setTimeout(() => sfx('ding', { pitch: 0.6 + i * 0.12, vol: 0.25 }), 300 + i * 220)
        setTimeout(() => {
          sfx('glitch', { vol: 0.3 })
          find('clock')
        }, 1600)
      } }
      if (!freezerTried && near(CLUES.freezer.at, 2.2)) return { icon: '❄️', text: 'Peek in the freezer', color: '#7cc8ff', pri: 3, onTap: () => {
        freezerTried = true
        doorTarget = 1
        sfx('doorOpen', { vol: 0.35 })
        const F = CLUES.freezer.at
        fx.puff(F.x - 0.5, 1.2, F.z - 0.8, { count: 18, color: '#e8f8ff', size: 0.6, grow: 3, alpha: 0.5, up: 0.4, speed: 1.6, life: 1.6, grav: 0.3 })
        setTimeout(() => {
          if (Math.random() < CLUES.freezer.chance) find('freezer')
          else {
            const m = CLUES.freezer.miss
            hud.toast(m[Math.floor(Math.random() * m.length)], '🧊')
            sfx('uiClick')
          }
          setTimeout(() => (doorTarget = 0), 1600)
        }, 700)
      } }
      return null
    },
    update(dt, t) {
      // the lantern exists only in the dark
      const night = lighting.isNight()
      lantern.visible = night && !found.has('lantern')
      if (lantern.visible) {
        lantern.userData.halo.scale.setScalar(1 + Math.sin(t * 3) * 0.12)
        lantern.position.y = Math.sin(t * 1.5) * 0.04
        if (Math.random() < dt * 3) fx.trail(lantern.position.x + (Math.random() - 0.5), 0.6 + Math.random(), lantern.position.z + (Math.random() - 0.5), { glow: true, color: '#9fe4ff', size: 0.2, size1: 0.02, life: 1.6, vy: 0.4, alpha: 0.8, grav: 0 })
        if (near(CLUES.lantern.at, 6) && Math.random() < dt * 0.3) sfx('voice', { kind: 'boo', vol: 0.12 })
      }
      // the star, buried: a soft twinkle shows through the balls; wade over it to dig it up
      if (star.visible && !found.has('star')) {
        star.position.set(starAt.x, 0.28 + Math.sin(t * 2) * 0.03, starAt.z)
        star.rotation.y += dt * 2
        if (Math.random() < dt * 2.5) fx.trail(starAt.x + (Math.random() - 0.5) * 0.6, 0.85, starAt.z + (Math.random() - 0.5) * 0.6, { glow: true, color: ['#ff4f6d', '#ffd84a', '#7cff6b', '#4fd6ff', '#c77dff'][Math.floor(Math.random() * 5)], size: 0.12, size1: 0.02, life: 0.8, vy: 0.6, alpha: 1, grav: 0 })
        if (near(starAt, 1.0) && player.renderPosition.y < 1.5) {
          star.visible = false
          sfx('pitSplash', { vol: 0.4 })
          find('star')
        }
      }
      // the key, glinting under a table
      if (key.visible && !found.has('key')) {
        key.rotation.z += dt
        if (Math.random() < dt * 1.5) fx.sparkle(keyAt.x, 0.15, keyAt.z, { count: 1, color: '#ffe066', speed: 0.3, up: 0.6, grav: 0, size: 0.18 })
        if (near(keyAt, 1.9)) {
          key.visible = false
          sfx('jingle')
          find('key')
        }
      }
      // the clock: the pendulum swings; wound, the hands race and the portal swirls
      clock.userData.pend.rotation.z = Math.sin(t * 2.2) * 0.25
      if (clockSpin > 0) {
        clockSpin -= dt
        hands[0].rotation.z -= dt * 18
        hands[1].rotation.z -= dt * 1.5
        portal.material.opacity = Math.min(0.8, portal.material.opacity + dt)
        if (Math.random() < dt * 30) {
          const p = clock.position
          fx.trail(p.x + 0.8 + (Math.random() - 0.5) * 2, 1.6 + (Math.random() - 0.5) * 2, p.z + (Math.random() - 0.5) * 2, { glow: true, color: Math.random() < 0.5 ? '#7cf0ff' : '#c79bff', size: 0.2, size1: 0.02, life: 0.8, alpha: 1, grav: 0 })
        }
      } else {
        hands[0].rotation.z = -((t / 10) % 1) * Math.PI * 2
        hands[1].rotation.z = -((t / 120) % 1) * Math.PI * 2
        portal.material.opacity = Math.max(found.has('clock') ? 0.25 : 0, portal.material.opacity - dt * 0.5)
      }
      portal.rotation.x += dt * 2
      // the freezer door
      doorOpen += (doorTarget - doorOpen) * Math.min(1, dt * 6)
      door.rotation.y = -doorOpen * 1.6
    },
  }
}
