// Waking up in your dorm bed (the start of every round, ~7 s, Skip-able):
//   eyes shut, snoring, Zzz drifting up -> the morning bell + Miss Daisy's "Rise and shine!" ->
//   blink, blink, eyes open -> yawn + sit up under the quilt -> a big stretch (sparkles) -> hop out of
//   bed onto the rug (whoosh, landing puff, bed boing) -> GOOD MORNING! and the camera hands over.
// The avatar is posed through ctx.pose.body (lying -> sitting: rotated about the hips) + SIT overlay.
import { CanvasTexture, Mesh, MeshStandardMaterial, Sprite, SpriteMaterial, SRGBColorSpace, Vector3 } from 'three'
import { rbox } from '../detail.js'
import { sfx } from '../audio.js'
import { SIT, seatHip } from '../seating.js'
import { player, resetPlayer } from '../player.js'
import { syncYawToPlayer } from '../camera.js'
import { ROUND } from '../config.js'

const ease = (t) => t * t * (3 - 2 * t)
const clamp01 = (t) => Math.max(0, Math.min(1, t))
const STRETCH = { ArmL1: { x: -2.9, z: 0.3 }, ArmR1: { x: -2.9, z: -0.3 }, ArmL2: { x: -0.3 }, ArmR2: { x: -0.3 }, Spine1: { x: 0.15 }, Neck1: { x: 0.25 } }
const END = 7.6

function zSprite() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const x = c.getContext('2d')
  x.font = '700 52px Fredoka, Arial, sans-serif'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.lineWidth = 8
  x.strokeStyle = '#5a3aa8'
  x.strokeText('Z', 32, 34)
  x.fillStyle = '#ffffff'
  x.fillText('Z', 32, 34)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return new Sprite(new SpriteMaterial({ map: t, transparent: true, depthWrite: false }))
}

