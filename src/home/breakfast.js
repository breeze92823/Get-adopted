// Big Bertha's breakfast.
//   1. At the counter: GET BREAKFAST -> Bertha slides a tray over (it arcs into your hands, clank).
//      The server rolls the golden pancake now (offline: ROUND.goldenChance) but nothing shows yet.
//   2. Carry it (arms out, the tray bobbing in front of you) to any free bench seat: SIT & EAT.
//   3. The tray lands on the table, syrup pours, steam rises. TAKE A BITE (tap / E): each bite squishes
//      the top pancake smaller (crumbs, chew nods, the bite sound climbs in pitch, a progress meter).
//   4. The bottom pancake: if it's the golden one it starts to shimmer once the others are gone.
//      Finishing it = hit-stop, gold flash, choir, a coin fountain, a halo over your head for the rest
//      of the round and a shout-out to the whole room (it also doubles your rare family odds).
//      Otherwise: plate-done jingle, maybe a burp, coins.
// Then you stand up and the tracker moves on to the playroom.
//
// How a bite feels (tier 1 juice): the fork clinks, a half-moon with tooth marks is cut out of the side
// that faces you (the pancake is rebuilt as an extruded shape), the piece arcs up to your mouth trailing
// a string of syrup that snaps, crumbs patter onto the plate and stay there, the stack jiggles, then you
// chew: cheeks puff (the Bloxity head bone squashes, so any skin / hat / hair chews along), head nods
// with a chomp per chew, legs swing happily, a swallow. The bite sound never repeats back to back (crisp
// edge / squish / classic, plus slurps and a hummed "mmm"). A finished pancake = a sparkle ring, a
// climbing fanfare and a tummy pat. The butter melts, slides and plops down the stack; the syrup follows.
import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, RingGeometry, Shape, SphereGeometry, TorusGeometry, AdditiveBlending, Vector2, Vector3 } from 'three'
import { sfx } from '../audio.js'
import { HOME, ROUND } from '../config.js'
import { player } from '../player.js'
import { seating, sit, lockSeat, standUp, SIT } from '../seating.js'
import { rbox } from '../detail.js'

const HOLD = { ArmL1: { x: -1.3, z: 0.22 }, ArmR1: { x: -1.3, z: -0.22 }, ArmL2: { x: -0.35 }, ArmR2: { x: -0.35 } }
const BITE = { ArmR1: { x: -2.35, z: -0.35 }, ArmR2: { x: -1.5 }, Neck1: { x: 0.18 } }
const lerp = (a, b, k) => a + (b - a) * k
const UP = new Vector3(0, 1, 0)

// Pancake shape: a disc with bites cut out of its rim. Each bite is a circle centred just outside the
// rim; every rim point inside one is pulled in along its ray to where the ray first enters that circle,
// with a little ripple for tooth marks.
const CAKE_R = 0.2
const CAKE_H = 0.055
const BEVEL = 0.008
function cakeGeo(bites) {
  const R = CAKE_R - BEVEL
  const N = 80
  const pts = []
  for (let i = 0; i < N; i++) {
    const th = (i / N) * Math.PI * 2
    const dx = Math.cos(th)
    const dy = Math.sin(th)
    let rad = R
    for (const b of bites) {
      const cx = Math.cos(b.a) * R * 1.03
      const cy = Math.sin(b.a) * R * 1.03
      const dc = dx * cx + dy * cy
      const disc = dc * dc - (cx * cx + cy * cy - b.r * b.r)
      if (disc <= 0) continue
      const s0 = dc - Math.sqrt(disc)
      const s1 = dc + Math.sqrt(disc)
      if (s0 < R && s1 > R) rad = Math.min(rad, Math.max(0.01, s0 - Math.abs(Math.sin(th * 46)) * 0.007))
    }
    pts.push(new Vector2(dx * rad, dy * rad))
  }
  const g = new ExtrudeGeometry(new Shape(pts), { depth: CAKE_H - BEVEL * 2, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 2, curveSegments: 1 })
  g.rotateX(-Math.PI / 2) // shape y -> -z, extrusion -> +y
  g.translate(0, -(CAKE_H - BEVEL * 2) / 2, 0)
  return g
}
const fullCakeGeo = cakeGeo([])

