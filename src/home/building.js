// The Children's Home (HOME in config): grass + garden outside, one open-topped building inside with
// five rooms off a corridor. Everything static is built from rounded parts + small canvas textures
// and baked per room (bake.js: one mesh per material), so the whole house is a few dozen draw calls.
// Walls, furniture and the stage are solid (Rapier fixed colliders); the toys that move live in
// playroom.js, the curtain + spotlights in reveal.js.
//
// Returns the interaction points the systems need: beds, bench seats, the breakfast counter, the
// playroom equipment, the stage mark, plus roomAt(x, z) for music / prompts and update() for the
// sunbeams and dust motes.
import { BoxGeometry, CanvasTexture, CircleGeometry, ExtrudeGeometry, Shape, ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SphereGeometry, SRGBColorSpace, TorusGeometry, AdditiveBlending } from 'three'
import { HOME } from '../config.js'
import { bake } from '../bake.js'
import { rbox, roundSlab, pole } from '../detail.js'
import { label, put, solidBox } from '../propkit.js'
import { RAPIER, addFixed } from '../physics.js'
import { mulberry32, paintGrass, paintPlanks, toTexture } from '../textures.js'

const TAU = Math.PI * 2
const H = HOME.wallH
const T = 0.2 // each room's own wall skin (a shared wall is two skins back to back)
const DOOR_H = 3.7