export function createWake(ctx) {
  const { scene, hud, fx, people, music } = ctx
  const zs = Array.from({ length: 3 }, () => {
    const s = zSprite()
    s.visible = false
    scene.add(s)
    return { s, t: 0 }
  })
  // the blanket over you while you sleep: thrown down to the foot of the bed as you sit up
  const blanket = new Mesh(rbox(1.5, 0.12, 1.55, 0.06, 2), new MeshStandardMaterial({ color: '#ff9ac0', roughness: 0.95 }))
  blanket.castShadow = true
  blanket.visible = false
  scene.add(blanket)
  let st = null // { bed, t, cues: Set, onDone }
  const look = new Vector3()
  const pos = new Vector3()

  // bed-local (lateral x, height y, along z: head -z / feet +z) -> world
  function bedWorld(bed, lx, ly, lz, out) {
    const c = Math.cos(bed.yaw)
    const s = Math.sin(bed.yaw)
    return out.set(bed.x + lx * c + lz * s, ly, bed.z - lx * s + lz * c)
  }

  function once(id, t, fn) {
    if (st.t >= t && !st.cues.has(id)) {
      st.cues.add(id)
      fn()
    }
  }

  function finish() {
    if (!st) return
    const { bed, onDone } = st
    st = null
    for (const z of zs) z.s.visible = false
    blanket.visible = false
    ctx.pose.body = null
    ctx.pose.overlay = null
    ctx.pose.weight = 0
    resetPlayer(bed.stand, bed.yaw)
    syncYawToPlayer()
    player.frozen = false
    hud.eyes(1)
    hud.letterbox(false)
    hud.action(null)
    ctx.cam.release()
    music.setMix('dorm')
    onDone?.()
  }

  return {
    get active() {
      return !!st
    },
    play(bed, onDone) {
      st = { bed, t: 0, cues: new Set(), onDone, zIn: 0 }
      player.frozen = true
      resetPlayer(bed.stand, bed.yaw)
      hud.eyes(0)
      hud.letterbox(true)
      music.setMix('wake', 0.3)
    },
    skip() {
      if (st) st.t = Math.max(st.t, END - 0.6)
    },
    update(dt) {
      if (!st) return
      st.t += dt
      const t = st.t
      const bed = st.bed
      const B = { top: bed.top }

      // --- Body pose: lying -> sitting up -> hop out -------------------------------------------
      const up = ease(clamp01((t - 4.3) / 1.1)) // 0 lying .. 1 sitting
      const theta = -Math.PI / 2 + up * (Math.PI / 2)
      const hipY = B.top + 0.17 - up * 0.09
      const hipZ = -0.05
      // origin = hip - Rx(theta)(0, seatHip, 0) in the bed frame
      let ox = 0
      let oy = hipY - seatHip * Math.cos(theta)
      let oz = hipZ - seatHip * Math.sin(theta)
      let rx = theta
      let overlay = SIT
      let weight = up
      const hop = clamp01((t - 6.5) / 0.6)
      if (t >= 6.5) {
        // hop off the foot of the bed in an arc to the stand point
        const from = bedWorld(bed, ox, oy, oz, new Vector3())
        const k = ease(hop)
        pos.lerpVectors(from, new Vector3(bed.stand.x, bed.stand.y, bed.stand.z), k)
        pos.y += Math.sin(hop * Math.PI) * 1.1
        ctx.pose.body = { x: pos.x, y: pos.y, z: pos.z, yaw: bed.yaw, rx: 0 }
        overlay = SIT
        weight = 1 - k
        rx = 0
      } else {
        bedWorld(bed, ox, oy, oz, pos)
        ctx.pose.body = { x: pos.x, y: pos.y, z: pos.z, yaw: bed.yaw, rx }
      }
      // the big stretch, layered on sitting
      const sk = clamp01((t - 5.4) / 0.35) * (1 - clamp01((t - 6.2) / 0.3))
      if (sk > 0 && t < 6.5) {
        ctx.pose.overlay = mixPose(SIT, STRETCH, sk)
        ctx.pose.weight = weight
      } else {
        ctx.pose.overlay = overlay
        ctx.pose.weight = weight
      }

      // --- Eyes (HUD eyelids): shut, then blink-blink-open -----------------------------------------
      let eye = 0
      if (t > 3.0) {
        const e = t - 3.0
        eye = e < 0.25 ? e / 0.25 * 0.35 : e < 0.45 ? 0.35 - ((e - 0.25) / 0.2) * 0.3 : e < 0.8 ? 0.05 + ((e - 0.45) / 0.35) * 0.6 : e < 0.95 ? 0.65 - ((e - 0.8) / 0.15) * 0.5 : Math.min(1, 0.15 + ((e - 0.95) / 0.4) * 0.85)
      }
      hud.eyes(eye)

      // --- Camera: over the pillow looking down at you, then easing back as you sit up -----------------
      const cam = bedWorld(bed, 1.6 - up * 0.2, B.top + 2.3 + up * 0.4, -0.2 + up * 2.4, new Vector3())
      bedWorld(bed, 0, B.top + 0.4 + up * 0.6, -0.4 + up * 0.5, look)
      if (t >= 6.5) {
        cam.set(bed.stand.x, 2.6, bed.stand.z)
        bedWorld(bed, 2.6, 3.2, 4.6, cam)
        look.set(pos.x, pos.y + 1, pos.z)
      }
      ctx.cam.shot(cam, look, 55, t < 0.05 ? 0 : 3)

      // --- Cues ---------------------------------------------------------------------------------
      once('snore1', 0.4, () => sfx('snore', { vol: 0.3 }))
      once('snore2', 1.9, () => sfx('snore', { vol: 0.28 }))
      once('bell', 2.6, () => {
        sfx('morningBell')
        people.daisyWake(bed, bedWorld(bed, -1.5, 0, 0.5, new Vector3()))
        people.say(people.staff.daisy, 'Rise and shine, sleepyhead! ☀️', 3.5)
      })
      once('yawn', 4.3, () => {
        sfx('yawn')
        sfx('blanket', { vol: 0.3 })
      })
      once('stretch', 5.4, () => {
        sfx('stretch')
        const p = bedWorld(bed, 0, B.top + 1.8, -0.05, new Vector3())
        fx.sparkle(p.x, p.y, p.z, { count: 18, color: '#fff3a0', speed: 2.5, up: 2, grav: 2 })
      })
      once('hop', 6.5, () => {
        sfx('whoosh', { vol: 0.25 })
        sfx('bedBoing', { vol: 0.3 })
      })
      once('land', 7.1, () => {
        sfx('land', { vol: 0.4 })
        fx.puff(bed.stand.x, 0.1, bed.stand.z, { count: 8, color: '#f6e6d0', size: 0.35, alpha: 0.35 })
        hud.big('GOOD MORNING! ☀️', 'gold', 1.8)
        sfx('jingle')
        ctx.earn(ROUND.coins.wake, { x: bed.stand.x, y: 1.6, z: bed.stand.z })
      })

      // Zzz while asleep
      if (t < 3.1) {
        st.zIn -= dt
        if (st.zIn <= 0) {
          st.zIn = 0.75
          const z = zs.find((q) => !q.s.visible)
          if (z) {
            z.t = 0
            z.s.visible = true
          }
        }
      }
      const head = bedWorld(bed, 0, B.top + 0.6, -1.0, new Vector3())
      for (const z of zs) {
        if (!z.s.visible) continue
        z.t += dt
        const k = z.t / 2.2
        z.s.position.set(head.x + Math.sin(z.t * 3) * 0.25, head.y + k * 1.4, head.z)
        const sc = 0.25 + k * 0.35
        z.s.scale.set(sc, sc, 1)
        z.s.material.opacity = Math.min(1, (1 - k) * 2)
        if (k >= 1 || t > 3.4) z.s.visible = false
      }

      if (t >= END) finish()
    },
  }
}

// Blend two overlay poses (bone -> {x,y,z}) by k.
function mixPose(a, b, k) {
  const out = {}
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const pa = a[key] ?? {}
    const pb = b[key] ?? {}
    const o = {}
    for (const ax of ['x', 'y', 'z']) if (pa[ax] !== undefined || pb[ax] !== undefined) o[ax] = (pa[ax] ?? 0) + ((pb[ax] ?? 0) - (pa[ax] ?? 0)) * k
    out[key] = o
  }
  return out
}
export { mixPose }
