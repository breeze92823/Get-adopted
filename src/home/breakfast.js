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
import { CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry, AdditiveBlending, Vector3 } from 'three'
import { sfx } from '../audio.js'
import { HOME, ROUND } from '../config.js'
import { player } from '../player.js'
import { seating, sit, lockSeat, standUp } from '../seating.js'
import { rbox } from '../detail.js'

const HOLD = { ArmL1: { x: -1.3, z: 0.22 }, ArmR1: { x: -1.3, z: -0.22 }, ArmL2: { x: -0.35 }, ArmR2: { x: -0.35 } }
const BITE = { ArmR1: { x: -2.35, z: -0.35 }, ArmR2: { x: -1.5 }, Neck1: { x: 0.18 } }

export function createBreakfast(ctx) {
  const { scene, hud, fx, home, people, net } = ctx
  const plateMat = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 })
  const cakeMat = new MeshStandardMaterial({ color: '#e7a85a', roughness: 0.6 })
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
  tray.add(plate)
  const cakes = []
  for (let i = 0; i < ROUND.pancakes; i++) {
    const m = new Mesh(new CylinderGeometry(0.2, 0.2, 0.055, 20), cakeMat)
    m.position.y = 0.09 + i * 0.058
    m.castShadow = true
    tray.add(m)
    cakes.push(m)
  }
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
  }
  const totalBites = ROUND.pancakes * ROUND.bitesPerPancake
  const tmp = new Vector3()
  const p = () => player.renderPosition

  function resetTray() {
    cakes.forEach((c, i) => {
      c.scale.set(1, 1, 1)
      c.visible = true
      c.material = cakeMat
      c.position.y = 0.09 + i * 0.058
    })
    goldMat.emissiveIntensity = 0
    butter.visible = true
    butter.position.set(0, 0.09 + ROUND.pancakes * 0.058, 0)
    syrup.scale.set(0.2, 1, 0.2)
    syrup.position.y = 0.09 + ROUND.pancakes * 0.058 - 0.02
    milkIn.scale.y = 1
    tray.scale.setScalar(1)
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
    for (const r of rings) r.visible = false
  }

  function bite() {
    if (st.mode !== 'eat') return
    const k = st.bites
    const ci = ROUND.pancakes - 1 - Math.floor(k / ROUND.bitesPerPancake) // top pancake first
    const inCake = (k % ROUND.bitesPerPancake) + 1
    const cake = cakes[ci]
    st.bites++
    st.biteT = 0.45
    const left = 1 - inCake / ROUND.bitesPerPancake
    const pitch = 0.85 + st.bites * 0.06
    const isGold = cake.material === goldMat
    sfx('bite', { pitch, vol: 0.45 })
    cake.position.y += 0.0
    if (left <= 0.001) {
      cake.visible = false
      if (ci > 0) sfx('uiPop', { pitch: 1 + (ROUND.pancakes - ci) * 0.15 })
    } else {
      cake.scale.set(0.45 + left * 0.55, 1, 0.45 + left * 0.55)
      cake.scale.y = 0.8 + left * 0.2
    }
    if (inCake === 1 && ci === ROUND.pancakes - 1) butter.visible = false
    cake.getWorldPosition(tmp)
    fx.puff(tmp.x, tmp.y + 0.05, tmp.z, { count: 4, color: isGold ? '#ffd84a' : '#d99a52', size: 0.06, grow: 1, spread: 0.12, up: 0.8, speed: 0.6, life: 0.6, alpha: 0.9, grav: 4 })
    if (isGold) fx.sparkle(tmp.x, tmp.y + 0.1, tmp.z, { count: 10, color: '#ffd84a', speed: 1.5, up: 1.5, grav: 3, size: 0.12 })
    milkIn.scale.y = Math.max(0.2, 1 - st.bites / totalBites)
    hud.meter(`${isGold ? '✨ ' : '🥞 '}${Math.round((st.bites / totalBites) * 100)}%`, st.bites / totalBites)
    ctx.shake(0.02, 0.08)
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

  function finish() {
    st.mode = 'done'
    st.t = 0
    hud.meter(null)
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
      hud.meter(null)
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
      if (st.mode === 'none' || st.mode === 'done') {
        if (st.mode === 'done') {
          st.t += dt
          if (st.t > 1.6 && st.t - dt <= 1.6) {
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
          hud.hint('Tap to take bites! 😋')
        }
        return
      }
      if (st.mode === 'eat') {
        // syrup spreading + steam, the bite arm, a cosy close-up
        syrup.scale.x = syrup.scale.z = Math.min(1, 0.2 + st.t * 0.9)
        if (Math.random() < dt * 3) fx.puff(st.to.x, st.to.y + 0.3, st.to.z, { count: 1, color: '#ffffff', size: 0.1, grow: 3, alpha: 0.25, up: 0.5, speed: 0.1, life: 1.4 })
        st.biteT = Math.max(0, (st.biteT ?? 0) - dt)
        const bk = st.biteT > 0 ? Math.sin((1 - st.biteT / 0.45) * Math.PI) : 0
        ctx.pose.overlay = bk > 0.01 ? BITE : null
        ctx.pose.weight = bk
        const s = st.seat
        const side = Math.sign(Math.sin(s.yaw)) || 1
        tmp.set(s.x + side * 1.9, 2.25, s.z + 1.7)
        ctx.cam.shot(tmp, new Vector3(s.table.x - side * 0.3, s.table.y + 0.15, s.z), 52, 2.5)
      }
    },
  }
}