export function createBreakfast(ctx) {
  const { scene, hud, fx, home, people, net } = ctx
  const plateMat = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.25, emissive: '#ff9a3a', emissiveIntensity: 0 })
  // a warm halo under the plate that grows with your combo
  const glowMat = new MeshBasicMaterial({ color: '#ff9a3a', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false })
  const plateGlow = new Mesh(new RingGeometry(0.2, 0.42, 40).rotateX(-Math.PI / 2), glowMat)
  plateGlow.position.y = 0.032
  // toasted top and bottom, a pale fluffy inside (what a bite shows)
  const capMat = new MeshStandardMaterial({ color: '#d58f45', roughness: 0.6 })
  const sideMat = new MeshStandardMaterial({ color: '#f5cf8a', roughness: 0.8 })
  const cakeMat = [capMat, sideMat]
  const crumbMat = new MeshStandardMaterial({ color: '#d99a52', roughness: 0.8 })
  const goldMat = new MeshStandardMaterial({ color: '#ffcf3a', roughness: 0.25, metalness: 0.65, emissive: '#ffae00', emissiveIntensity: 0 })
  const syrupMat = new MeshStandardMaterial({ color: '#a0521e', roughness: 0.1, transparent: true, opacity: 0.88 })
  const trayMat = new MeshStandardMaterial({ color: '#ff8fb4', roughness: 0.4 })

  // The tray: tray, plate, three pancakes, a pat of butter, a syrup puddle, a glass of milk.
  const tray = new Group()
  const trayBase = new Mesh(rbox(0.75, 0.05, 0.52, 0.03), trayMat)
  trayBase.castShadow = true
  tray.add(trayBase)
  const plate = new Mesh(new CylinderGeometry(0.26, 0.21, 0.035, 22), plateMat)
  plate.position.y = 0.045
  tray.add(plate, plateGlow)
  const cakes = []
  for (let i = 0; i < ROUND.pancakes; i++) {
    const m = new Mesh(fullCakeGeo, cakeMat)
    m.position.y = 0.09 + i * 0.058
    m.castShadow = true
    m.userData.bites = []
    tray.add(m)
    cakes.push(m)
  }
  // Crumbs that fall onto the plate / tray and stay there (tray-local, so they leave with the tray).
  const crumbGeo = new BoxGeometry(0.02, 0.012, 0.016)
  const crumbs = Array.from({ length: 28 }, () => {
    const m = new Mesh(crumbGeo, crumbMat)
    m.visible = false
    tray.add(m)
    return { m, v: new Vector3(), fly: false }
  })
  let crumbNext = 0
  // Bites in flight: the piece on the fork + its syrup string (world space). A few, for fast tappers.
  const pieceGeo = new SphereGeometry(0.045, 10, 6).scale(1, 0.55, 1)
  const strGeo = new CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, 0.5, 0)
  const flights = Array.from({ length: 4 }, () => {
    const piece = new Mesh(pieceGeo, capMat)
    const str = new Mesh(strGeo, syrupMat)
    piece.visible = str.visible = false
    scene.add(piece, str)
    return { piece, str, t: -1, from: new Vector3(), at: new Vector3(), big: 1, gold: false, syrup: false, first: false, arrived: false }
  })
  const butter = new Mesh(rbox(0.07, 0.035, 0.07, 0.012), new MeshStandardMaterial({ color: '#fff2a0', roughness: 0.4 }))
  tray.add(butter)
  const syrup = new Mesh(new SphereGeometry(0.17, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.12, 1), syrupMat)
  tray.add(syrup)
  const milk = new Group()
  milk.add(new Mesh(new CylinderGeometry(0.06, 0.05, 0.18, 14), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.1, transparent: true, opacity: 0.6 })))
  const milkIn = new Mesh(new CylinderGeometry(0.052, 0.046, 0.14, 14), new MeshStandardMaterial({ color: '#fdfdf8', roughness: 0.5 }))
  milkIn.position.y = -0.015
  milk.add(milkIn)
  milk.position.set(0.27, 0.12, -0.14)
  tray.add(milk)
  tray.visible = false
  scene.add(tray)

  // The golden halo (worn after finding the golden pancake).
  const halo = new Mesh(new TorusGeometry(0.32, 0.045, 10, 32).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: '#ffd84a' }))
  const haloGlow = new Mesh(new TorusGeometry(0.32, 0.12, 8, 32).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: '#ffb000', transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false }))
  halo.add(haloGlow)
  halo.visible = false
  scene.add(halo)

  // Seat markers: glowing rings on free seats while you carry a tray.
  const ringGeo = new TorusGeometry(0.42, 0.05, 6, 28).rotateX(Math.PI / 2)
  const ringMat = new MeshBasicMaterial({ color: '#7cf0ff', transparent: true, opacity: 0.8, blending: AdditiveBlending, depthWrite: false })
  const rings = home.seats.map((s) => {
    const r = new Mesh(ringGeo, ringMat)
    r.position.set(s.x, s.y + 0.1, s.z)
    r.visible = false
    scene.add(r)
    return r
  })

  const st = {
    mode: 'none', // none | fly | carry | land | eat | done
    golden: false,
    goldenFound: false,
    bites: 0,
    seat: null,
    t: 0,
    from: new Vector3(),
    to: new Vector3(),
    camT: 0,
    halo: 0,
    // eating juice
    lastTap: 0,
    a0: 0, // the angle (pancake shape space) that faces you: bites start there
    wob: 9, // time since the stack was last jiggled
    chewT: 9,
    chewE: 0,
    lastChew: 0,
    swallowed: true,
    happy: 0,
    patT: 0,
    patDelay: -1,
    melt: 0,
    butterVY: 0,
    lastSound: '',
    // eating to the beat (tier 2)
    combo: 0,
    maxCombo: 0,
    perfects: 0,
    onBeatAll: true, // every bite of the plate on the beat = PERFECT PLATE
    firstBiteAt: 0,
    heat: 0, // the plate's warm glow, follows the combo
  }
  // major-scale steps: each perfect bite in a streak rings one note higher
  const SCALE = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8, 2]
  const totalBites = ROUND.pancakes * ROUND.bitesPerPancake
  const tmp = new Vector3()
  const tmp2 = new Vector3()
  const mouth = new Vector3()
  const p = () => player.renderPosition
  // the seated pose we build each frame (absolute values: main.js lays it over SIT)
  const ov = { ArmL1: { x: 0, z: 0 }, ArmR1: { x: 0, z: 0 }, ArmL2: { x: 0 }, ArmR2: { x: 0 }, Neck1: { x: 0 }, LegL2: { x: 0 }, LegR2: { x: 0 } }
  const headSq = { x: 1, y: 1, z: 1 }

  function resetTray() {
    cakes.forEach((c, i) => {
      c.scale.set(1, 1, 1)
      c.visible = true
      c.material = cakeMat
      c.position.y = 0.09 + i * 0.058
      if (c.geometry !== fullCakeGeo) c.geometry.dispose()
      c.geometry = fullCakeGeo
      c.userData.bites = []
    })
    goldMat.emissiveIntensity = 0
    butter.visible = true
    butter.scale.set(1, 1, 1)
    butter.position.set(0, 0.09 + ROUND.pancakes * 0.058, 0)
    syrup.scale.set(0.2, 1, 0.2)
    syrup.position.y = 0.09 + ROUND.pancakes * 0.058 - 0.02
    milkIn.scale.y = 1
    tray.scale.setScalar(1)
    for (const c of crumbs) c.m.visible = c.fly = false
    for (const f of flights) endFlight(f)
    Object.assign(st, { wob: 9, chewT: 9, chewE: 0, swallowed: true, happy: 0, patT: 0, patDelay: -1, melt: 0, butterVY: 0, pour: 0.2 })
    Object.assign(st, { combo: 0, maxCombo: 0, perfects: 0, onBeatAll: true, firstBiteAt: 0, heat: 0 })
    plateMat.emissiveIntensity = 0
    glowMat.opacity = 0
  }

  // --- Eating juice helpers ---------------------------------------------------------------------------
  function topCake() {
    for (let i = cakes.length - 1; i >= 0; i--) if (cakes[i].visible) return i
    return -1
  }
  function spawnCrumbs(local, n, gold) {
    for (let i = 0; i < n; i++) {
      const c = crumbs[crumbNext++ % crumbs.length]
      c.m.material = gold ? goldMat : crumbMat
      c.m.visible = true
      c.fly = true
      c.m.position.copy(local)
      c.m.rotation.set(Math.random() * 3, Math.random() * 3, 0)
      c.m.scale.setScalar(0.6 + Math.random() * 0.8)
      // outward from the stack, a little hop
      const out = Math.hypot(local.x, local.z) || 1
      const sp = 0.25 + Math.random() * 0.45
      c.v.set((local.x / out) * sp + (Math.random() - 0.5) * 0.3, 0.5 + Math.random() * 0.6, (local.z / out) * sp + (Math.random() - 0.5) * 0.3)
    }
    setTimeout(() => sfx('crumbs', { count: n + 2, vol: 0.13 }), 240)
  }
  function updateCrumbs(dt) {
    for (const c of crumbs) {
      if (!c.fly) continue
      c.v.y -= 7 * dt
      c.m.position.addScaledVector(c.v, dt)
      c.m.rotation.x += dt * 9
      const q = c.m.position
      const r = Math.hypot(q.x, q.z)
      // on the stack's footprint the plate, then the tray (or onto the table past the tray's edge)
      const floor = r < 0.25 ? 0.068 : Math.abs(q.x) < 0.37 && Math.abs(q.z) < 0.25 ? 0.03 : -0.02
      if (q.y <= floor && c.v.y < 0) {
        q.y = floor
        c.fly = false
        c.m.rotation.x = 0
        c.m.rotation.z = 0
      }
    }
  }
  function launch(from, big, gold, syrupy, first) {
    const f = flights.find((x) => x.t < 0) ?? flights[0]
    f.t = 0
    f.from.copy(from)
    f.at.copy(from)
    f.big = big
    f.gold = gold
    f.syrup = syrupy
    f.first = first
    f.arrived = false
    f.piece.material = gold ? goldMat : capMat
    f.piece.visible = true
    f.piece.position.copy(from)
    f.str.visible = syrupy
  }
  function endFlight(f) {
    f.t = -1
    f.piece.visible = false
    f.str.visible = false
  }
  // The piece arcs to your mouth (0.2 s, as the arm comes up); the syrup string stretches from the
  // plate after it and snaps a moment later.
  function updateFlights(dt) {
    for (const f of flights) {
      if (f.t < 0) continue
      f.t += dt
      ctx.mouth(mouth)
      const k = Math.min(1, f.t / 0.2)
      const e = k * k * (3 - 2 * k)
      if (!f.arrived) {
        f.at.lerpVectors(f.from, mouth, e)
        f.at.y += Math.sin(k * Math.PI) * 0.12
        f.piece.position.copy(f.at)
        f.piece.scale.setScalar(f.big * (1 - k * 0.35))
        f.piece.rotation.set(k * 2, k * 5, 0)
        if (k >= 1) {
          f.arrived = true
          f.piece.visible = false
          arrive(f)
        }
      } else f.at.copy(mouth)
      if (f.str.visible) {
        tmp2.subVectors(f.at, f.from)
        const len = tmp2.length()
        if (f.t > 0.36 || len < 0.01) {
          f.str.visible = false
          sfx('syrupSnap', { vol: 0.16 })
          fx.puff(f.from.x, f.from.y + 0.02, f.from.z, { count: 2, color: '#a0521e', size: 0.035, grow: 0.5, up: 0.3, speed: 0.2, life: 0.4, alpha: 0.9, grav: 3 })
        } else {
          f.str.position.copy(f.from)
          f.str.quaternion.setFromUnitVectors(UP, tmp2.multiplyScalar(1 / len))
          const r = 0.006 * Math.max(0.3, 1 - len * 1.6) * (f.t > 0.22 ? 1 - (f.t - 0.22) / 0.14 : 1) + 0.0015
          f.str.scale.set(r, len, r)
        }
      }
      if (f.arrived && !f.str.visible) f.t = -1
    }
  }
  // The bite lands in your mouth: the bite sound (never the same one twice in a row), cheeks puff.
  function arrive(f) {
    const pitch = 0.92 + (st.bites / totalBites) * 0.3
    const pool = ['biteSquish', 'bite', 'biteCrisp'].filter((s) => s !== st.lastSound)
    const v = f.first ? 'biteCrisp' : pool[Math.floor(Math.random() * pool.length)]
    st.lastSound = v
    sfx(v, { pitch, vol: f.big > 1 ? 0.55 : 0.45 })
    if (f.syrup && Math.random() < 0.45) setTimeout(() => sfx('slurp', { pitch }), 80)
    if (f.big <= 1 && Math.random() < 0.22) setTimeout(() => sfx('mmm', { pitch: 1.1 + Math.random() * 0.15 }), 520)
    st.chewT = 0
    st.lastChew = 0
    st.chewE = Math.min(1.3, 0.85 * f.big)
    st.swallowed = false
    st.happy = 1
    ctx.pose.squash = 0.94
    fx.sparkle(mouth.x, mouth.y, mouth.z, { count: f.gold ? 10 : 3, color: f.gold ? '#ffd84a' : '#ffb3cf', speed: 0.9, up: 1.2, grav: 2, size: 0.08, life: 0.6 })
  }
  // A pancake is gone: sparkle ring, a fanfare that climbs per pancake, then a tummy pat.
  function cakeGone(cake, ci, gold) {
    cake.getWorldPosition(tmp2)
    const n = ROUND.pancakes - ci // 1, 2, 3...
    if (ci > 0) sfx('cakeGone', { pitch: 1 + (n - 1) * 0.12 })
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      fx.sparkle(tmp2.x + Math.cos(a) * 0.2, tmp2.y + 0.03, tmp2.z + Math.sin(a) * 0.2, { count: 2, color: gold ? '#ffd84a' : i % 2 ? '#fff0b0' : '#ffb3cf', speed: 0.8, up: 1.6, grav: 3, size: 0.1, life: 0.8 })
    }
    if (ci > 0) {
      ctx.hitStop(0.04)
      hud.hint(['One down! 🥞', 'Two down! 😋', 'Nom nom nom! 🥞', 'Almost there! ✨'][Math.min(3, n - 1)])
    }
    st.patDelay = 0.5
  }

  // The seated eating pose for this frame: the bite arm, chewing nods, swinging legs, the tummy pat,
  // and the cheeks (the head bone squashes: works for every Bloxity avatar, hats and hair included).
  function eatPose(dt, t) {
    st.biteT = Math.max(0, (st.biteT ?? 0) - dt)
    const bk = st.biteT > 0 ? Math.sin((1 - st.biteT / 0.45) * Math.PI) : 0
    // chewing: ~3.4 chomps a second for about a second after each bite
    st.chewT += dt
    const CHEW = 1.05
    const ce = st.chewT < CHEW ? 1 - st.chewT / CHEW : 0
    const ph = st.chewT * 3.4
    const pulse = 0.5 - 0.5 * Math.cos(ph * Math.PI * 2)
    if (ce > 0.1 && Math.floor(ph) > st.lastChew) {
      st.lastChew = Math.floor(ph)
      sfx('chew', { pitch: 0.9 + Math.random() * 0.25 })
    }
    if (!st.swallowed && st.chewT >= CHEW) {
      st.swallowed = true
      if (Math.random() < 0.6) sfx('swallow', { vol: 0.22 })
      ctx.pose.squash = 0.96
    }
    const cheeks = ce * (0.55 + 0.45 * pulse) * st.chewE
    if (cheeks > 0.01) {
      headSq.x = 1 + 0.16 * cheeks
      headSq.y = 1 - 0.07 * cheeks
      headSq.z = 1 + 0.1 * cheeks
      ctx.pose.head = headSq
    }
    // the tummy pat after a pancake
    if (st.patDelay >= 0) {
      st.patDelay -= dt
      if (st.patDelay < 0) {
        st.patT = 0.8
        sfx('tummyPat')
        setTimeout(() => sfx('mmm', { pitch: 1.05 + Math.random() * 0.1 }), 260)
      }
    }
    st.patT = Math.max(0, st.patT - dt)
    const pk = st.patT > 0 ? Math.sin((1 - st.patT / 0.8) * Math.PI) : 0
    const pat = Math.sin(t * 22) * 0.3
    st.happy = Math.max(0, st.happy - dt * 0.5)
    const swing = Math.sin(t * 5.5) * (0.12 + 0.18 * st.happy)
    // build it (absolute: SIT -> bite / pat)
    ov.ArmL1.x = lerp(SIT.ArmL1.x, -0.5, pk)
    ov.ArmL1.z = lerp(SIT.ArmL1.z, 0.2, pk)
    ov.ArmL2.x = lerp(SIT.ArmL2.x, -1.7 + pat, pk)
    ov.ArmR1.x = lerp(lerp(SIT.ArmR1.x, -0.5, pk), BITE.ArmR1.x, bk)
    ov.ArmR1.z = lerp(lerp(SIT.ArmR1.z, -0.2, pk), BITE.ArmR1.z, bk)
    ov.ArmR2.x = lerp(lerp(SIT.ArmR2.x, -1.7 - pat, pk), BITE.ArmR2.x, bk)
    ov.Neck1.x = BITE.Neck1.x * bk + Math.sin(ph * Math.PI * 2) * 0.1 * ce - pk * 0.12
    ov.LegL2.x = SIT.LegL2.x + swing
    ov.LegR2.x = SIT.LegR2.x - swing
    ctx.pose.overlay = ov
    ctx.pose.weight = 1
  }

  // The stack jiggles after each bite; the butter melts and plops down the stack; the syrup follows.
  function animateFood(dt) {
    st.wob += dt
    // the plate glows warmer with the combo, pulsing on the beat
    st.heat += (Math.min(1, st.combo / 8) - st.heat) * Math.min(1, dt * 4)
    const pulse = st.heat > 0.01 ? (1 - ctx.music.beat().phase) ** 3 : 0
    plateMat.emissiveIntensity = st.heat * (0.35 + 0.25 * pulse)
    glowMat.opacity = st.heat * (0.4 + 0.3 * pulse)
    plateGlow.scale.setScalar(1 + pulse * 0.08 * st.heat)
    const ti = topCake()
    for (let i = 0; i < cakes.length; i++) {
      const c = cakes[i]
      if (!c.visible) continue
      const a = (i === ti ? 0.14 : 0.08) * Math.exp(-st.wob * 7) * Math.sin(st.wob * 34 - (ti - i) * 0.7)
      c.scale.set(1 / Math.sqrt(1 + a), 1 + a, 1 / Math.sqrt(1 + a))
    }
    const topY = ti >= 0 ? cakes[ti].position.y + (CAKE_H / 2) * cakes[ti].scale.y : 0.065
    // the syrup is a thin glossy pool on the top pancake: it pulls back from the bites (never hangs
    // over a hole), and slides down to the next pancake when this one is gone
    let room = 1
    if (ti >= 0) for (const b of cakes[ti].userData.bites) room = Math.min(room, (CAKE_R * 1.0 - b.r - 0.015) / 0.17)
    if (st.mode === 'eat') st.pour = Math.min(1, (st.pour ?? 0.2) + dt * 0.9) // poured once you sit
    const spread = Math.min(st.pour ?? 0.2, Math.max(0.15, room))
    syrup.scale.x += (spread - syrup.scale.x) * Math.min(1, dt * 10)
    syrup.scale.z = syrup.scale.x
    syrup.position.y += (topY - 0.016 - syrup.position.y) * Math.min(1, dt * 8)
    if (!butter.visible) return
    const target = Math.min(1, (st.bites / totalBites) * 1.4)
    st.melt = Math.min(target, st.melt + dt * 0.35)
    const m = st.melt
    butter.scale.set(1 + m * 0.9, Math.max(0.15, 1 - m * 0.85), 1 + m * 0.9)
    butter.position.x = 0.03 * m
    const by = topY + 0.0175 * butter.scale.y
    if (butter.position.y > by + 0.004) {
      st.butterVY -= 9.8 * dt
      butter.position.y += st.butterVY * dt
      if (butter.position.y <= by) {
        butter.position.y = by
        if (st.butterVY < -0.4) {
          sfx('butterPlop')
          butter.scale.y *= 0.6
        }
        st.butterVY = 0
      }
    } else {
      butter.position.y = by
      st.butterVY = 0
    }
    if (m >= 1 || ti < 0) {
      butter.visible = false
      butter.getWorldPosition(tmp2)
      fx.puff(tmp2.x, tmp2.y, tmp2.z, { count: 3, color: '#fff2a0', size: 0.05, grow: 1.5, up: 0.3, speed: 0.2, life: 0.6, alpha: 0.6 })
    }
  }

  function grab() {
    st.mode = 'fly'
    st.t = 0
    resetTray()
    tray.visible = true
    const C = home.counter
    st.from.set(C.pickup.x, 1.15, C.z - 0.2)
    people.bertha.mode = 'wave'
    setTimeout(() => (people.bertha.mode = 'type'), 1400)
    people.say(people.bertha, ['Here you go, sweetie! 🥞', 'Fresh and fluffy!', 'Eat it all up!'][Math.floor(Math.random() * 3)], 2.6)
    sfx('flip', { vol: 0.35 })
    setTimeout(() => sfx('trayClank'), 380)
    // The golden roll: the server's word online, our own offline.
    st.golden = false
    if (!net.sendHome('breakfast')) st.golden = Math.random() < ROUND.goldenChance || !!ctx.devGolden
    ctx.devGolden = false
  }
  function onPancake(msg) {
    // the server's answer to `breakfast`
    if (st.mode !== 'none' && st.mode !== 'done') st.golden = !!msg.golden
  }

  function freeSeat(s) {
    return !ctx.seatTaken(s)
  }
  function nearestSeat() {
    let best = null
    let bd = 1.7
    const q = p()
    for (const s of home.seats) {
      const d = Math.hypot(s.stand.x - q.x, s.stand.z - q.z) * 0.6 + Math.hypot(s.x - q.x, s.z - q.z) * 0.4
      if (d < bd && freeSeat(s)) {
        bd = d
        best = s
      }
    }
    return best
  }

  function sitDown(seat) {
    st.seat = seat
    st.mode = 'land'
    st.t = 0
    st.bites = 0
    sit({ x: seat.x, y: seat.y, z: seat.z, yaw: seat.yaw }, seat.stand, { cam: null })
    lockSeat(true)
    st.from.copy(tray.position)
    st.to.set(seat.table.x, seat.table.y, seat.table.z)
    // which way you are from the plate, in the pancake shape's angle (tray yaw = seat yaw; shape y = -z)
    const dx = seat.x - seat.table.x
    const dz = seat.z - seat.table.z
    const c = Math.cos(-seat.yaw)
    const s = Math.sin(-seat.yaw)
    const lx = dx * c + dz * s
    const lz = -dx * s + dz * c
    st.a0 = Math.atan2(-lz, lx)
    for (const r of rings) r.visible = false
  }

  function bite() {
    if (st.mode !== 'eat') return
    const now = performance.now()
    if (now - st.lastTap < 140) return // keep every bite readable, even for button mashers
    st.lastTap = now
    const k = st.bites
    const ci = ROUND.pancakes - 1 - Math.floor(k / ROUND.bitesPerPancake) // top pancake first
    const inCake = (k % ROUND.bitesPerPancake) + 1
    const cake = cakes[ci]
    st.bites++
    st.biteT = 0.45
    const last = inCake >= ROUND.bitesPerPancake
    const isGold = cake.material === goldMat
    // the bite comes out of the side facing you, then works round the rim
    const j = inCake - 1
    const a = st.a0 + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.8 + (Math.random() - 0.5) * 0.25
    tmp.set(Math.cos(a) * CAKE_R * 0.8, cake.position.y + CAKE_H * 0.3, -Math.sin(a) * CAKE_R * 0.8) // tray-local
    spawnCrumbs(tmp, last ? 7 : 3, isGold)
    tray.localToWorld(tmp)
    sfx('forkTink', { vol: 0.16 })
    if (last) {
      cake.visible = false
      cakeGone(cake, ci, isGold)
    } else {
      cake.userData.bites.push({ a, r: 0.1 + j * 0.022 })
      const old = cake.geometry
      cake.geometry = cakeGeo(cake.userData.bites)
      if (old !== fullCakeGeo) old.dispose()
    }
    st.wob = 0
    launch(tmp, last ? 1.6 : 1, isGold, st.t > 0.6 && Math.random() < 0.75, inCake === 1)
    fx.puff(tmp.x, tmp.y + 0.02, tmp.z, { count: 3, color: isGold ? '#ffd84a' : '#d99a52', size: 0.05, grow: 1, spread: 0.06, up: 0.6, speed: 0.4, life: 0.5, alpha: 0.9, grav: 4 })
    if (isGold) fx.sparkle(tmp.x, tmp.y + 0.1, tmp.z, { count: 10, color: '#ffd84a', speed: 1.5, up: 1.5, grav: 3, size: 0.12 })
    milkIn.scale.y = Math.max(0.2, 1 - st.bites / totalBites)
    hud.meter(`${isGold ? '✨ ' : '🥞 '}${Math.round((st.bites / totalBites) * 100)}%`, st.bites / totalBites)
    ctx.shake(0.02, 0.08)
    if (!st.firstBiteAt) st.firstBiteAt = now
    rhythm(tmp)
    // the bottom pancake reveals itself
    if (st.golden && st.bites === totalBites - ROUND.bitesPerPancake) {
      cakes[0].material = goldMat
      sfx('sparkleUp')
      hud.hint('Ooh... something SHINY under there! ✨')
      cakes[0].getWorldPosition(tmp)
      fx.sparkle(tmp.x, tmp.y + 0.1, tmp.z, { count: 26, color: '#ffe066', speed: 2, up: 2, grav: 2 })
    }
    if (st.bites >= totalBites) finish()
  }

  // --- Eating to the beat ------------------------------------------------------------------------------
  // How close was this tap to one of the music's beats? PERFECT / GOOD keep the combo going (a note up
  // the scale each time, the plate glows warmer, the music livens up); off the beat it still eats, it
  // just breaks the streak with a friendly "aww".
  function rhythm(at) {
    const { phase, len } = ctx.music.beat()
    const off = Math.min(phase, 1 - phase) * len
    const B = ROUND.eatBeat
    const grade = off <= B.perfect ? 'perfect' : off <= B.good ? 'good' : ''
    if (!grade) {
      if (st.combo >= 3) sfx('comboBreak')
      st.combo = 0
      st.onBeatAll = false
    } else {
      st.combo++
      st.maxCombo = Math.max(st.maxCombo, st.combo)
      const note = SCALE[Math.min(SCALE.length - 1, st.combo - 1)]
      if (grade === 'perfect') {
        st.perfects++
        sfx('perfect', { pitch: note })
        hud.judge('PERFECT!', 'perfect')
        fx.sparkle(at.x, at.y + 0.08, at.z, { count: 12, color: '#ffe066', speed: 1.8, up: 2, grav: 3, size: 0.13, life: 0.7 })
        ctx.fovPunch = 0.5
      } else {
        sfx('good', { pitch: note })
        hud.judge('GOOD!', 'good')
        fx.sparkle(at.x, at.y + 0.08, at.z, { count: 5, color: '#9ff0ff', speed: 1.2, up: 1.4, grav: 3, size: 0.09, life: 0.5 })
      }
      const mi = B.milestones.indexOf(st.combo)
      if (mi >= 0) {
        setTimeout(() => {
          sfx('comboUp', { pitch: 1 + mi * 0.12 })
          hud.judge(`YUMMY x${st.combo}!`, 'combo')
        }, 260)
        fx.confetti(st.to.x, st.to.y + 0.4, st.to.z, 10 + mi * 6)
        ctx.shake(0.04, 0.15)
      }
    }
    hud.combo(st.combo)
    ctx.music.setEnergy(st.combo / 7)
  }
  // The plate's results, a moment after the YUM: perfect-bite coins, PERFECT PLATE, the time to beat.
  const BEST_KEY = 'getadopted-breakfast-best' // this device only (like the photos)
  function results(at) {
    const secs = (performance.now() - st.firstBiteAt) / 1000
    const bonus = st.perfects * ROUND.coins.perfectBite + (st.onBeatAll ? ROUND.coins.perfectPlate : 0)
    if (st.onBeatAll) {
      setTimeout(() => {
        sfx('plateBonus')
        hud.big('PERFECT PLATE! 🌟\nEVERY BITE ON THE BEAT', 'gold', 2.2)
        hud.flash('#ffe066', 0.5, 0.35)
        for (let i = 0; i < 3; i++) setTimeout(() => fx.sparkle(at.x, at.y, at.z, { count: 30, color: i % 2 ? '#ffe066' : '#ff8fc8', speed: 5, up: 6, grav: 8, size: 0.25, life: 1.2 }), i * 120)
      }, st.golden ? 2700 : 1100)
    }
    if (bonus > 0) setTimeout(() => ctx.earn(bonus, at), st.golden ? 3000 : 1300)
    let best = 0
    try {
      best = parseFloat(localStorage.getItem(BEST_KEY)) || 0
    } catch {}
    const isBest = !best || secs < best
    if (isBest) {
      try {
        localStorage.setItem(BEST_KEY, secs.toFixed(2))
      } catch {}
    }
    const line = `${st.maxCombo >= 2 ? `best combo x${st.maxCombo} · ` : ''}${st.perfects} perfect`
    setTimeout(
      () => {
        if (isBest && best) {
          sfx('newBest')
          hud.toast(`NEW BEST! Plate cleaned in ${secs.toFixed(1)}s (was ${best.toFixed(1)}s) · ${line}`, '🏆')
        } else if (isBest) hud.toast(`Plate cleaned in ${secs.toFixed(1)}s! Beat that tomorrow · ${line}`, '⏱️')
        else hud.toast(`Plate cleaned in ${secs.toFixed(1)}s (best ${best.toFixed(1)}s) · ${line}`, '⏱️')
      },
      st.golden ? 3300 : st.onBeatAll ? 2000 : 900,
    )
  }
  function rhythmOff() {
    hud.beat(null)
    hud.combo(0)
    ctx.music.setEnergy(0)
  }

  function finish() {
    st.mode = 'done'
    st.t = 0
    hud.meter(null)
    hud.beat(null)
    results({ x: st.to.x, y: st.to.y + 0.6, z: st.to.z })
    const at = { x: st.to.x, y: st.to.y + 0.6, z: st.to.z }
    if (st.golden) {
      st.goldenFound = true
      ctx.hitStop(0.18)
      hud.flash('#ffd84a', 0.9, 0.75)
      sfx('goldenHit')
      sfx('choir')
      setTimeout(() => sfx('cashDing'), 600)
      hud.big('GOLDEN PANCAKE!\n✨ LUCKY! ✨', 'gold', 2.6)
      for (let i = 0; i < 4; i++) setTimeout(() => fx.sparkle(at.x, at.y, at.z, { count: 40, color: i % 2 ? '#ffd84a' : '#fff6c0', speed: 6, up: 7, grav: 9, size: 0.3, life: 1.4 }), i * 140)
      ctx.shake(0.15, 0.5)
      ctx.earn(ROUND.coins.golden, at)
      ctx.store.addGolden()
      st.halo = 1
      halo.visible = true
      hud.toast('Lucky you! Rare families are more likely this round!', '🍀')
      ctx.snap('I found the GOLDEN pancake! 🥞', '', 'golden')
      if (!net.online()) ctx.announce(`✨ You found the GOLDEN pancake!`)
    } else {
      sfx('plateDone')
      if (Math.random() < 0.5) setTimeout(() => sfx('burp'), 700)
      hud.big('YUM! ALL DONE! 😋', 'pink', 1.6)
      fx.confetti(at.x, at.y, at.z, 26)
      ctx.earn(ROUND.coins.breakfast, at)
    }
    ctx.cam.release()
  }

  return {
    get mode() {
      return st.mode
    },
    get golden() {
      return st.goldenFound
    },
    get carrying() {
      return st.mode === 'carry' || st.mode === 'fly'
    },
    onPancake,
    // new round: clear the tray, the halo stays until the round ends
    reset() {
      st.mode = 'none'
      st.golden = false
      st.goldenFound = false
      st.halo = 0
      halo.visible = false
      tray.visible = false
      for (const f of flights) endFlight(f)
      hud.meter(null)
      rhythmOff()
      for (const r of rings) r.visible = false
      if (seating.seat) {
        lockSeat(false)
        standUp()
      }
    },
    devGolden() {
      ctx.devGolden = true
    },
    // The contextual button for this system (stages.js picks the most important one).
    prompt(stage) {
      if (stage !== 'breakfast') return null
      const q = p()
      if (st.mode === 'none') {
        const C = home.counter
        if (Math.hypot(q.x - C.pickup.x, q.z - C.pickup.z) < 3.2 && q.z > C.pickup.z - 3) return { icon: '🥞', text: 'Get breakfast', color: '#ff9a3a', onTap: grab, pri: 5 }
        return null
      }
      if (st.mode === 'carry') {
        const s = nearestSeat()
        if (s) return { icon: '🪑', text: 'Sit & eat', color: '#3aa0ff', onTap: () => sitDown(s), pri: 5 }
        return null
      }
      if (st.mode === 'eat') return { icon: '😋', text: 'Take a bite!', color: '#ff5f8f', onTap: bite, pri: 9 }
      return null
    },
    hint(stage) {
      if (stage !== 'breakfast') return null
      if (st.mode === 'none') return "Go to Big Bertha's counter for breakfast!"
      if (st.mode === 'carry') return 'Find a free seat at a table 🪑'
      return null
    },
    // where the guide arrow points
    target(stage) {
      if (stage !== 'breakfast') return null
      if (st.mode === 'none') return { x: home.counter.pickup.x, y: 0, z: home.counter.pickup.z }
      if (st.mode === 'carry') {
        let best = null
        let bd = 1e9
        const q = p()
        for (const s of home.seats) {
          const d = Math.hypot(s.x - q.x, s.z - q.z)
          if (d < bd && freeSeat(s)) {
            bd = d
            best = s
          }
        }
        return best ? { x: best.x, y: best.y, z: best.z } : null
      }
      return null
    },
    update(dt, t) {
      const q = p()
      // halo over your head
      if (halo.visible) {
        halo.position.set(q.x, (ctx.pose.body?.y ?? q.y) + 2.25 + Math.sin(t * 3) * 0.05, q.z)
        halo.rotation.y += dt * 1.5
        if (Math.random() < dt * 6) fx.trail(q.x + (Math.random() - 0.5) * 0.6, q.y + 2.2, q.z + (Math.random() - 0.5) * 0.6, { glow: true, color: '#ffe066', size: 0.1, size1: 0.02, life: 0.9, vy: -0.4, alpha: 0.9, grav: 0 })
      }
      // the food keeps moving while the tray is out (bites still flying after the last tap, crumbs)
      if (tray.visible) {
        updateFlights(dt)
        updateCrumbs(dt)
        animateFood(dt)
      }
      if (st.mode === 'none' || st.mode === 'done') {
        if (st.mode === 'done') {
          if (st.t < 1.6 && seating.seat) eatPose(dt, t) // still chewing the last bite, tummy pat
          st.t += dt
          if (st.t > 1.6 && st.t - dt <= 1.6) {
            rhythmOff()
            lockSeat(false)
            standUp()
            ctx.onBreakfastDone()
          }
          // the empty tray shrinks away
          if (st.t > 2.5) {
            const k = Math.max(0, 1 - (st.t - 2.5) / 0.6)
            tray.scale.setScalar(k)
            if (k <= 0) {
              tray.visible = false
              st.mode = 'none-after'
            }
          }
        }
        return
      }
      st.t += dt
      const facing = player.facing
      if (st.mode === 'fly' || st.mode === 'carry') {
        // in your hands: in front of the chest, bobbing with your steps
        const bob = Math.sin(t * 10) * 0.025 * Math.min(1, Math.hypot(player.velocity.x, player.velocity.z) / 3)
        st.to.set(q.x + Math.sin(facing) * 0.62, q.y + 1.02 + bob, q.z + Math.cos(facing) * 0.62)
        if (st.mode === 'fly') {
          const k = Math.min(1, st.t / 0.55)
          tray.position.lerpVectors(st.from, st.to, k)
          tray.position.y += Math.sin(k * Math.PI) * 0.9
          tray.rotation.set(0, facing, Math.sin(k * Math.PI) * 0.6)
          if (k >= 1) {
            st.mode = 'carry'
            sfx('trayClank', { vol: 0.3 })
            fx.sparkle(st.to.x, st.to.y + 0.2, st.to.z, { count: 10, color: '#ffffff', speed: 1.5, up: 1.5 })
          }
        } else {
          tray.position.copy(st.to)
          tray.rotation.set(0, facing, Math.sin(t * 5) * 0.03)
        }
        ctx.pose.overlay = HOLD
        ctx.pose.weight = 1
        for (let i = 0; i < rings.length; i++) {
          const s = home.seats[i]
          rings[i].visible = st.mode === 'carry' && freeSeat(s) && Math.hypot(s.x - q.x, s.z - q.z) < 18
          rings[i].scale.setScalar(1 + Math.sin(t * 4 + i) * 0.12)
        }
        return
      }
      if (st.mode === 'land') {
        const k = Math.min(1, st.t / 0.5)
        tray.position.lerpVectors(st.from, st.to, k)
        tray.position.y += Math.sin(k * Math.PI) * 0.4
        tray.rotation.set(0, st.seat.yaw, 0)
        if (k >= 1) {
          st.mode = 'eat'
          st.t = 0
          sfx('plateDown')
          setTimeout(() => sfx('pour', { vol: 0.3 }), 250)
          hud.meter('🥞 0%', 0)
          hud.hint('Tap when the ring hits the button for PERFECT bites! 🎵')
        }
        return
      }
      if (st.mode === 'eat') {
        // syrup spreading + steam, the bite arm, a cosy close-up
        if (Math.random() < dt * 3) fx.puff(st.to.x, st.to.y + 0.3, st.to.z, { count: 1, color: '#ffffff', size: 0.1, grow: 3, alpha: 0.25, up: 0.5, speed: 0.1, life: 1.4 })
        eatPose(dt, t)
        hud.beat(ctx.music.beat().phase)
        const s = st.seat
        const side = Math.sign(Math.sin(s.yaw)) || 1
        tmp.set(s.x + side * 1.9, 2.25, s.z + 1.7)
        ctx.cam.shot(tmp, new Vector3(s.table.x - side * 0.3, s.table.y + 0.15, s.z), 52, 2.5)
      }
    },
  }
}
