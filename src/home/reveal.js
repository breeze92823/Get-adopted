// The curtain reveal: the moment the whole round builds up to.
//   walk-on  - you step into the spotlight on the stage (auto-walk to the mark, facing the curtain)
//   dim      - house lights go down, the music drops to a held pad, Ms. Hattie announces you
//   build    - drumroll speeding up; the curtain shivers harder and harder; light leaks under its hem
//              in the RARITY colour (white / blue / purple / gold / glitchy rainbow), pulsing faster
//              (epic+: lightning flicker; secret: everything glitches and goes black first)
//   drop     - CURTAIN UP: cymbal, confetti cannons, flash, camera zoom punch + shake, a hit-stop and a
//              bass drop for epic+, a rarity sunburst behind the family, themed particle bursts; the
//              family hops + poses + says their line; the fanfare for that rarity
//   card     - the reveal card (NEW! stamp for a first), coins fly in
//   hug      - the family walks down to you; hugs, hearts; then they follow you everywhere
// The family is decided by the server (`onStage` -> `adopted`), or locally offline (weighted RARITY,
// x GOLDEN_LUCK on rare+ after a golden pancake).
import { AdditiveBlending, CanvasTexture, Color, CylinderGeometry, DoubleSide, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SpotLight, SRGBColorSpace, Vector3 } from 'three'
import { sfx, setMusicLevel } from '../audio.js'
import { CLUE_LUCK, FAMILIES, GOLDEN_LUCK, HOME, MANNERS, RARITY, ROUND } from '../config.js'
import { player, resetPlayer } from '../player.js'
import { syncYawToPlayer } from '../camera.js'

const ST = HOME.stage
const TIERS = ['common', 'rare', 'epic', 'legendary', 'secret']
const ease = (t) => t * t * (3 - 2 * t)
const clamp01 = (t) => Math.max(0, Math.min(1, t))
const HUG = { ArmL1: { x: -1.5, z: 0.5 }, ArmR1: { x: -1.5, z: -0.5 }, ArmL2: { x: -0.9 }, ArmR2: { x: -0.9 } }
const CHEER = { ArmL1: { x: -2.9, z: 0.4 }, ArmR1: { x: -2.9, z: -0.4 } }

// Offline roll (the backend uses the same weights).
export function rollFamily(golden, perfectManners = false, clueFams = {}) {
  const list = FAMILIES.map((f) => {
    let w = RARITY[f.rarity].weight
    if (golden && f.rarity !== 'common') w *= GOLDEN_LUCK
    if (perfectManners && f.rarity !== 'common') w *= MANNERS.perfectLuck
    if (clueFams[f.id]) w *= CLUE_LUCK
    if (f.id === 'ghosts' && golden) w *= 3
    return [f, w]
  })
  const total = list.reduce((s, [, w]) => s + w, 0)
  let r = Math.random() * total
  for (const [f, w] of list) if ((r -= w) <= 0) return f.id
  return list[0][0].id
}

