// The playroom: where you wait for your name to be called, so it has to be fun on its own.
//   BALL PIT   - a few hundred Rapier balls (one InstancedMesh). Wade through (they roll away), or dive
//                in from the slide / a jump: SPLASH, the balls nearby burst up, rattle, coins.
//                A rubber ducky hides in there: find it for coins (it moves after).
//   SLIDE      - climb the stairs; step onto the chute = a scripted ride (sitting pose, wheee, sparkle
//                trail, FOV kick) that launches you into the pit.
//   TRAMPOLINES- land on the mat: BOING (the mat dips, you squash then stretch). Bounce again quickly
//                to build a combo: higher each time, the boing climbs in pitch, x5 = coins.
//   BLOCKS     - towers of soft blocks; knock one down (clack-clack-clatter, coins); they re-stack.
//   PLUSHIES   - teddy bears, bunnies and beach balls: walk into them, or PICK UP + THROW (squeak!).
import { BoxGeometry, Color, DynamicDrawUsage, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D, Quaternion, SphereGeometry, Vector3 } from 'three'
import { COARSE_POINTER, HOME, ROUND } from '../config.js'
import { sfx } from '../audio.js'
import { RAPIER, addFixed, world } from '../physics.js'
import { player, resetPlayer } from '../player.js'
import { syncYawToPlayer } from '../camera.js'
import { SIT } from '../seating.js'
import { rbox } from '../detail.js'

const P = HOME.pit
const TR = HOME.trampoline
const ease = (t) => t * t * (3 - 2 * t)