// --- Canvas painters ---------------------------------------------------------------------------------
function canvas(w, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}
const tex = (c, repeat = true) => {
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping
  return t
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16)
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)))
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`
}
// Wallpaper: soft stripes + a little motif (hearts / stars / dots / flowers) in rows.
function paintWallpaper(base, motif, seed) {
  const [c, x] = canvas(256)
  const r = mulberry32(seed)
  x.fillStyle = base
  x.fillRect(0, 0, 256, 256)
  x.fillStyle = shade(base, 1.04)
  for (let i = 0; i < 256; i += 64) x.fillRect(i, 0, 32, 256)
  x.fillStyle = shade(base, 0.9)
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = col * 64 + (row % 2 ? 48 : 16)
      const cy = row * 64 + 32
      x.save()
      x.translate(cx, cy)
      x.rotate((r() - 0.5) * 0.4)
      if (motif === 'heart') {
        x.beginPath()
        x.moveTo(0, 6)
        x.bezierCurveTo(-12, -4, -6, -12, 0, -5)
        x.bezierCurveTo(6, -12, 12, -4, 0, 6)
        x.fill()
      } else if (motif === 'star') {
        x.beginPath()
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * TAU - Math.PI / 2
          const rr = k % 2 ? 4 : 10
          x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
        }
        x.fill()
      } else if (motif === 'flower') {
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * TAU
          x.beginPath()
          x.arc(Math.cos(a) * 6, Math.sin(a) * 6, 5, 0, TAU)
          x.fill()
        }
      } else {
        x.beginPath()
        x.arc(0, 0, 6, 0, TAU)
        x.fill()
      }
      x.restore()
    }
  }
  return tex(c)
}
function paintSkyWindow() {
  const [c, x] = canvas(128, 160)
  const g = x.createLinearGradient(0, 0, 0, 160)
  g.addColorStop(0, '#6cc4ff')
  g.addColorStop(1, '#dff4ff')
  x.fillStyle = g
  x.fillRect(0, 0, 128, 160)
  x.fillStyle = 'rgba(255,255,255,0.9)'
  for (const [cx, cy, s] of [[34, 50, 1], [92, 96, 0.8]]) {
    for (const [dx, dy, rr] of [[0, 0, 14], [14, -6, 12], [26, 2, 11], [-12, 4, 10]]) {
      x.beginPath()
      x.arc(cx + dx * s, cy + dy * s, rr * s, 0, TAU)
      x.fill()
    }
  }
  // green hills
  x.fillStyle = '#7ad86a'
  x.beginPath()
  x.moveTo(0, 160)
  x.quadraticCurveTo(40, 118, 80, 140)
  x.quadraticCurveTo(110, 124, 128, 136)
  x.lineTo(128, 160)
  x.fill()
  return tex(c, false)
}
function paintChalkboard(lines, title) {
  const [c, x] = canvas(512, 320)
  x.fillStyle = '#7a4a24'
  x.fillRect(0, 0, 512, 320)
  x.fillStyle = '#23403a'
  x.fillRect(16, 16, 480, 288)
  x.fillStyle = '#ffffff'
  x.textAlign = 'center'
  x.font = '700 46px Fredoka, Arial, sans-serif'
  x.fillText(title, 256, 70)
  x.font = '600 30px Fredoka, Arial, sans-serif'
  lines.forEach((l, i) => {
    x.fillStyle = ['#ffd84a', '#ffb0c8', '#9ff0ff', '#b8ff9f'][i % 4]
    x.fillText(l, 256, 128 + i * 46)
  })
  return tex(c, false)
}
function paintPoster(kind) {
  const [c, x] = canvas(128, 160)
  x.fillStyle = '#fffaf0'
  x.fillRect(0, 0, 128, 160)
  if (kind === 'rainbow') {
    const cols = ['#ff4f6d', '#ffa53a', '#ffd84a', '#7cff6b', '#4fd6ff', '#a46bff']
    cols.forEach((col, i) => {
      x.strokeStyle = col
      x.lineWidth = 9
      x.beginPath()
      x.arc(64, 120, 54 - i * 9, Math.PI, 0)
      x.stroke()
    })
  } else if (kind === 'heart') {
    x.fillStyle = '#ff5f8f'
    x.beginPath()
    x.moveTo(64, 120)
    x.bezierCurveTo(10, 70, 30, 20, 64, 52)
    x.bezierCurveTo(98, 20, 118, 70, 64, 120)
    x.fill()
  } else if (kind === 'house') {
    x.fillStyle = '#ffb347'
    x.fillRect(30, 70, 68, 60)
    x.fillStyle = '#ff4f6d'
    x.beginPath()
    x.moveTo(20, 74)
    x.lineTo(64, 30)
    x.lineTo(108, 74)
    x.fill()
    x.fillStyle = '#6a3a1a'
    x.fillRect(56, 98, 18, 32)
    // stick family
    x.strokeStyle = '#333'
    x.lineWidth = 3
    for (const [px, h] of [[18, 26], [104, 26], [92, 16]]) {
      x.beginPath()
      x.arc(px, 136 - h - 6, 5, 0, TAU)
      x.moveTo(px, 136 - h)
      x.lineTo(px, 146)
      x.stroke()
    }
  } else {
    x.fillStyle = '#ffd84a'
    x.beginPath()
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU - Math.PI / 2
      const rr = k % 2 ? 22 : 50
      x.lineTo(64 + Math.cos(a) * rr, 80 + Math.sin(a) * rr)
    }
    x.fill()
  }
  x.strokeStyle = '#ffffff'
  x.lineWidth = 8
  x.strokeRect(4, 4, 120, 152)
  return tex(c, false)
}
function paintFoam() {
  const [c, x] = canvas(256)
  const cols = ['#ff7fa8', '#ffd84a', '#6fd6ff', '#7cff8a']
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      x.fillStyle = cols[(i * 2 + j) % 4]
      x.fillRect(i * 128, j * 128, 128, 128)
      // jigsaw nub
      x.beginPath()
      x.arc(i * 128 + 128, j * 128 + 64, 16, 0, TAU)
      x.fill()
      x.strokeStyle = 'rgba(0,0,0,0.08)'
      x.lineWidth = 3
      x.strokeRect(i * 128 + 1.5, j * 128 + 1.5, 125, 125)
    }
  return tex(c)
}
function paintRug(a, b) {
  const [c, x] = canvas(256)
  for (let i = 0; i < 8; i++) {
    x.fillStyle = i % 2 ? a : b
    x.beginPath()
    x.arc(128, 128, 128 - i * 16, 0, TAU)
    x.fill()
  }
  return tex(c, false)
}
function paintSiding() {
  const [c, x] = canvas(128)
  x.fillStyle = '#fff1d6'
  x.fillRect(0, 0, 128, 128)
  for (let y = 0; y < 128; y += 16) {
    x.fillStyle = 'rgba(160,110,60,0.18)'
    x.fillRect(0, y + 13, 128, 3)
  }
  return tex(c)
}
function paintStripes(a, b, n = 8, vertical = true) {
  const [c, x] = canvas(128)
  const w = 128 / n
  for (let i = 0; i < n; i++) {
    x.fillStyle = i % 2 ? a : b
    if (vertical) x.fillRect(i * w, 0, w, 128)
    else x.fillRect(0, i * w, 128, w)
  }
  return tex(c)
}
function paintBeam() {
  const [c, x] = canvas(64, 128)
  const g = x.createLinearGradient(0, 0, 0, 128)
  g.addColorStop(0, 'rgba(255,248,220,0.95)')
  g.addColorStop(1, 'rgba(255,248,220,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 64, 128)
  const s = x.createLinearGradient(0, 0, 64, 0)
  s.addColorStop(0, 'rgba(0,0,0,1)')
  s.addColorStop(0.25, 'rgba(0,0,0,0)')
  s.addColorStop(0.75, 'rgba(0,0,0,0)')
  s.addColorStop(1, 'rgba(0,0,0,1)')
  x.globalCompositeOperation = 'destination-out'
  x.fillStyle = s
  x.fillRect(0, 0, 64, 128)
  return tex(c, false)
}

// World-sized UVs on a box (so one texture tiles evenly on walls of any length): `tile` m per repeat.
function boxUV(geo, w, h, d, tile = 2) {
  const uv = geo.attributes.uv
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
  for (let f = 0; f < 6; f++) {
    const [a, b] = dims[f]
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v
      uv.setXY(i, (uv.getX(i) * a) / tile, (uv.getY(i) * b) / tile)
    }
  }
  return geo
}
function planeUV(geo, w, h, tile = 2) {
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile)
  return geo
}

export function buildHome(scene, { fx }) {
  const std = (color, extra) => new MeshStandardMaterial({ color, roughness: 0.7, metalness: 0, ...extra })
  const mats = new Map()
  const M = (key, make) => mats.get(key) ?? (mats.set(key, make()), mats.get(key))

  // --- Ground: lawn all round, a path to the front door --------------------------------------------
  {
    const grass = toTexture(paintGrass(512).color, { repeat: 40, srgb: true })
    const g = new Mesh(new PlaneGeometry(260, 260).rotateX(-Math.PI / 2), std('#9fe07a', { map: grass, roughness: 0.95 }))
    g.position.y = -0.02
    g.receiveShadow = true
    scene.add(g)
    addFixed(RAPIER.ColliderDesc.cuboid(130, 0.5, 130), { x: 0, y: -0.52, z: 0 })
    // invisible fence round the garden
    for (const [hx, hz, x, z] of [[70, 2, 0, -70], [70, 2, 0, 60], [2, 70, -70, 0], [2, 70, 70, 0]]) solidBox(hx, 3, hz, x, 3, z)
  }

  const rooms = HOME.rooms
  const roomGroups = {}
  for (const k of Object.keys(rooms)) roomGroups[k] = new Group()
  const outside = new Group()

  // --- Floors -------------------------------------------------------------------------------------
  const planks = paintPlanks(512, 6, 11).color
  for (const [k, r] of Object.entries(rooms)) {
    const w = r.x1 - r.x0
    const d = r.z1 - r.z0
    const map = k === 'playroom' ? M('foam', paintFoam) : M('planks', () => toTexture(planks, { repeat: 1, srgb: true }))
    if (k !== 'playroom') map.wrapS = map.wrapT = RepeatWrapping
    const floorMat = k === 'playroom' ? std('#ffffff', { map, roughness: 0.85 }) : std(r.floor, { map, roughness: 0.55 })
    const g = planeUV(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), w, d, k === 'playroom' ? 3 : 4)
    const m = put(roomGroups[k], g, floorMat, (r.x0 + r.x1) / 2, 0.005, (r.z0 + r.z1) / 2)
    m.castShadow = false
  }
  // the building's slab (a step up from the lawn)
  {
    const b = HOME.bounds
    put(outside, rbox(b.x1 - b.x0 + 1.2, 0.3, b.z1 - b.z0 + 1.2, 0.08), std('#d9c3a0'), (b.x0 + b.x1) / 2, -0.15, (b.z0 + b.z1) / 2)
  }

  // --- Walls (per room, with door gaps), wainscot + top trim -------------------------------------------
  function wallRun(group, r, k, side) {
    // side: n s w e. A wall skin just inside the room's edge on that side, with gaps for doors.
    const horiz = side === 'n' || side === 's'
    const len = horiz ? r.x1 - r.x0 : r.z1 - r.z0
    const fixed = horiz ? (side === 'n' ? r.z0 + T / 2 : r.z1 - T / 2) : side === 'w' ? r.x0 + T / 2 : r.x1 - T / 2
    const start = horiz ? r.x0 : r.z0
    // door gaps on this side (the room's own door + the corridor's doors)
    const gaps = []
    const doorsHere = (k === 'corridor' ? Object.values(rooms).filter((o) => o.door).map((o) => o.door) : r.door ? [r.door] : [])
    for (const d of doorsHere) {
      if (horiz && Math.abs(d.z - (side === 'n' ? r.z0 : r.z1)) < 0.01) gaps.push(d.x)
    }
    // the corridor's front door (east end) opens onto the porch and the lawn
    if (k === 'corridor' && side === 'e') gaps.push(HOME.frontDoor.z)
    const segs = []
    let at = start
    for (const gx of gaps.sort((a, b) => a - b)) {
      segs.push([at, gx - HOME.doorW / 2, false])
      segs.push([gx - HOME.doorW / 2, gx + HOME.doorW / 2, true])
      at = gx + HOME.doorW / 2
    }
    segs.push([at, start + len, false])
    const wallMat = M(`wp-${k}`, () => std('#ffffff', { map: paintWallpaper(r.wall, { dorm: 'heart', dining: 'flower', corridor: 'dot', playroom: 'star', stage: 'star' }[k], k.length * 31), roughness: 0.85 }))
    const trimMat = M(`trim-${k}`, () => std(r.trim, { roughness: 0.5 }))
    const capMat = M('cap', () => std('#ffffff', { roughness: 0.5 }))
    for (const [a, b, door] of segs) {
      const L = b - a
      if (L < 0.01) continue
      const mid = (a + b) / 2
      const y0 = door ? DOOR_H : 0
      const hh = H - y0
      const geo = boxUV(new BoxGeometry(horiz ? L : T, hh, horiz ? T : L), horiz ? L : T, hh, horiz ? T : L, 2.4)
      const px = horiz ? mid : fixed
      const pz = horiz ? fixed : mid
      put(group, geo, wallMat, px, y0 + hh / 2, pz)
      solidBox(horiz ? L / 2 : T / 2, hh / 2, horiz ? T / 2 : L / 2, px, y0 + hh / 2, pz)
      // the wall's top cap and (not over doors) a wainscot band + chair rail
      put(group, new BoxGeometry(horiz ? L : T + 0.06, 0.16, horiz ? T + 0.06 : L), capMat, px, H + 0.08, pz, false)
      if (!door) {
        const off = side === 'n' || side === 'w' ? 0.02 : -0.02
        put(group, new BoxGeometry(horiz ? L : T + 0.04, 1.1, horiz ? T + 0.04 : L), trimMat, px + (horiz ? 0 : off), 0.55, pz + (horiz ? off : 0), false)
        put(group, new BoxGeometry(horiz ? L : T + 0.1, 0.1, horiz ? T + 0.1 : L), capMat, px, 1.12, pz, false)
      } else {
        // door frame posts + header
        const inward = side === 'n' ? 1 : -1
        for (const e of [a, b]) put(group, rbox(0.24, DOOR_H + 0.1, T + 0.16, 0.04), trimMat, horiz ? e : fixed, DOOR_H / 2, horiz ? fixed : e)
        put(group, rbox(L + 0.48, 0.3, T + 0.16, 0.05), trimMat, px, DOOR_H + 0.1, pz)
        void inward
      }
    }
  }
  for (const [k, r] of Object.entries(rooms)) for (const s of ['n', 's', 'w', 'e']) wallRun(roomGroups[k], r, k, s)

  // --- Outside skin: siding, a roof rim, the front porch + sign -----------------------------------------
  {
    const b = HOME.bounds
    const siding = std('#ffffff', { map: paintSiding(), roughness: 0.8 })
    const rim = std('#ff7f6a', { roughness: 0.6 })
    const runs = [
      [b.x0, b.z0 - 0.06, b.x1, b.z0 - 0.06],
      [b.x0, b.z1 + 0.06, b.x1, b.z1 + 0.06],
      [b.x0 - 0.06, b.z0, b.x0 - 0.06, b.z1],
      [b.x1 + 0.06, b.z0, b.x1 + 0.06, HOME.frontDoor.z - HOME.doorW / 2],
      [b.x1 + 0.06, HOME.frontDoor.z + HOME.doorW / 2, b.x1 + 0.06, b.z1],
    ]
    // over the front door
    put(outside, new BoxGeometry(0.1, H - DOOR_H, HOME.doorW), siding, b.x1 + 0.06, DOOR_H + (H - DOOR_H) / 2, HOME.frontDoor.z)
    for (const [x0, z0, x1, z1] of runs) {
      const L = Math.hypot(x1 - x0, z1 - z0)
      const horiz = z0 === z1
      put(outside, boxUV(new BoxGeometry(horiz ? L + 0.2 : 0.1, H, horiz ? 0.1 : L + 0.2), horiz ? L : 0.1, H, horiz ? 0.1 : L, 3), siding, (x0 + x1) / 2, H / 2, (z0 + z1) / 2)
      // roof rim: a chunky coloured band with scallops
      put(outside, rbox(horiz ? L + 1 : 0.7, 0.55, horiz ? 0.7 : L + 1, 0.12), rim, (x0 + x1) / 2, H + 0.2, (z0 + z1) / 2)
    }
    // porch on the east end of the corridor (the front door)
    // the front door stands open against the wall; a welcome mat
    put(outside, rbox(2.4, 3.4, 0.2, 0.08), std('#ff6a8a', { roughness: 0.5 }), b.x1 + 1.3, 1.7, HOME.frontDoor.z - HOME.doorW / 2 - 0.15)
    put(outside, new BoxGeometry(1.6, 0.04, 2.4), std('#ffb347', { roughness: 1 }), b.x1 + 1.2, 0.27, HOME.frontDoor.z, false)
    put(outside, roundSlab(3, 5, 0.25, 0.3), std('#e8d6b6'), b.x1 + 1.6, 0.12, -10)
    for (const z of [-12.2, -7.8]) put(outside, pole(0.14, 0, 4.2, 12), std('#ffffff'), b.x1 + 2.8, 0, z)
    put(outside, rbox(3.4, 0.3, 5.6, 0.1), std('#ff7f6a'), b.x1 + 1.7, 4.35, -10)
    const sign = label('🏠 Sunny Hearts Children\'s Home', 1.3, { color: '#ffffff', outline: '#ff4f7a' })
    sign.position.set(b.x1 + 0.6, 7.4, -10)
    outside.add(sign)
    // path to the porch
    put(outside, new PlaneGeometry(22, 3.2).rotateX(-Math.PI / 2), std('#e9d9b8', { roughness: 0.9 }), b.x1 + 13, 0.01, -10, false).receiveShadow = true
  }

  // --- Windows (outer walls) + sunbeams ---------------------------------------------------------------
  const skyTex = paintSkyWindow()
  const winMat = new MeshBasicMaterial({ map: skyTex })
  const frameMat = std('#ffffff', { roughness: 0.4 })
  const beamMat = new MeshBasicMaterial({ map: paintBeam(), transparent: true, opacity: 0.28, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false })
  const beams = []
  function windowAt(group, x, z, nx, nz, w = 2.2, h = 2.6, y = 3.2) {
    // (nx, nz) = the direction into the room. The pane sits on the wall's inner face.
    const yaw = Math.atan2(nx, nz)
    const g = new Group()
    g.position.set(x, y, z)
    g.rotation.y = yaw
    put(g, new PlaneGeometry(w, h), winMat, 0, 0, 0.02, false)
    put(g, rbox(w + 0.3, 0.16, 0.2, 0.05), frameMat, 0, h / 2, 0.06)
    put(g, rbox(w + 0.5, 0.2, 0.4, 0.06), frameMat, 0, -h / 2 - 0.05, 0.14)
    for (const s of [-1, 1]) put(g, rbox(0.16, h, 0.2, 0.05), frameMat, (s * w) / 2, 0, 0.06)
    put(g, new BoxGeometry(0.08, h, 0.08), frameMat, 0, 0, 0.06)
    put(g, new BoxGeometry(w, 0.08, 0.08), frameMat, 0, 0, 0.06)
    // curtains tied back
    const cur = M('curtain', () => std('#ff9ab8', { roughness: 0.9 }))
    for (const s of [-1, 1]) put(g, rbox(0.4, h + 0.6, 0.12, 0.05), cur, s * (w / 2 + 0.35), 0.1, 0.14)
    group.add(g)
    // the sunbeam: a soft quad slanting from the window down onto the floor
    const beam = new Mesh(new PlaneGeometry(w * 0.9, 7), beamMat)
    beam.position.set(x + nx * 2.4, y - 1.6, z + nz * 2.4)
    beam.rotation.set(0, yaw, 0)
    beam.rotateX(-0.75)
    beam.renderOrder = 6
    scene.add(beam)
    beams.push({ x: x + nx * 3, z: z + nz * 3, y: 1.2, nx, nz, phase: Math.random() * 6 })
  }
  const b = HOME.bounds
  for (const z of [1, 5, 9, 13]) windowAt(roomGroups.dorm, b.x0 + T + 0.01, z, 1, 0)
  for (const x of [-26, -4]) windowAt(roomGroups.dorm, x, b.z1 - T - 0.01, 0, -1)
  for (const z of [-2, 4, 10]) windowAt(roomGroups.dining, b.x1 - T - 0.01, z, -1, 0)
  for (const z of [-34, -20]) windowAt(roomGroups.playroom, b.x1 - T - 0.01, z, -1, 0)
  for (const x of [4, 12]) windowAt(roomGroups.playroom, x, b.z0 + T + 0.01, 0, 1)
  for (const z of [-24, -17]) windowAt(roomGroups.stage, b.x0 + T + 0.01, z, 1, 0)
  for (const z of [-11]) windowAt(roomGroups.corridor, b.x0 + T + 0.01, z, 1, 0)

  // --- Bunting along the top of every room ------------------------------------------------------------
  {
    const cols = ['#ff4f6d', '#ffd84a', '#4fd6ff', '#7cff6b', '#c77dff', '#ffa53a']
    const flagMats = cols.map((c) => M(`flag${c}`, () => std(c, { roughness: 0.8, side: DoubleSide })))
    const flag = new ConeGeometry(0.22, 0.42, 3).rotateX(Math.PI).rotateY(Math.PI / 6)
    for (const [k, r] of Object.entries(rooms)) {
      const g = roomGroups[k]
      const inset = 0.5
      const corners = [[r.x0 + inset, r.z0 + inset], [r.x1 - inset, r.z0 + inset], [r.x1 - inset, r.z1 - inset], [r.x0 + inset, r.z1 - inset]]
      for (let s = 0; s < 4; s++) {
        const [ax, az] = corners[s]
        const [bx, bz] = corners[(s + 1) % 4]
        const L = Math.hypot(bx - ax, bz - az)
        const n = Math.floor(L / 0.7)
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n
          const sag = Math.sin(((i % 8) / 8) * Math.PI) * 0.35
          const m = put(g, flag, flagMats[(i + s) % cols.length], ax + (bx - ax) * t, H - 0.6 - sag, az + (bz - az) * t, false)
          m.rotation.y = Math.atan2(bx - ax, bz - az)
        }
      }
    }
  }

  // --- Door signs (corridor side) -----------------------------------------------------------------------
  for (const [k, r] of Object.entries(rooms)) {
    if (!r.door) continue
    const icon = { dorm: '🛏️', dining: '🥞', playroom: '🧸', stage: '🎭' }[k]
    const s = label(`${icon} ${r.name}`, 0.62, { color: '#ffffff', outline: shade(r.trim, 0.7) })
    const toCorr = r.door.z === rooms.corridor.z1 ? -1 : 1 // the corridor side of the door
    s.position.set(r.door.x, DOOR_H + 0.9, r.door.z + toCorr * 0.35)
    scene.add(s)
  }

  // --- DORMITORY ----------------------------------------------------------------------------------
  const beds = []
  {
    const g = roomGroups.dorm
    const B = HOME.bed
    const quilts = ['#ff8fb4', '#7fc8ff', '#ffd36a', '#9ff08a', '#c9a6ff', '#ffb38a']
    const quiltTex = quilts.map((c, i) => M(`quilt${i}`, () => std('#ffffff', { map: paintStripes(c, shade(c, 1.12), 6, i % 2 === 0), roughness: 0.9 })))
    const frame = std('#c98a5a', { roughness: 0.5 })
    const sheet = std('#ffffff', { roughness: 0.9 })
    const head = std('#ffffff', { roughness: 0.5 })
    HOME.beds.forEach((bd, i) => {
      const bg = new Group()
      bg.position.set(bd.x, 0, bd.z)
      bg.rotation.y = bd.yaw
      // local: long axis z, head at -z, feet at +z
      put(bg, rbox(B.w, 0.34, B.len, 0.06), frame, 0, 0.27, 0)
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(bg, pole(0.06, 0, 0.3, 8), frame, (sx * (B.w - 0.14)) / 2, 0, (sz * (B.len - 0.14)) / 2)
      put(bg, rbox(B.w - 0.08, 0.2, B.len - 0.08, 0.08), sheet, 0, 0.52, 0)
      put(bg, rbox(B.w - 0.04, 0.08, B.len * 0.66, 0.04), quiltTex[i % quiltTex.length], 0, 0.64, B.len * 0.16)
      put(bg, rbox(B.w * 0.72, 0.16, 0.5, 0.08), sheet, 0, 0.7, -B.len / 2 + 0.38)
      const hb = rbox(B.w + 0.1, 1.25, 0.12, 0.08)
      put(bg, hb, head, 0, 0.62, -B.len / 2 - 0.02)
      put(bg, new SphereGeometry(0.16, 12, 8).scale(1, 0.9, 0.4), M('hbheart', () => std('#ff6a95')), 0, 1.0, -B.len / 2 + 0.05)
      put(bg, rbox(B.w + 0.1, 0.6, 0.1, 0.05), head, 0, 0.36, B.len / 2 + 0.02)
      g.add(bg)
      // collider: frame + mattress (you can bounce on it), headboard
      const c = Math.cos(bd.yaw)
      const s = Math.sin(bd.yaw)
      const local = (lx, lz) => ({ x: bd.x + lx * c + lz * s, z: bd.z - lx * s + lz * c })
      solidBox(B.w / 2, B.top / 2, B.len / 2, bd.x, B.top / 2, bd.z, bd.yaw)
      const hp = local(0, -B.len / 2 - 0.02)
      solidBox(B.w / 2 + 0.05, 0.62, 0.06, hp.x, 0.62, hp.z, bd.yaw)
      const feet = local(0, 0.85)
      const stand = local(0, B.len / 2 + 0.95)
      beds.push({ i, x: bd.x, z: bd.z, yaw: bd.yaw, top: B.top, feet: { x: feet.x, z: feet.z }, stand: { x: stand.x, y: 0.05, z: stand.z }, half: { w: B.w / 2, len: B.len / 2 } })
      // nightstand beside the head (rows only)
      if (i < 10) {
        const ns = local(B.w / 2 + 0.55, -B.len / 2 + 0.4)
        put(g, rbox(0.7, 0.7, 0.6, 0.06), frame, ns.x, 0.35, ns.z)
        put(g, pole(0.05, 0.7, 1.0, 8), std('#ffd84a'), ns.x, 0, ns.z)
        const shadeM = M('lampshade', () => std('#fff4d6', { emissive: '#ffcf7a', emissiveIntensity: 0.6 }))
        put(g, new CylinderGeometry(0.13, 0.2, 0.22, 12, 1, true), shadeM, ns.x, 1.08, ns.z)
        solidBox(0.35, 0.35, 0.3, ns.x, 0.35, ns.z, bd.yaw)
      }
    })
    // rugs + toy chests + posters
    const rug = M('rug', () => std('#ffffff', { map: paintRug('#ffb3c9', '#fff0f5'), roughness: 1 }))
    for (const z of [2, 11]) put(g, new CircleGeometry(3.4, 40).rotateX(-Math.PI / 2), rug, -15, 0.02, z, false).receiveShadow = true
    for (const [x, z] of [[-20, 6], [-10, 6]]) {
      put(g, rbox(1.4, 0.8, 0.9, 0.1), std('#5fb4ff'), x, 0.4, z)
      put(g, rbox(1.5, 0.18, 1.0, 0.08), std('#ffd84a'), x, 0.88, z)
      solidBox(0.7, 0.48, 0.45, x, 0.48, z)
    }
    const posters = ['rainbow', 'heart', 'house', 'star']
    posters.forEach((p, i) => {
      const m = new Mesh(new PlaneGeometry(1.1, 1.4), std('#ffffff', { map: paintPoster(p), roughness: 0.8 }))
      m.position.set(-23 + i * 6, 3.4, rooms.dorm.z1 - T - 0.02)
      m.rotation.y = Math.PI
      g.add(m)
    })
    // the big clock that ticks
    const clock = new Group()
    put(clock, new CylinderGeometry(0.7, 0.7, 0.12, 32).rotateX(Math.PI / 2), std('#ffffff'), 0, 0, 0)
    put(clock, new TorusGeometry(0.7, 0.07, 8, 32), std('#ff7fa8'), 0, 0, 0)
    clock.position.set(-15, 4.6, rooms.dorm.z0 + T + 0.08)
    g.add(clock)
  }

  // --- DINING HALL --------------------------------------------------------------------------------
  const seats = []
  const counter = { ...HOME.counter }
  {
    const g = roomGroups.dining
    const C = HOME.counter
    const wood = std('#c27a45', { roughness: 0.5 })
    const tile = M('tile', () => std('#ffffff', { map: paintStripes('#ffffff', '#ffd6e4', 8), roughness: 0.4 }))
    const top = std('#fff7ea', { roughness: 0.35 })
    // the counter
    const cw = C.x1 - C.x0
    put(g, boxUV(new BoxGeometry(cw, 1.0, 1.1), cw, 1, 1.1, 1), tile, (C.x0 + C.x1) / 2, 0.5, C.z)
    put(g, rbox(cw + 0.2, 0.1, 1.3, 0.04), top, (C.x0 + C.x1) / 2, 1.05, C.z)
    solidBox(cw / 2, 0.55, 0.6, (C.x0 + C.x1) / 2, 0.55, C.z)
    // the stove + griddle against the back wall, a hood above
    put(g, rbox(10, 0.95, 0.8, 0.05), std('#d8dde6', { metalness: 0.5, roughness: 0.35 }), 15, 0.48, 19.4)
    put(g, new BoxGeometry(6, 0.06, 0.7), std('#2a2a2e', { metalness: 0.6, roughness: 0.4 }), 15, 0.98, 19.4)
    put(g, rbox(7, 0.8, 1.2, 0.1), std('#ffb3c9', { roughness: 0.5 }), 15, 4.6, 19.3)
    solidBox(5, 0.5, 0.4, 15, 0.5, 19.4)
    // pancake stacks on display (plates on the counter)
    const pc = std('#e7a85a', { roughness: 0.6 })
    const plate = std('#ffffff', { roughness: 0.25 })
    for (const x of [7, 10, 20, 23]) {
      put(g, new CylinderGeometry(0.32, 0.26, 0.04, 20), plate, x, 1.12, C.z - 0.15)
      for (let k = 0; k < 4; k++) put(g, new CylinderGeometry(0.24, 0.24, 0.06, 18), pc, x, 1.17 + k * 0.065, C.z - 0.15)
      put(g, new SphereGeometry(0.06, 8, 6).scale(1.4, 0.5, 1), std('#fff2a8'), x, 1.46, C.z - 0.15)
    }
    // syrup bottles
    for (const x of [8.5, 21.5]) {
      put(g, new CylinderGeometry(0.1, 0.12, 0.34, 12), std('#a0521e', { roughness: 0.2, transparent: true, opacity: 0.85 }), x, 1.27, C.z)
      put(g, new CylinderGeometry(0.035, 0.05, 0.1, 8), std('#ff4f6d'), x, 1.49, C.z)
    }
    // chalkboard menu
    const board = new Mesh(new PlaneGeometry(4.8, 3), std('#ffffff', { map: paintChalkboard(['Fluffy pancakes 🥞', 'Maple syrup', 'Berries + cream', '✨ 1 GOLDEN pancake ✨'], "Big Bertha's"), roughness: 0.9 }))
    board.position.set(15, 3.6, rooms.dining.z1 - T - 0.02)
    board.rotation.y = Math.PI
    g.add(board)
    // tables + benches
    const bench = std('#d98b52', { roughness: 0.55 })
    const cloth = M('cloth', () => std('#ffffff', { map: paintStripes('#ff8fa8', '#ffffff', 16, true), roughness: 0.9 }))
    for (const t of HOME.tables) {
      const L = t.z1 - t.z0
      const cz = (t.z0 + t.z1) / 2
      put(g, rbox(1.4, 0.1, L, 0.05), wood, t.x, HOME.tableH, cz)
      put(g, new BoxGeometry(1.42, 0.02, L * 0.98), cloth, t.x, HOME.tableH + 0.06, cz, false)
      for (const sz of [-1, 1]) for (const sx of [-1, 1]) put(g, pole(0.06, 0, HOME.tableH, 8), wood, t.x + sx * 0.55, 0, cz + sz * (L / 2 - 0.4))
      solidBox(0.7, HOME.tableH / 2 + 0.03, L / 2, t.x, HOME.tableH / 2 + 0.03, cz)
      for (const s of [-1, 1]) {
        const bx = t.x + s * HOME.seatOff
        put(g, rbox(0.45, 0.08, L, 0.03), bench, bx, HOME.seatH, cz)
        for (const sz of [-1, 1]) put(g, new BoxGeometry(0.36, HOME.seatH, 0.08), bench, bx, HOME.seatH / 2, cz + sz * (L / 2 - 0.4))
        solidBox(0.22, HOME.seatH / 2, L / 2, bx, HOME.seatH / 2, cz)
        for (const z of HOME.seatZ) {
          const sx = t.x + s * HOME.seatOff
          seats.push({ x: sx, y: HOME.seatH, z, yaw: s < 0 ? Math.PI / 2 : -Math.PI / 2, table: { x: t.x + s * 0.28, y: HOME.tableH + 0.08, z }, stand: { x: t.x + s * (HOME.seatOff + 1.15), y: 0.05, z } })
        }
      }
      // a vase of flowers mid-table
      put(g, new CylinderGeometry(0.1, 0.13, 0.3, 10), std('#7fc8ff', { roughness: 0.2 }), t.x, HOME.tableH + 0.2, cz)
      for (let k = 0; k < 4; k++) put(g, new SphereGeometry(0.07, 8, 6), std(['#ff4f6d', '#ffd84a', '#ff8fd0', '#ffffff'][k]), t.x + Math.cos(k * 1.7) * 0.09, HOME.tableH + 0.45, cz + Math.sin(k * 1.7) * 0.09)
    }
  }

  // --- CORRIDOR -----------------------------------------------------------------------------------
  {
    const g = roomGroups.corridor
    const r = rooms.corridor
    put(g, new PlaneGeometry(r.x1 - r.x0 - 3, 2.6).rotateX(-Math.PI / 2), std('#ffffff', { map: paintStripes('#5fb4ff', '#7fc8ff', 4, false), roughness: 1 }), 0, 0.02, -10, false).receiveShadow = true
    // photo frames: kids who found families
    const cols = ['#ffb3c9', '#9ff0ff', '#ffe08a', '#c9a6ff']
    for (let i = 0; i < 8; i++) {
      const x = -26 + i * 7.3
      if (Math.abs(x + 15) < 3 || Math.abs(x - 15) < 3) continue
      const m = new Mesh(new PlaneGeometry(1.1, 1.3), std('#ffffff', { map: paintPoster(['house', 'heart', 'rainbow', 'star'][i % 4]) }))
      m.position.set(x, 2.8, r.z0 + T + 0.02)
      g.add(m)
      put(g, rbox(1.3, 1.5, 0.06, 0.03), std(cols[i % 4]), x, 2.8, r.z0 + T - 0.01, false)
    }
    // potted plants
    for (const x of [-28, -5, 5, 28]) {
      put(g, new CylinderGeometry(0.4, 0.3, 0.7, 14), std('#ff8a5a'), x, 0.35, -7.2)
      put(g, new SphereGeometry(0.7, 12, 10), std('#4fc06a'), x, 1.2, -7.2)
      solidBox(0.4, 0.5, 0.4, x, 0.5, -7.2)
    }
  }

  // --- PLAYROOM (static parts) --------------------------------------------------------------------
  const P = HOME.pit
  const S = HOME.slide
  {
    const g = roomGroups.playroom
    // ball pit walls (padded, striped)
    const pad = M('pad', () => std('#ffffff', { map: paintStripes('#ff6a95', '#ffd84a', 8), roughness: 0.8 }))
    const w = P.x1 - P.x0
    const d = P.z1 - P.z0
    const t = 0.5
    const walls = [
      [P.x0 + w / 2, P.z1 - t / 2, w, t],
      [P.x0 + t / 2, P.z0 + d / 2, t, d],
    ]
    for (const [x, z, ww, dd] of walls) {
      put(g, boxUV(rbox(ww, P.wallH, dd, 0.15, 2), ww, P.wallH, dd, 1.2), pad, x, P.wallH / 2, z)
      solidBox(ww / 2, P.wallH / 2, dd / 2, x, P.wallH / 2, z)
    }
    // the pit's back walls are the room's walls; a soft blue floor
    put(g, new PlaneGeometry(w, d).rotateX(-Math.PI / 2), std('#7fc8ff', { roughness: 0.9 }), P.x0 + w / 2, 0.02, P.z0 + d / 2, false)
    // slide tower: platform, stairs, rails, the chute
    const steel = std('#ffffff', { roughness: 0.3, metalness: 0.2 })
    const plat = std('#5fb4ff', { roughness: 0.5 })
    const tx = S.x
    const tz = S.z
    put(g, rbox(2, 0.25, 2.2, 0.06), plat, tx, S.top - 0.12, tz)
    addFixed(RAPIER.ColliderDesc.cuboid(1, 0.12, 1.1), { x: tx, y: S.top - 0.12, z: tz })
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(g, pole(0.09, 0, S.top + 2.4, 10), steel, tx + sx * 0.9, 0, tz + sz * 1.0)
    // a roof over the tower (solid, so the camera stops under it instead of inside it)
    put(g, new ConeGeometry(1.7, 1.2, 4).rotateY(Math.PI / 4), std('#ff6a95'), tx, S.top + 3.0, tz)
    addFixed(RAPIER.ColliderDesc.cuboid(1.2, 0.45, 1.2), { x: tx, y: S.top + 2.85, z: tz })
    // side rails (north / south)
    for (const sz of [-1, 1]) {
      put(g, new BoxGeometry(2, 0.08, 0.08), steel, tx, S.top + 0.9, tz + sz * 1.05)
      solidBox(1, 0.5, 0.06, tx, S.top + 0.5, tz + sz * 1.1)
    }
    // stairs up the west side
    const steps = 8
    const rise = S.top / steps
    for (let i = 0; i < steps; i++) {
      const x = tx - 1.0 - (steps - i) * 0.42 + 0.21
      const y = rise * (i + 1)
      put(g, rbox(0.42, 0.12, 1.6, 0.03), std(['#ff6a95', '#ffd84a', '#7cff8a', '#5fd6ff'][i % 4]), x, y - 0.06, tz)
      addFixed(RAPIER.ColliderDesc.cuboid(0.21, y / 2, 0.8), { x, y: y / 2, z: tz })
    }
    // chute: a curved yellow trough from the tower top into the pit (visual; the ride is scripted)
    const chute = std('#ffd84a', { roughness: 0.35, side: DoubleSide })
    const segs = 14
    for (let i = 0; i < segs; i++) {
      const a = i / segs
      const b2 = (i + 1) / segs
      const p0 = slideAt(a)
      const p1 = slideAt(b2)
      const L = Math.hypot(p1.x - p0.x, p1.y - p0.y)
      const m = put(g, new CylinderGeometry(0.75, 0.75, L + 0.05, 14, 1, true, Math.PI / 2, Math.PI), chute, (p0.x + p1.x) / 2, (p0.y + p1.y) / 2, tz)
      m.rotation.z = Math.atan2(p1.x - p0.x, -(p1.y - p0.y))
      m.rotation.order = 'ZYX'
    }
    // trampolines (frame + spring ring; the mat bounces in playroom.js)
    const tr = HOME.trampoline
    for (const p of HOME.trampolines) {
      put(g, new TorusGeometry(tr.r, 0.14, 8, 32).rotateX(Math.PI / 2), std('#5fb4ff'), p.x, tr.h, p.z)
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU
        put(g, pole(0.06, 0, tr.h, 8), steel, p.x + Math.cos(a) * tr.r, 0, p.z + Math.sin(a) * tr.r)
      }
      // a low ring collider round the edge so you climb on with a hop
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * TAU
        addFixed(RAPIER.ColliderDesc.cuboid(0.12, tr.h / 2, 0.5), { x: p.x + Math.cos(a) * (tr.r + 0.05), y: tr.h / 2, z: p.z + Math.sin(a) * (tr.r + 0.05) }, { x: 0, y: Math.sin(-a / 2), z: 0, w: Math.cos(-a / 2) })
      }
    }
    // toy shelves along the west wall
    for (const z of [-22, -30]) {
      put(g, rbox(0.7, 2.2, 3.2, 0.06), std('#c98a5a'), rooms.playroom.x0 + T + 0.35, 1.1, z)
      for (let k = 0; k < 9; k++) put(g, rbox(0.3, 0.3, 0.3, 0.06), std(['#ff4f6d', '#ffd84a', '#4fd6ff', '#7cff6b', '#c77dff'][k % 5]), rooms.playroom.x0 + T + 0.4, 0.75 + Math.floor(k / 3) * 0.6, z - 1 + (k % 3))
      solidBox(0.35, 1.1, 1.6, rooms.playroom.x0 + T + 0.35, 1.1, z)
    }
    // alphabet mural on the north wall
    const mural = label('A B C  ★  1 2 3  ★  PLAY!', 1.0, { colors: ['#ff4f6d', '#ffd84a', '#4fd6ff', '#7cff6b', '#c77dff'], outline: '#ffffff' })
    mural.position.set(15, 4.4, rooms.playroom.z0 + 0.6)
    g.add(mural)
  }
  function slideAt(k) {
    // the chute's centre line: x from the tower's east edge into the pit, y from the top down to the pit
    const x0 = S.x + 1.0
    const x1 = S.end.x
    const x = x0 + (x1 - x0) * k
    const y = S.top - 0.15 - (S.top - 0.85) * (k * k * (3 - 2 * k)) + 0.6 * Math.sin(k * Math.PI) * 0
    return { x, y, z: S.z }
  }

  // --- STAGE HALL (static parts) --------------------------------------------------------------------
  const ST = HOME.stage
  {
    const g = roomGroups.stage
    const stageWood = std('#b06a3a', { roughness: 0.45 })
    const skirt = std('#7a2ad9', { roughness: 0.8 })
    const w = ST.x1 - ST.x0
    const d = ST.z1 - ST.z0
    put(g, boxUV(rbox(w, ST.h, d, 0.08), w, ST.h, d, 2), stageWood, (ST.x0 + ST.x1) / 2, ST.h / 2, (ST.z0 + ST.z1) / 2)
    addFixed(RAPIER.ColliderDesc.cuboid(w / 2, ST.h / 2, d / 2), { x: (ST.x0 + ST.x1) / 2, y: ST.h / 2, z: (ST.z0 + ST.z1) / 2 })
    put(g, new BoxGeometry(w, 0.5, 0.06), skirt, (ST.x0 + ST.x1) / 2, ST.h - 0.3, ST.z1 + 0.04)
    // front steps
    for (let i = 0; i < 3; i++) {
      const h = (ST.h / 3) * (i + 1)
      const z = ST.z1 + 2 - i * 0.66 - 0.33
      put(g, rbox(4.4, h, 0.66, 0.04), stageWood, (ST.x0 + ST.x1) / 2, h / 2, z)
      addFixed(RAPIER.ColliderDesc.cuboid(2.2, h / 2, 0.33), { x: (ST.x0 + ST.x1) / 2, y: h / 2, z })
    }
    // proscenium: two columns + a top beam + FAMILY DAY banner
    const gold = std('#ffcf3a', { metalness: 0.5, roughness: 0.35 })
    for (const x of [ST.curtainX0 - 0.9, ST.curtainX1 + 0.9]) {
      put(g, rbox(1.2, 5.8, 1.2, 0.12), std('#7a2ad9', { roughness: 0.6 }), x, ST.h + 2.9, ST.curtainZ + 0.3)
      put(g, rbox(1.4, 0.3, 1.4, 0.1), gold, x, ST.h + 5.9, ST.curtainZ + 0.3)
      solidBox(0.6, 2.9, 0.6, x, ST.h + 2.9, ST.curtainZ + 0.3)
    }
    put(g, rbox(ST.curtainX1 - ST.curtainX0 + 3, 0.9, 1.0, 0.15), std('#7a2ad9'), (ST.curtainX0 + ST.curtainX1) / 2, ST.h + ST.curtainH + 0.3, ST.curtainZ + 0.3)
    const banner = label('✨ FAMILY DAY ✨', 1.05, { color: '#ffd84a', outline: '#5a1aa8' })
    banner.position.set((ST.curtainX0 + ST.curtainX1) / 2, ST.h + ST.curtainH + 0.35, ST.curtainZ + 0.9)
    g.add(banner)
    // backdrop behind the family: a starry night wall
    const back = new Mesh(new PlaneGeometry(w - 2, 5.6), std('#ffffff', { map: paintWallpaper('#3b2a8a', 'star', 99), roughness: 0.9, emissive: '#1a1040', emissiveIntensity: 0.3 }))
    back.position.set((ST.x0 + ST.x1) / 2, ST.h + 2.8, ST.z0 + T + 0.05)
    g.add(back)
    // red carpet up the aisle
    put(g, new PlaneGeometry(3.4, 12).rotateX(-Math.PI / 2), std('#d6283a', { roughness: 1 }), (ST.x0 + ST.x1) / 2, 0.02, -21, false).receiveShadow = true
    // audience benches
    const bwood = std('#c98a5a', { roughness: 0.55 })
    for (const b2 of HOME.benches) {
      put(g, rbox(8, 0.12, 0.6, 0.04), bwood, b2.x, 0.5, b2.z)
      put(g, rbox(8, 0.6, 0.1, 0.04), bwood, b2.x, 0.85, b2.z + 0.3)
      for (const sx of [-3.6, 0, 3.6]) put(g, new BoxGeometry(0.1, 0.5, 0.5), bwood, b2.x + sx, 0.25, b2.z)
      solidBox(4, 0.5, 0.35, b2.x, 0.5, b2.z)
    }
    // the spotlight truss
    put(g, new BoxGeometry(22, 0.25, 0.25), std('#3a3a44', { metalness: 0.6, roughness: 0.4 }), -15, H - 0.4, -27)
  }

  // --- The roof: a pitched shingle roof over each wing, a flat one over the hallway, chimneys ----------
  // Inside, every room gets a ceiling with lamps. The roof and ceilings cast no shadows, so the sun
  // still lights the rooms (as if through skylights); a solid ceiling slab keeps the camera indoors.
  const chimneys = []
  {
    const RF = HOME.roof
    const roofG = new Group()
    const shingle = (() => {
      const [c, x] = canvas(128)
      x.fillStyle = RF.color
      x.fillRect(0, 0, 128, 128)
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 5; col++) {
          const cx = col * 32 + (row % 2 ? 16 : 0)
          const cy = row * 32 + 30
          x.fillStyle = shade(RF.color, 0.86 + ((row + col) % 3) * 0.06)
          x.beginPath()
          x.arc(cx, cy - 12, 16, 0, Math.PI)
          x.fill()
          x.strokeStyle = shade(RF.color, 0.7)
          x.lineWidth = 2
          x.stroke()
        }
      }
      const t = tex(c)
      t.repeat.set(0.45, 0.45) // ExtrudeGeometry UVs are in metres
      return t
    })()
    const roofMat = std('#ffffff', { map: shingle, roughness: 0.8 })
    const trimMat = std('#ffffff', { roughness: 0.5 })
    // gable prism along x over z0..z1, eaves at height H + 0.3
    const gable = (z0, z1) => {
      const w = z1 - z0 + RF.overhang * 2
      const L = b.x1 - b.x0 + RF.overhang * 2
      const s = new Shape()
      s.moveTo(-w / 2, 0)
      s.lineTo(w / 2, 0)
      s.lineTo(0, RF.rise)
      s.closePath()
      const geo = new ExtrudeGeometry(s, { depth: L, bevelEnabled: false })
      geo.rotateY(Math.PI / 2) // extrude along +x; the triangle spans z
      const m = new Mesh(geo, roofMat)
      m.position.set(b.x0 - RF.overhang, H + 0.3, (z0 + z1) / 2)
      roofG.add(m)
      // a white ridge cap and a fascia board along both eaves
      put(roofG, new BoxGeometry(L, 0.3, 0.6), trimMat, (b.x0 + b.x1) / 2, H + 0.3 + RF.rise, (z0 + z1) / 2, false)
      for (const ez of [z0 - RF.overhang, z1 + RF.overhang]) put(roofG, new BoxGeometry(L, 0.35, 0.2), trimMat, (b.x0 + b.x1) / 2, H + 0.32, ez, false)
    }
    gable(rooms.dorm.z0, rooms.dorm.z1)
    gable(rooms.stage.z0, rooms.stage.z1)
    // the hallway's flat roof between the two wings
    put(roofG, new BoxGeometry(b.x1 - b.x0 + RF.overhang * 2, 0.35, rooms.corridor.z1 - rooms.corridor.z0), std(shade(RF.color, 0.8)), (b.x0 + b.x1) / 2, H + 0.47, (rooms.corridor.z0 + rooms.corridor.z1) / 2, false)
    // chimneys: one over Bertha's kitchen (it smokes), one over the dorm
    for (const [cx, cz, smoke] of [[15, 16, true], [-22, 12, false]]) {
      const ch = new Group()
      put(ch, rbox(1.6, 5, 1.6, 0.1), std('#c8645a'), 0, 2.5, 0, false)
      put(ch, rbox(2, 0.4, 2, 0.1), trimMat, 0, 5.1, 0, false)
      ch.position.set(cx, H + 1.5, cz)
      roofG.add(ch)
      if (smoke) chimneys.push({ x: cx, y: H + 1.5 + 5.4, z: cz })
    }
    const bakedRoof = bake(roofG, false)
    bakedRoof.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false
        o.receiveShadow = true
      }
    })
    scene.add(bakedRoof)
    // ceilings + lamps (one solid slab for the camera / jumps)
    const ceilG = new Group()
    const ceilMat = std(RF.ceiling, { roughness: 0.9, emissive: RF.ceiling, emissiveIntensity: 0.35 }) // lit by the lamps
    const lampMat = new MeshStandardMaterial({ color: '#fff6dc', emissive: '#ffe8b0', emissiveIntensity: 1.3 })
    const lampRim = std('#ffffff', { roughness: 0.4 })
    for (const r of Object.values(rooms)) {
      const w = r.x1 - r.x0
      const d = r.z1 - r.z0
      const c = put(ceilG, new PlaneGeometry(w, d).rotateX(Math.PI / 2), ceilMat, (r.x0 + r.x1) / 2, H - 0.01, (r.z0 + r.z1) / 2, false)
      c.receiveShadow = false
      // a grid of round lamps
      const nx = Math.max(1, Math.round(w / 9))
      const nz = Math.max(1, Math.round(d / 9))
      for (let i = 0; i < nx; i++)
        for (let k = 0; k < nz; k++) {
          const lx = r.x0 + ((i + 0.5) * w) / nx
          const lz = r.z0 + ((k + 0.5) * d) / nz
          put(ceilG, new CylinderGeometry(0.75, 0.75, 0.08, 24), lampRim, lx, H - 0.06, lz, false)
          put(ceilG, new SphereGeometry(0.6, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.35, 1), lampMat, lx, H - 0.1, lz, false)
        }
    }
    const bakedCeil = bake(ceilG, false)
    bakedCeil.traverse((o) => {
      if (o.isMesh) o.castShadow = false
    })
    scene.add(bakedCeil)
    addFixed(RAPIER.ColliderDesc.cuboid((b.x1 - b.x0) / 2, 0.2, (b.z1 - b.z0) / 2), { x: (b.x0 + b.x1) / 2, y: H + 0.2, z: (b.z0 + b.z1) / 2 })
  }

  // --- Bake each room ------------------------------------------------------------------------------------
  for (const k of Object.keys(roomGroups)) {
    const baked = bake(roomGroups[k], true)
    baked.traverse((o) => {
      if (o.isMesh) o.receiveShadow = true
    })
    // labels (sprites) aren't meshes: keep them
    for (const c of [...roomGroups[k].children]) if (c.isSprite) baked.add(c)
    scene.add(baked)
  }
  {
    const baked = bake(outside, true)
    baked.traverse((o) => {
      if (o.isMesh) o.receiveShadow = true
    })
    for (const c of [...outside.children]) if (c.isSprite) baked.add(c)
    scene.add(baked)
  }

  // --- Garden: trees, flowers, a fence ----------------------------------------------------------------
  {
    const g = new Group()
    const trunk = std('#8a5a2b')
    const leaf = [std('#4fc06a'), std('#6fd65a'), std('#3aa85a')]
    const r = mulberry32(7)
    for (let i = 0; i < 26; i++) {
      const a = r() * TAU
      const d = 48 + r() * 18
      const x = Math.cos(a) * d
      const z = Math.sin(a) * d - 10
      if (x > 30 && Math.abs(z + 10) < 6) continue
      put(g, pole(0.35, 0, 3, 8, 0.28), trunk, x, 0, z)
      for (let k = 0; k < 3; k++) put(g, new SphereGeometry(1.6 - k * 0.3, 10, 8), leaf[k], x + (r() - 0.5), 3.2 + k * 1.1, z + (r() - 0.5))
    }
    for (let i = 0; i < 60; i++) {
      const x = 32 + r() * 12
      const z = -40 + r() * 60
      if (Math.abs(z + 10) < 3) continue
      put(g, new SphereGeometry(0.16, 6, 5), std(['#ff4f6d', '#ffd84a', '#ff8fd0', '#ffffff', '#c77dff'][i % 5]), x, 0.25, z, false)
    }
    const baked = bake(g, true)
    scene.add(baked)
  }

  // --- Queries + life --------------------------------------------------------------------------------
  function roomAt(x, z) {
    for (const [k, r] of Object.entries(rooms)) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return k
    return 'outside'
  }
  let moteIn = 0
  let smokeIn = 0
  return {
    beds,
    seats,
    counter,
    pit: P,
    slide: { ...S, at: slideAt, foot: { x: S.x - 1.0 - 8 * 0.42 - 0.6, z: S.z }, topPos: { x: S.x, y: S.top, z: S.z } },
    stage: ST,
    roomAt,
    // night: the window skies go dark blue and the sunbeams fade (main.js, from lighting)
    setNight(night) {
      const k = night ? 1 : 0
      if (winMat.userData.k === k) return
      winMat.userData.k = k
      winMat.color.set(night ? '#2a3470' : '#ffffff')
      beamMat.opacity = night ? 0 : 0.28
    },
    update(dt, t, focus) {
      // Bertha's chimney smokes
      smokeIn -= dt
      if (smokeIn <= 0) {
        smokeIn = 0.35
        for (const c of chimneys) fx.puff(c.x, c.y, c.z, { count: 1, color: '#e8e2dc', size: 0.8, grow: 3.5, alpha: 0.45, up: 1.6, speed: 0.4, life: 3.5, grav: -0.3 })
      }
      // dust motes drifting in the sunbeams near you
      moteIn -= dt
      if (moteIn > 0) return
      moteIn = 0.3
      for (const b2 of beams) {
        if (Math.abs(b2.x - focus.x) > 16 || Math.abs(b2.z - focus.z) > 16) continue
        fx.trail(b2.x + (Math.random() - 0.5) * 2.2, 0.6 + Math.random() * 3.2, b2.z + (Math.random() - 0.5) * 2.2, { glow: true, color: '#fff3c4', size: 0.035, size1: 0.035, life: 3.5, alpha: 0.55, vx: (Math.random() - 0.5) * 0.08, vy: 0.04, vz: (Math.random() - 0.5) * 0.08, drag: 0, grav: 0, fadeIn: 0.3 })
      }
      void t
    },
  }
}