function paintVelvet() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 16
  const x = c.getContext('2d')
  for (let i = 0; i < 256; i++) {
    const k = 0.62 + 0.38 * Math.pow(Math.sin((i / 256) * Math.PI * 24), 2)
    x.fillStyle = `rgb(${Math.round(190 * k)},${Math.round(22 * k)},${Math.round(46 * k)})`
    x.fillRect(i, 0, 1, 16)
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}
function paintBurst() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')
  x.translate(128, 128)
  for (let i = 0; i < 16; i++) {
    x.rotate((Math.PI * 2) / 16)
    const g = x.createLinearGradient(0, 0, 128, 0)
    g.addColorStop(0, 'rgba(255,255,255,0.9)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g
    x.beginPath()
    x.moveTo(0, 0)
    x.lineTo(128, -14)
    x.lineTo(128, 14)
    x.fill()
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

export function createReveal(ctx) {
  const { scene, hud, fx, people, music, lighting, net } = ctx
  const cx = (ST.curtainX0 + ST.curtainX1) / 2
  const cw = ST.curtainX1 - ST.curtainX0

  // --- The curtain: pleated velvet that shivers (vertex wave) and gathers up from the bottom ------------
  const uni = { uTime: { value: 0 }, uWave: { value: 0.02 } }
  const geo = new PlaneGeometry(cw + 0.4, ST.curtainH, 120, 10)
  {
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin((pos.getX(i) / (cw + 0.4)) * Math.PI * 48) * 0.12)
    geo.translate(0, -ST.curtainH / 2, 0) // pivot at the top
    geo.computeVertexNormals()
  }
  const velvet = new MeshStandardMaterial({ map: paintVelvet(), roughness: 0.85, side: DoubleSide })
  velvet.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uni.uTime
    sh.uniforms.uWave = uni.uWave
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uWave;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat hang = clamp(-position.y / 5.0, 0.0, 1.0);\ntransformed.z += sin(position.x * 1.7 + uTime * 5.0) * uWave * hang + sin(position.x * 4.3 - uTime * 9.0) * uWave * 0.4 * hang;\ntransformed.x += sin(position.y * 2.0 + uTime * 3.0) * uWave * 0.5 * hang;')
  }
  const curtain = new Mesh(geo, velvet)
  curtain.position.set(cx, ST.h + ST.curtainH, ST.curtainZ)
  curtain.castShadow = true
  scene.add(curtain)
  // gold fringe along the hem (follows the bottom)
  const fringe = new Mesh(new PlaneGeometry(cw + 0.4, 0.22), new MeshStandardMaterial({ color: '#ffcf3a', metalness: 0.5, roughness: 0.35, side: DoubleSide }))
  scene.add(fringe)
  // light leaking under the hem (rarity colour)
  const leakMat = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })
  const leak = new Mesh(new PlaneGeometry(cw, 1.4), leakMat)
  leak.rotation.x = -Math.PI / 2
  leak.position.set(cx, ST.h + 0.03, ST.curtainZ + 0.75)
  scene.add(leak)
  // the sunburst behind the family
  const burst = new Mesh(new PlaneGeometry(9, 9), new MeshBasicMaterial({ map: paintBurst(), color: '#ffffff', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }))
  burst.position.set(cx, ST.h + 2.6, ST.familyZ - 1.2)
  scene.add(burst)
  // spotlight on the mark (a real light + a visible beam)
  const spot = new SpotLight('#fff4d0', 0, 26, 0.32, 0.5, 1.2)
  spot.position.set(ST.mark.x, HOME.wallH - 0.6, ST.mark.z + 6)
  spot.target.position.set(ST.mark.x, ST.h, ST.mark.z)
  scene.add(spot, spot.target)
  const beamMat = new MeshBasicMaterial({ color: '#fff4d0', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })
  const beam = new Mesh(new CylinderGeometry(0.15, 1.3, 1, 24, 1, true), beamMat)
  scene.add(beam)
  function aimBeam(fromV, toV) {
    const mid = fromV.clone().add(toV).multiplyScalar(0.5)
    beam.position.copy(mid)
    beam.scale.set(1, fromV.distanceTo(toV), 1)
    beam.lookAt(toV)
    beam.rotateX(-Math.PI / 2)
  }
  const spotFrom = new Vector3(ST.mark.x, HOME.wallH - 0.6, ST.mark.z + 6)
  aimBeam(spotFrom, new Vector3(ST.mark.x, ST.h, ST.mark.z))
  // the announcer: Ms. Hattie walks over? (she is on her rounds) -> a host NPC stands at stage left
  const host = ctx.crowd.add({ x: ST.curtainX0 + 0.8, y: ST.h, z: ST.z1 - 1.2, yaw: 0.6, name: 'Mr. Bumble (host)', scale: 1.22, shirt: '#d6283a', pants: '#1b1b24', skin: '#e1b088', hair: '#cfcfd8', hat: true, hatColor: '#1b1b24', bag: false, pack: false })

  let st = null
  const camPos = new Vector3()
  const camLook = new Vector3()
  const c = new Color()

  function once(id, t, fn) {
    if (st.t >= t && !st.cues.has(id)) {
      st.cues.add(id)
      fn()
    }
  }

  function begin(onDone) {
    st = { t: 0, phase: 'walk', cues: new Set(), fam: null, tier: 0, family: null, onDone, waitFor: 0, cardShown: false, hug: 0 }
    player.auto = { x: ST.mark.x, z: ST.mark.z, speed: 4, face: Math.PI }
    hud.letterbox(true)
    hud.action(null)
    music.setMix('stage')
    if (!net.sendHome('onStage', { golden: ctx.golden() })) setTimeout(() => decide(ctx.fallbackFamily()), 400)
  }
  // the family is known (server `adopted` for you, or the offline roll)
  function decide(famId) {
    if (!st || st.fam) return
    st.fam = FAMILIES.find((f) => f.id === famId) ?? FAMILIES[0]
    st.tier = TIERS.indexOf(st.fam.rarity)
    // the family waits behind the curtain, facing the audience
    st.family = people.spawnFamily(st.fam.id, cx, ST.familyZ, 0)
    for (const m of st.family.members) {
      m.npc.y = ST.h
      people.placeParts(m)
    }
  }

  function end() {
    const s = st
    st = null
    lighting.setDim(1)
    setMusicLevel(1, 1)
    hud.letterbox(false)
    ctx.cam.release()
    spot.intensity = 0
    beamMat.opacity = 0
    leakMat.opacity = 0
    burst.material.opacity = 0
    for (const m of s.family.members) m.follow = true
    people.adoptFamily(s.family)
    curtainTarget = 0
    s.onDone?.(s.fam)
  }
  let curtainUp = 0 // 0 down .. 1 up (drawn)
  let curtainTarget = 0

  return {
    get active() {
      return !!st
    },
    begin,
    // server `adopted` for this client
    onAdopted(famId, by = null) {
      decide(famId)
      if (st) st.by = by
    },
    // another kid's family seen from the hall
    showOther(famId) {
      const f = people.spawnFamily(famId, cx, ST.mark.z - 0.2, 0)
      for (const m of f.members) {
        m.npc.y = ST.h
        m.npc.scare = 1.4
      }
      people.show(f, 12)
      const fam = FAMILIES.find((q) => q.id === famId)
      fx.confetti(cx, ST.h + 2, ST.mark.z, 50)
      fx.sparkle(cx, ST.h + 2, ST.mark.z, { count: 30, color: fam?.fx[0] ?? '#ffffff', speed: 5, up: 5 })
      sfx('cheer', { vol: 0.2 })
    },
    update(dt, t) {
      // the curtain (also between reveals: it falls back down, swaying)
      uni.uTime.value = t
      const k = curtainUp
      curtainUp += (curtainTarget - curtainUp) * Math.min(1, dt * (curtainTarget > curtainUp ? 7 : 1.2))
      const gather = 1 - ease(clamp01(k)) * 0.93
      curtain.scale.y = gather
      fringe.position.set(cx, ST.h + ST.curtainH - ST.curtainH * gather + 0.05, ST.curtainZ + 0.14)
      if (!st) {
        uni.uWave.value += (0.03 - uni.uWave.value) * Math.min(1, dt * 2)
        host.mode = 'idle'
        return
      }
      st.t += dt
      const T = st.t
      const R = st.fam ? RARITY[st.fam.rarity] : RARITY.common

      // --- walk on: wait until you stand on the mark ---
      if (st.phase === 'walk') {
        const d = Math.hypot(player.position.x - ST.mark.x, player.position.z - ST.mark.z)
        camPos.set(ST.mark.x - 6, ST.h + 3.6, ST.mark.z + 9)
        camLook.set(ST.mark.x, ST.h + 1.6, ST.mark.z - 2)
        ctx.cam.shot(camPos, camLook, 55, 2)
        if ((d < 0.25 && st.fam) || T > 6) {
          if (!st.fam) decide(ctx.fallbackFamily())
          player.auto = null
          resetPlayer({ x: ST.mark.x, y: ST.h + 0.05, z: ST.mark.z }, Math.PI)
          syncYawToPlayer()
          player.frozen = true
          st.phase = 'show'
          st.t = 0
        }
        return
      }

      // --- the show ---
      ctx.pose.overlay = null
      const tier = st.tier
      const BUILD = 3.4 + tier * 0.25
      const DROP = 1.4 + BUILD
      // lights + music
      const dim = T < 1 ? 1 - ease(T) * 0.72 : T < DROP ? 0.28 : Math.min(1, 0.28 + (T - DROP) * 0.4)
      lighting.setDim(dim)
      spot.intensity = (T < 0.8 ? ease(T / 0.8) : 1) * 28
      beamMat.opacity = (T < 0.8 ? ease(T / 0.8) : 1) * 0.16
      once('dim', 0, () => {
        sfx('spotlightOn')
        music.setMix('tension', 0.6)
        host.mode = 'point'
        people.say(host, `And now... the moment we've all been waiting for!`, 3)
      })
      once('roll', 1.4, () => {
        sfx('drumroll', { dur: BUILD })
        people.say(host, `${ctx.playerName()}, meet your NEW FAMILY...`, BUILD)
      })
      // build: curtain shivers, the leak pulses in the rarity colour
      if (T >= 1.4 && T < DROP) {
        const b = (T - 1.4) / BUILD
        uni.uWave.value = 0.04 + b * b * 0.45
        let col = R.glow
        if (tier >= 4) col = ['#ff4f6d', '#ffd84a', '#7cff6b', '#4fd6ff', '#c77dff'][Math.floor(T * 12) % 5]
        leakMat.color.set(col)
        const pulse = 0.5 + 0.5 * Math.sin(T * (6 + b * 22))
        leakMat.opacity = (0.15 + b * 0.6) * (0.5 + pulse * 0.5)
        if (tier >= 2 && Math.random() < dt * (2 + b * 8)) {
          leakMat.opacity = 1
          fx.sparkle(cx + (Math.random() - 0.5) * cw * 0.8, ST.h + 0.2, ST.curtainZ + 0.4, { count: 3, color: col, speed: 2, up: 2, size: 0.25 })
        }
        if (Math.random() < dt * (1 + b * 6)) fx.trail(cx + (Math.random() - 0.5) * cw * 0.9, ST.h + 0.1, ST.curtainZ + 0.3, { glow: true, color: col, size: 0.2, size1: 0.02, life: 1, vy: 1.2, alpha: 1, grav: 0 })
        camPos.set(ST.mark.x - 3.8 + b * 1.6, ST.h + 2.6 - b * 0.4, ST.mark.z + 6.5 - b * 2.2)
        camLook.set(cx, ST.h + 2.3, ST.curtainZ)
        ctx.cam.shot(camPos, camLook, 55 - b * 8, 2.5)
        if (tier >= 4) once('glitch', DROP - 0.6, () => {
          sfx('glitch')
          hud.flash('#000000', 0.6, 1)
          ctx.shake(0.1, 0.4)
        })
      }
      // DROP
      once('drop', DROP, () => {
        curtainTarget = 1
        sfx('curtainUp')
        sfx('cymbal')
        sfx('confettiPop')
        if (tier >= 2) {
          sfx('bassDrop')
          ctx.hitStop(0.12 + tier * 0.04)
        }
        setTimeout(() => sfx('fanfare', { tier }), 120)
        setTimeout(() => sfx('cheer', { vol: 0.35 }), 350)
        hud.flash(tier >= 1 ? R.glow : '#ffffff', 0.7, 0.8)
        ctx.shake(0.12 + tier * 0.05, 0.5)
        ctx.fovPunch = -10
        leakMat.opacity = 0
        uni.uWave.value = 0.25
        burst.material.color.set(R.glow)
        burst.material.opacity = tier >= 1 ? 0.85 : 0.45
        // confetti cannons from both sides + themed bursts at each family member
        for (const sx of [ST.curtainX0 - 0.6, ST.curtainX1 + 0.6]) {
          for (let i = 0; i < 4; i++) setTimeout(() => fx.confetti(sx, ST.h + 1, ST.mark.z - 1, 40), i * 90)
        }
        music.setMix('family', 1)
        for (const m of st.family.members) {
          m.npc.scare = 1.4
          m.npc.mode = 'hold'
          for (let i = 0; i < 3; i++) setTimeout(() => m.fam.fx.forEach((col) => fx.sparkle(m.npc.x, m.npc.y + 1.5, m.npc.z, { count: 14, color: col, speed: 5, up: 5, size: 0.35, life: 1.2 })), i * 260)
        }
        setTimeout(() => {
          if (!st) return
          const m = st.family.members[1]
          people.say(m.npc, st.fam.line, 3.5)
          sfx('voice', { kind: st.fam.voice, vol: 0.5 })
        }, 600)
        host.mode = 'wave'
      })
      if (T >= DROP) {
        const a = T - DROP
        burst.rotation.z += dt * 0.6
        burst.material.opacity = Math.max(0, burst.material.opacity - dt * 0.05)
        uni.uWave.value += (0.03 - uni.uWave.value) * Math.min(1, dt)
        // camera: from the punch-in on the family back to the two of you
        const fam0 = st.family.members[0].npc
        camPos.set(ST.mark.x + 2.6, ST.h + 2.2, ST.mark.z + 5.2)
        camLook.set(cx, ST.h + 1.7, (ST.mark.z + fam0.z) / 2)
        ctx.cam.shot(camPos, camLook, a < 0.5 ? 46 : 52, a < 0.1 ? 0 : 2.5)
        // you cheer!
        ctx.pose.overlay = CHEER
        ctx.pose.weight = clamp01(a * 3) * (st.hug > 0 ? 0 : 1)
        if (Math.random() < dt * 8) {
          const m = st.family.members[Math.floor(Math.random() * 2)]
          const col = m.fam.fx[Math.floor(Math.random() * m.fam.fx.length)]
          fx.trail(m.npc.x + (Math.random() - 0.5) * 2, m.npc.y + 3 + Math.random(), m.npc.z + Math.random(), { glow: true, color: col, size: 0.22, size1: 0.05, life: 1.6, vy: -1.2, alpha: 1, grav: 0.5 })
        }
        // the card
        once('card', DROP + 1.6, () => {
          const isNew = ctx.store.adopt(st.fam.id)
          hud.refreshFamilies()
          const at = { x: ST.mark.x, y: ST.h + 2, z: ST.mark.z }
          ctx.earn(ROUND.coins.adopted + (isNew ? ROUND.coins.newFamily : 0), at)
          st.cardShown = true
          ctx.snap(`Adopted by ${st.fam.name}! 🎉`, st.fam.id, 'adopted')
          hud.revealCard(st.fam, isNew, st.by, () => {
            if (st) st.hug = 0.01
          })
          setTimeout(() => {
            if (st && st.hug === 0) st.hug = 0.01 // nobody tapped: carry on
          }, 9000)
        })
        // the hug: they come down to you, arms out; hearts
        if (st.hug > 0) {
          st.hug += dt
          const hgt = st.hug
          ctx.pose.overlay = HUG
          ctx.pose.weight = clamp01(hgt * 2)
          st.family.members.forEach((m, i) => {
            const n = m.npc
            const tx = ST.mark.x + (i ? 0.75 : -0.75)
            const tz = ST.mark.z - 0.85
            const dx = tx - n.x
            const dz = tz - n.z
            const d = Math.hypot(dx, dz)
            if (d > 0.08) {
              const sp = Math.min(2.6, d * 3)
              n.x += (dx / d) * sp * dt
              n.z += (dz / d) * sp * dt
              n.speed = sp
              n.yaw = Math.atan2(dx, dz)
              n.mode = 'idle'
            } else {
              n.speed = 0
              n.yaw = Math.atan2(ST.mark.x - n.x, ST.mark.z - n.z)
              n.mode = 'type' // arms out: a hug
            }
            people.placeParts(m)
          })
          once('turn', DROP + 0.01, () => {})
          if (hgt > 1.2 && !st.cues.has('hearts')) {
            st.cues.add('hearts')
            sfx('heart')
            setTimeout(() => sfx('heart', { vol: 0.25 }), 400)
            for (let i = 0; i < 5; i++) setTimeout(() => fx.sparkle(ST.mark.x, ST.h + 2.2, ST.mark.z - 0.4, { count: 10, color: i % 2 ? '#ff5f8f' : '#ff9ad0', speed: 1.6, up: 2.4, grav: -0.5, size: 0.3, life: 1.6 }), i * 160)
            hud.big('💖 WELCOME HOME! 💖', 'pink', 2)
          }
          // turn you to face them once they arrive
          player.facing = Math.PI
          camPos.set(ST.mark.x + 3.2, ST.h + 2, ST.mark.z + 3.6)
          camLook.set(ST.mark.x, ST.h + 1.4, ST.mark.z - 0.5)
          ctx.cam.shot(camPos, camLook, 50, 2)
          if (hgt > 3.4) {
            player.frozen = false
            end()
          }
        }
      }
      void k
      void c
    },
  }
}