export function createPlayroom(ctx) {
  const { scene, hud, fx, home } = ctx
  const inPit = (x, z, m = 0) => x > P.x0 + 0.5 - m && x < P.x1 + m && z > P.z0 - m && z < P.z1 - 0.5 + m

  // --- Ball pit ---------------------------------------------------------------------------------------
  const N = COARSE_POINTER ? P.ballsMobile : P.balls
  const R = P.ballR
  const ballMesh = new InstancedMesh(new IcosahedronGeometry(R, 1), new MeshStandardMaterial({ roughness: 0.35, metalness: 0 }), N)
  ballMesh.instanceMatrix.setUsage(DynamicDrawUsage)
  ballMesh.castShadow = false
  ballMesh.frustumCulled = false // instances span the pit, not the geometry's own bounds
  ballMesh.receiveShadow = true
  scene.add(ballMesh)
  const COLS = ['#ff4f6d', '#ffd84a', '#4fb4ff', '#7cff6b', '#c77dff', '#ff9a3a']
  const balls = []
  const c = new Color()
  for (let i = 0; i < N; i++) {
    const x = P.x0 + 0.9 + Math.random() * (P.x1 - P.x0 - 1.5)
    const z = P.z0 + 0.5 + Math.random() * (P.z1 - P.z0 - 1.5)
    const y = 0.4 + (i / N) * 3
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinearDamping(0.6).setAngularDamping(0.8).setCanSleep(true))
    world.createCollider(RAPIER.ColliderDesc.ball(R).setDensity(0.15).setFriction(0.4).setRestitution(0.45), body)
    balls.push(body)
    ballMesh.setColorAt(i, c.set(COLS[i % COLS.length]))
  }
  ballMesh.instanceColor.needsUpdate = true
  // the ducky
  const duck = new Group()
  const duckMat = new MeshStandardMaterial({ color: '#ffd400', roughness: 0.3 })
  const db = new Mesh(new SphereGeometry(0.32, 16, 12).scale(1.2, 0.85, 1), duckMat)
  const dh = new Mesh(new SphereGeometry(0.2, 14, 10), duckMat)
  dh.position.set(0, 0.32, 0.22)
  const beak = new Mesh(new BoxGeometry(0.16, 0.06, 0.14), new MeshStandardMaterial({ color: '#ff7a1a' }))
  beak.position.set(0, 0.3, 0.42)
  duck.add(db, dh, beak)
  for (const s of [-1, 1]) {
    const eye = new Mesh(new SphereGeometry(0.035, 8, 6), new MeshStandardMaterial({ color: '#111' }))
    eye.position.set(s * 0.09, 0.38, 0.38)
    duck.add(eye)
  }
  duck.traverse((o) => (o.castShadow = true))
  scene.add(duck)
  let duckBody = null
  function placeDuck() {
    if (duckBody) world.removeRigidBody(duckBody)
    const x = P.x0 + 2 + Math.random() * (P.x1 - P.x0 - 3.5)
    const z = P.z0 + 1.5 + Math.random() * (P.z1 - P.z0 - 3)
    duckBody = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, 1.5, z).setLinearDamping(0.6).setAngularDamping(1.2))
    world.createCollider(RAPIER.ColliderDesc.ball(0.32).setDensity(0.2).setRestitution(0.3), duckBody)
    duck.visible = true
  }
  placeDuck()
  let duckCool = 0

  // --- Trampoline mats ------------------------------------------------------------------------------
  const mats = HOME.trampolines.map((t, i) => {
    addFixed(RAPIER.ColliderDesc.cylinder(TR.h / 2, TR.r), { x: t.x, y: TR.h / 2, z: t.z })
    const m = new Mesh(new SphereGeometry(TR.r * 0.96, 28, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.02, 1), new MeshStandardMaterial({ color: ['#2a2a3a', '#3a1a5a', '#1a3a5a'][i % 3], roughness: 0.6 }))
    m.position.set(t.x, TR.h - 0.01, t.z)
    m.receiveShadow = true
    scene.add(m)
    // a bright star in the middle of each mat
    const star = new Mesh(new SphereGeometry(0.4, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.02, 1), new MeshStandardMaterial({ color: '#ffd84a', emissive: '#ffb000', emissiveIntensity: 0.4 }))
    star.position.y = 0.002
    m.add(star)
    return { ...t, mesh: m, dip: 0, dipV: 0 }
  })
  const bounce = { combo: 0, last: -9, rewarded: 0 }

  // --- Blocks ----------------------------------------------------------------------------------------
  const blockSize = 0.62
  const blocks = []
  const blockHome = []
  {
    const cols = ['#ff4f6d', '#ffd84a', '#4fb4ff', '#7cff6b', '#c77dff', '#ff9a3a']
    const geo = rbox(blockSize, blockSize, blockSize, 0.08, 2)
    const B = HOME.blocks
    for (let i = 0; i < B.n; i++) {
      const tower = Math.floor(i / 6)
      const lvl = i % 6
      const x = B.x + (tower - 1) * 1.6
      const z = B.z + (tower % 2) * 0.5
      const y = blockSize / 2 + lvl * blockSize + 0.01
      const mesh = new Mesh(geo, new MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.55 }))
      mesh.castShadow = true
      mesh.receiveShadow = true
      scene.add(mesh)
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinearDamping(0.2).setAngularDamping(0.4).setCanSleep(true))
      world.createCollider(RAPIER.ColliderDesc.cuboid(blockSize / 2, blockSize / 2, blockSize / 2).setDensity(0.25).setFriction(0.7).setRestitution(0.2), body)
      blocks.push({ mesh, body, prevV: 0, clackCool: 0 })
      blockHome.push({ x, y, z })
    }
  }
  const tower = { fallCool: 0, idle: 0, fallen: false }

  // --- Plushies + beach balls --------------------------------------------------------------------------
  const toys = HOME.plush.map((p) => {
    const g = new Group()
    let r = 0.42
    if (p.kind === 'ball') {
      r = 0.5
      const cols = ['#ff4f6d', '#ffffff', '#4fb4ff', '#ffd84a']
      for (let k = 0; k < 4; k++) {
        const seg = new Mesh(new SphereGeometry(r, 16, 12, (k * Math.PI) / 2, Math.PI / 2), new MeshStandardMaterial({ color: cols[k], roughness: 0.3 }))
        seg.castShadow = true
        g.add(seg)
      }
    } else {
      const col = p.kind === 'bear' ? '#c98a4a' : '#ffd0e4'
      const m = new MeshStandardMaterial({ color: col, roughness: 0.95 })
      const body = new Mesh(new SphereGeometry(0.36, 14, 10).scale(1, 1.05, 0.9), m)
      const head = new Mesh(new SphereGeometry(0.26, 14, 10), m)
      head.position.y = 0.46
      g.add(body, head)
      if (p.kind === 'bear') {
        for (const s of [-1, 1]) {
          const ear = new Mesh(new SphereGeometry(0.09, 10, 8), m)
          ear.position.set(s * 0.18, 0.66, 0)
          g.add(ear)
        }
      } else {
        for (const s of [-1, 1]) {
          const ear = new Mesh(new SphereGeometry(0.07, 10, 8).scale(0.8, 3, 0.6), m)
          ear.position.set(s * 0.1, 0.8, 0)
          g.add(ear)
        }
      }
      const nose = new Mesh(new SphereGeometry(0.05, 8, 6), new MeshStandardMaterial({ color: '#3a2015' }))
      nose.position.set(0, 0.44, 0.25)
      g.add(nose)
      for (const s of [-1, 1]) {
        const eye = new Mesh(new SphereGeometry(0.035, 8, 6), new MeshStandardMaterial({ color: '#111' }))
        eye.position.set(s * 0.09, 0.52, 0.22)
        g.add(eye)
      }
      g.traverse((o) => (o.castShadow = true))
    }
    scene.add(g)
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, 1, p.z).setLinearDamping(0.3).setAngularDamping(0.6))
    world.createCollider(RAPIER.ColliderDesc.ball(r).setDensity(p.kind === 'ball' ? 0.05 : 0.2).setFriction(0.6).setRestitution(p.kind === 'ball' ? 0.75 : 0.25), body)
    return { ...p, mesh: g, body, r, prevV: 0, squeakCool: 0 }
  })
  let held = null

  // --- Slide ride ---------------------------------------------------------------------------------------
  const ride = { on: false, t: 0, dur: 1.35, cool: 0 }
  const S = home.slide

  // --- Dive / splash ------------------------------------------------------------------------------------
  const dive = { wasAir: false, peakY: 0, cool: 0 }
  const tmpV = new Vector3()
  const m4 = new Matrix4()
  const q4 = new Quaternion()
  const one = new Vector3(1, 1, 1)
  const dummy = new Object3D()
  let wadeIn = 0

  function splash(x, z, power = 1) {
    sfx('pitSplash', { vol: 0.35 + power * 0.25 })
    ctx.shake(0.12 * power, 0.3)
    for (const b of balls) {
      const t = b.translation()
      const d = Math.hypot(t.x - x, t.z - z)
      if (d > 2.6) continue
      const k = (1 - d / 2.6) * power
      b.wakeUp()
      b.applyImpulse({ x: (t.x - x) * 0.25 * k, y: (1.4 + Math.random()) * k * 0.45, z: (t.z - z) * 0.25 * k }, true)
    }
    fx.confetti(x, 0.8, z, Math.round(20 * power))
    if (dive.cool <= 0) {
      dive.cool = 6
      ctx.earn(ROUND.coins.pitDive, { x, y: 1.5, z })
    }
  }

  function startRide() {
    ride.on = true
    ride.t = 0
    player.frozen = true
    sfx('slide', { dur: ride.dur + 0.2 })
    sfx('giggle', { vol: 0.2, pitch: 1.2 })
  }

  function pickUp(toy) {
    held = toy
    toy.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true)
    sfx('pickup')
    sfx('squeak', { vol: 0.25 })
  }
  function throwHeld() {
    const toy = held
    held = null
    toy.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true)
    const f = player.facing
    const sp = toy.kind === 'ball' ? 11 : 9
    toy.body.setLinvel({ x: Math.sin(f) * sp + player.velocity.x * 0.5, y: 5.5, z: Math.cos(f) * sp + player.velocity.z * 0.5 }, true)
    toy.body.setAngvel({ x: Math.random() * 8 - 4, y: Math.random() * 8 - 4, z: Math.random() * 8 - 4 }, true)
    sfx('throw')
    ctx.pose.squash = 0.9
  }

  function nearestToy() {
    const q = player.renderPosition
    let best = null
    let bd = 1.9
    for (const t of toys) {
      const p = t.body.translation()
      const d = Math.hypot(p.x - q.x, p.z - q.z)
      if (d < bd && Math.abs(p.y - q.y) < 1.6) {
        bd = d
        best = t
      }
    }
    return best
  }

  return {
    inPit,
    get riding() {
      return ride.on
    },
    get holding() {
      return !!held
    },
    prompt() {
      if (ride.on) return null
      if (held) return { icon: '🎯', text: 'Throw!', color: '#ff9a3a', onTap: throwHeld, pri: 4 }
      const t = nearestToy()
      if (t) return { icon: t.kind === 'ball' ? '⚽' : '🧸', text: t.kind === 'ball' ? 'Pick up ball' : 'Pick up teddy', color: '#c77dff', onTap: () => pickUp(t), pri: 2 }
      return null
    },
    // physics + effects; `active` = you're in the playroom (cheaper when you're not)
    update(dt, t, active) {
      const q = player.renderPosition
      // balls -> instances (always: other kids may stir them... only when near to save time)
      const near = active || Math.hypot(q.x - (P.x0 + P.x1) / 2, q.z - (P.z0 + P.z1) / 2) < 30
      if (near) {
        for (let i = 0; i < balls.length; i++) {
          const b = balls[i]
          const p = b.translation()
          // a ball that escaped the pit goes back in
          if (p.y < -2 || p.x < P.x0 - 4 || p.z > P.z1 + 4) {
            b.setTranslation({ x: P.x0 + 2 + Math.random() * 6, y: 2.5, z: P.z0 + 2 + Math.random() * 6 }, true)
            b.setLinvel({ x: 0, y: 0, z: 0 }, true)
          }
          const r = b.rotation()
          m4.compose(tmpV.set(p.x, p.y, p.z), q4.set(r.x, r.y, r.z, r.w), one)
          ballMesh.setMatrixAt(i, m4)
        }
        ballMesh.instanceMatrix.needsUpdate = true
      }
      // the ducky
      if (duck.visible && duckBody) {
        const p = duckBody.translation()
        const r = duckBody.rotation()
        duck.position.set(p.x, p.y - 0.15, p.z)
        duck.quaternion.set(r.x, r.y, r.z, r.w)
        duckCool -= dt
        if (duckCool <= 0 && Math.hypot(p.x - q.x, p.z - q.z) < 1.2 && Math.abs(p.y - q.y) < 1.6) {
          duckCool = 1
          sfx('quack')
          hud.big('🦆 RUBBER DUCKY!', 'gold', 1.4)
          fx.sparkle(p.x, p.y + 0.5, p.z, { count: 30, color: '#ffe066', speed: 4, up: 4 })
          ctx.earn(ROUND.coins.ducky, { x: p.x, y: p.y + 1, z: p.z })
          duck.visible = false
          world.removeRigidBody(duckBody)
          duckBody = null
          setTimeout(placeDuck, 20000)
        }
      }

      // --- the slide ride ---
      ride.cool = Math.max(0, ride.cool - dt)
      if (!ride.on && ride.cool <= 0 && !player.frozen && q.y > S.top - 0.5 && q.x > S.x + 0.6 && Math.abs(q.z - S.z) < 1.1) startRide()
      if (ride.on) {
        ride.t += dt
        const k = Math.min(1, ride.t / ride.dur)
        const e = k * k // accelerating
        const at = S.at(e)
        ctx.pose.body = { x: at.x, y: at.y + 0.05, z: at.z, yaw: Math.PI / 2, rx: 0 }
        ctx.pose.overlay = { ...SIT, ArmL1: { x: -2.6, z: 0.4 }, ArmR1: { x: -2.6, z: -0.4 } }
        ctx.pose.weight = 1
        ctx.fovKick = 10 * k
        if (Math.random() < dt * 30) fx.trail(at.x - 0.3, at.y + 0.4, at.z + (Math.random() - 0.5) * 0.6, { glow: true, color: COLS[Math.floor(Math.random() * COLS.length)], size: 0.18, size1: 0.02, life: 0.7, vy: 0.4, alpha: 1, grav: 0 })
        // side-on camera that tracks you down the chute
        ctx.cam.shot(tmpV.set(at.x - 1.5, at.y + 1.8, S.z + 6), new Vector3(at.x + 0.8, at.y + 0.6, S.z), 58, ride.t < 0.05 ? 0 : 6)
        player.renderPosition.x = at.x
        player.renderPosition.y = at.y
        player.renderPosition.z = at.z
        if (k >= 1) {
          ride.on = false
          ride.cool = 1.5
          resetPlayer({ x: S.end.x + 0.6, y: at.y + 0.2, z: S.z }, Math.PI / 2)
          syncYawToPlayer()
          player.frozen = false
          player.velocity.x = 6
          player.velocity.y = 4.5
          dive.wasAir = true
          dive.peakY = at.y + 1.6
          ctx.earn(ROUND.coins.slide, { x: at.x, y: at.y + 1.5, z: at.z })
        }
      }

      // --- landing in the pit (dive) ---
      dive.cool = Math.max(0, dive.cool - dt)
      if (!player.grounded) {
        if (!dive.wasAir) dive.peakY = player.position.y
        dive.wasAir = true
        dive.peakY = Math.max(dive.peakY, player.position.y)
      } else if (dive.wasAir) {
        dive.wasAir = false
        const drop = dive.peakY - player.position.y
        if (inPit(player.position.x, player.position.z) && drop > 0.6) splash(player.position.x, player.position.z, Math.min(1.4, 0.5 + drop * 0.35))
      }
      // wading
      if (inPit(q.x, q.z) && Math.hypot(player.velocity.x, player.velocity.z) > 1.5) {
        wadeIn -= dt
        if (wadeIn <= 0) {
          wadeIn = 0.12
          sfx('ballPop', { vol: 0.12, pitch: 0.8 + Math.random() * 0.6 })
        }
      }

      // --- trampolines ---
      for (const m of mats) {
        const d = Math.hypot(player.position.x - m.x, player.position.z - m.z)
        if (player.grounded && d < TR.r - 0.2 && player.position.y > TR.h - 0.25 && player.position.y < TR.h + 0.4 && player.velocity.y <= 0.5) {
          const fresh = t - bounce.last < 1.6
          bounce.combo = fresh ? Math.min(TR.comboMax, bounce.combo + 1) : 1
          bounce.last = t
          player.velocity.y = TR.launch * (1 + (bounce.combo - 1) * 0.09)
          m.dipV = -3.2
          ctx.pose.squash = 0.72
          sfx('boing', { pitch: 0.9 + bounce.combo * 0.12 })
          fx.puff(m.x, TR.h + 0.05, m.z, { count: 10, color: '#ffffff', size: 0.25, grow: 2, spread: 1, up: 0.2, speed: 2.5, alpha: 0.4, life: 0.5 })
          fx.sparkle(player.position.x, TR.h + 0.3, player.position.z, { count: 6 + bounce.combo * 3, color: COLS[bounce.combo % COLS.length], speed: 3, up: 3 })
          if (bounce.combo >= 3) hud.big(`BOUNCE x${bounce.combo}!`, bounce.combo >= 5 ? 'gold' : 'pink', 0.9)
          if (bounce.combo === 5 && t - bounce.rewarded > 20) {
            bounce.rewarded = t
            ctx.earn(ROUND.coins.bounceCombo, { x: m.x, y: 3, z: m.z })
            sfx('jingle')
          }
        }
        // mat spring
        m.dipV += (-m.dip * 120 - m.dipV * 9) * dt
        m.dip += m.dipV * dt
        m.mesh.position.y = TR.h - 0.01 + m.dip * 0.12
        m.mesh.scale.y = 1 + Math.max(0, -m.dip) * 6
      }

      // --- blocks: draw, clack on impacts, tower falls, re-stack when left alone ---
      let moving = 0
      for (const b of blocks) {
        const p = b.body.translation()
        const r = b.body.rotation()
        b.mesh.position.set(p.x, p.y, p.z)
        b.mesh.quaternion.set(r.x, r.y, r.z, r.w)
        const v = b.body.linvel()
        const sp = Math.hypot(v.x, v.y, v.z)
        if (sp > 0.6) moving++
        b.clackCool -= dt
        if (b.prevV - sp > 2.2 && b.clackCool <= 0 && Math.hypot(p.x - q.x, p.z - q.z) < 25) {
          b.clackCool = 0.15
          sfx('blockClack', { vol: Math.min(0.4, (b.prevV - sp) * 0.08) })
        }
        b.prevV = sp
      }
      tower.fallCool = Math.max(0, tower.fallCool - dt)
      if (moving >= 7 && tower.fallCool <= 0) {
        tower.fallCool = 25
        tower.fallen = true
        sfx('towerFall')
        hud.big('TIMBER! 🧱', 'pink', 1.2)
        const b = HOME.blocks
        ctx.earn(ROUND.coins.tower, { x: b.x, y: 2.5, z: b.z })
        ctx.shake(0.06, 0.25)
      }
      if (tower.fallen) {
        const near2 = Math.hypot(q.x - HOME.blocks.x, q.z - HOME.blocks.z) < 6
        tower.idle = moving || near2 ? 0 : tower.idle + dt
        if (tower.idle > 10) {
          tower.fallen = false
          tower.idle = 0
          blocks.forEach((b, i) => {
            const h = blockHome[i]
            fx.puff(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, { count: 3, color: '#ffffff', size: 0.25, alpha: 0.4 })
            b.body.setTranslation(h, true)
            b.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
            b.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
            b.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
            fx.sparkle(h.x, h.y, h.z, { count: 2, color: '#ffffff', speed: 1, up: 1 })
          })
        }
      }

      // --- toys ---
      for (const toy of toys) {
        if (toy === held) {
          const f = player.facing
          const hx = q.x + Math.sin(f) * 0.25
          const hz = q.z + Math.cos(f) * 0.25
          toy.body.setNextKinematicTranslation({ x: hx, y: q.y + 2.25 + toy.r * 0.6, z: hz })
          ctx.pose.overlay = { ArmL1: { x: -2.9, z: 0.25 }, ArmR1: { x: -2.9, z: -0.25 } }
          ctx.pose.weight = 1
        }
        const p = toy.body.translation()
        const r = toy.body.rotation()
        toy.mesh.position.set(p.x, p.y - (toy.kind === 'ball' ? 0 : 0.25), p.z)
        toy.mesh.quaternion.set(r.x, r.y, r.z, r.w)
        if (p.y < -2) {
          toy.body.setTranslation({ x: toy.x, y: 1.5, z: toy.z }, true)
          toy.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
        }
        const v = toy.body.linvel()
        const sp = Math.hypot(v.x, v.y, v.z)
        toy.squeakCool -= dt
        if (toy.prevV - sp > 3 && toy.squeakCool <= 0 && toy !== held) {
          toy.squeakCool = 0.3
          sfx(toy.kind === 'ball' ? 'ballPop' : 'squeak', { vol: 0.3, pitch: toy.kind === 'ball' ? 0.6 : 1 })
          fx.puff(p.x, p.y - toy.r * 0.8, p.z, { count: 3, color: '#ffffff', size: 0.2, alpha: 0.3 })
        }
        toy.prevV = sp
      }
      void dummy
    },
  }
}
