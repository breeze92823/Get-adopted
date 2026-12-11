// The family worlds (step 6). One is built at WORLD_ORIGIN when you ride there, and cleared (meshes
// disposed, colliders + bodies removed) when you leave. Every world has the same bones so the systems
// can rely on them, dressed per BIOME and per family (FAMILY_WORLD centrepiece):
//   - the landing pad (where the family vehicle parks), the family's own house with their name on it
//   - three MOMENT spots (moments.js): a dinner table, a cosy story bed, a photo arch
//   - BOUNCE pads (clouds / mushrooms / craters / clams / haystacks / jelly): land on one = BOING
//   - physics PROPS to kick about (hay bales, barrels, moon rocks, pumpkins, eggs, balls)
//   - TREASURES to find (spinning stars / gems / coins): coins + sparkle, they come back next visit
//   - ambient particles (twinkles, bubbles, leaves, wisps, embers, confetti), the biome's sky + gravity
import { AdditiveBlending, BoxGeometry, CanvasTexture, CircleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, PlaneGeometry, RepeatWrapping, SphereGeometry, SRGBColorSpace, TorusGeometry } from 'three'
import { BIOMES, FAMILIES, FAMILY_WORLD, TIME_OF_DAY, WORLD_ORIGIN, WORLD_R } from '../config.js'
import { RAPIER, world } from '../physics.js'
import { bake } from '../bake.js'
import { rbox, lathe, pole } from '../detail.js'
import { label } from '../propkit.js'
import { mulberry32 } from '../textures.js'

const TAU = Math.PI * 2
const O = WORLD_ORIGIN

function groundTex(a, b, seed) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')
  const r = mulberry32(seed)
  x.fillStyle = a
  x.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 90; i++) {
    x.fillStyle = b
    x.globalAlpha = 0.12 + r() * 0.2
    x.beginPath()
    x.arc(r() * 256, r() * 256, 6 + r() * 26, 0, TAU)
    x.fill()
  }
  x.globalAlpha = 1
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(10, 10)
  return t
}

export function worldOf(famId) {
  const [biome, vehicle, piece] = FAMILY_WORLD[famId] ?? FAMILY_WORLD.farmers
  return { biome, vehicle, piece, B: BIOMES[biome] }
}
// The sky moods for lighting.setMoods (a world's palette over the normal day).
export function skyFor(famId) {
  const { B } = worldOf(famId)
  return { day: { ...TIME_OF_DAY.day, ...B.sky }, night: TIME_OF_DAY.night }
}

export function buildWorld(scene, famId, { fx }) {
  const fam = FAMILIES.find((f) => f.id === famId) ?? FAMILIES[0]
  const { biome, piece, B } = worldOf(famId)
  const r = mulberry32(famId.length * 977 + famId.charCodeAt(0))
  const root = new Group() // static, baked
  const live = new Group() // moving parts (spinners, treasures, props)
  root.position.set(O.x, 0, O.z)
  live.position.set(O.x, 0, O.z)
  const colliders = []
  const bodies = []
  const spinners = [] // [obj, axis, speed]
  const std = (c, e) => new MeshStandardMaterial({ color: c, roughness: 0.6, ...e })
  const glow = (c) => new MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.4, roughness: 0.4 })
  const put = (g, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    g.add(m)
    return m
  }
  const solid = (hx, hy, hz, x, y, z, yaw = 0) => colliders.push(world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(O.x + x, y, O.z + z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })))
  const solidCyl = (rad, h, x, z, y0 = 0) => colliders.push(world.createCollider(RAPIER.ColliderDesc.cylinder(h / 2, rad).setTranslation(O.x + x, y0 + h / 2, O.z + z)))

  // --- Ground + the edge of the world ---------------------------------------------------------------------
  const groundMat = std('#ffffff', { map: groundTex(B.ground, B.ground2, famId.length), roughness: 0.95 })
  put(root, new CircleGeometry(WORLD_R + 10, 64).rotateX(-Math.PI / 2), groundMat, 0, 0, 0).castShadow = false
  colliders.push(world.createCollider(RAPIER.ColliderDesc.cuboid(WORLD_R + 12, 0.5, WORLD_R + 12).setTranslation(O.x, -0.5, O.z)))
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU
    solid(0.5, 4, (TAU * (WORLD_R + 1)) / 48 + 0.3, Math.cos(a) * (WORLD_R + 1), 4, Math.sin(a) * (WORLD_R + 1), -a)
  }
  if (biome === 'sea') {
    const sea = put(root, new CircleGeometry(400, 48).rotateX(-Math.PI / 2), std('#2ab8f0', { roughness: 0.2, metalness: 0.1 }), 0, -0.15, 0)
    sea.castShadow = false
    sea.receiveShadow = false
    put(root, new CircleGeometry(WORLD_R + 11, 64).rotateX(-Math.PI / 2), std('#9feaff', { transparent: true, opacity: 0.5 }), 0, -0.05, 0).castShadow = false
  }
  if (biome === 'sky') {
    // the island floats: fluffy cloud rim under the edge
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * TAU
      put(root, new SphereGeometry(4 + r() * 3, 12, 10), std('#ffffff', { roughness: 1 }), Math.cos(a) * (WORLD_R + 9), -3 - r() * 2, Math.sin(a) * (WORLD_R + 9))
    }
  }

  // --- The landing pad -------------------------------------------------------------------------------
  const pad = { x: O.x, z: O.z + 16 }
  put(root, new CylinderGeometry(6, 6.3, 0.2, 40), std('#ffffff', { roughness: 0.5 }), 0, 0.1, 16).castShadow = false
  put(root, new TorusGeometry(5.2, 0.18, 8, 48).rotateX(Math.PI / 2), glow(fam.fx[0]), 0, 0.22, 16)
  put(root, new SphereGeometry(1.4, 16, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.05, 1), std(fam.fx[1] ?? fam.fx[0]), 0, 0.2, 16)

  // --- The family house -------------------------------------------------------------------------------
  {
    const h = new Group()
    h.position.set(0, 0, -20)
    const wall = std(B.sky.horizon && biome === 'spooky' ? '#5a4a6a' : '#fff4e4', { roughness: 0.8 })
    put(h, rbox(12, 6, 8, 0.2), wall, 0, 3, 0)
    const roof = put(h, new ConeGeometry(8.8, 4.2, 4).rotateY(Math.PI / 4), std(fam.shirt === '#ffffff' ? fam.fx[0] : fam.shirt), 0, 8.1, 0)
    roof.scale.set(1, 1, 0.68)
    put(h, rbox(2.4, 3.6, 0.3, 0.1), std(fam.pants), 0, 1.8, 4.05)
    for (const x of [-3.8, 3.8]) {
      put(h, new BoxGeometry(2, 1.8, 0.1), glow('#ffe8a0'), x, 3.6, 4.02)
      put(h, rbox(2.3, 0.2, 0.3, 0.05), std('#ffffff'), x, 2.6, 4.1)
    }
    put(h, new CylinderGeometry(0.55, 0.55, 2.6, 12), std('#c8645a'), 3.6, 9.6, -1.5) // chimney
    root.add(h)
    solid(6, 3, 4, 0, 3, -20)
    const sign = label(`🏡 ${fam.name.replace(/^The /, '')} Family Home`, 0.95, { color: '#ffffff', outline: '#5a2a8a' })
    sign.position.set(O.x, 7, O.z - 15.6)
    scene.add(sign)
    live.userData.sign = sign
  }

  // --- Moment spots --------------------------------------------------------------------------------------
  const spots = {}
  {
    // dinner: a round table + three stools, food appears in moments.js
    const x = -15
    const z = -4
    put(root, new CylinderGeometry(1.5, 1.5, 0.14, 28), std('#c27a45'), x, 0.95, z)
    put(root, pole(0.18, 0, 0.9, 10), std('#8a5a2b'), x, 0, z)
    put(root, new CylinderGeometry(1.55, 1.55, 0.03, 28), std('#ffffff', { roughness: 0.9 }), x, 1.03, z)
    const stools = []
    for (let k = 0; k < 3; k++) {
      const a = Math.PI / 2 + (k / 3) * TAU
      const sx = x + Math.cos(a) * 2.2
      const sz = z + Math.sin(a) * 2.2
      put(root, new CylinderGeometry(0.42, 0.36, 0.55, 14), std(fam.fx[k % fam.fx.length] ?? '#ffb347'), sx, 0.27, sz)
      stools.push({ x: O.x + sx, y: 0.55, z: O.z + sz, yaw: Math.atan2(x - sx, z - sz) })
    }
    solidCyl(1.5, 1.05, x, z)
    spots.dinner = { x: O.x + x, z: O.z + z, seats: stools, table: { x: O.x + x, y: 1.06, z: O.z + z } }
  }
  {
    // story: a big cosy bed under a canopy, a lamp, a pile of books
    const x = 15
    const z = -5
    put(root, rbox(3.4, 0.6, 3.6, 0.15), std('#c98a5a'), x, 0.35, z)
    put(root, rbox(3.2, 0.3, 3.4, 0.15), std('#ffffff', { roughness: 0.9 }), x, 0.8, z)
    put(root, rbox(3.3, 0.12, 2.2, 0.06), std(fam.fx[0], { roughness: 0.95 }), x, 1.0, z + 0.55)
    put(root, rbox(1.2, 0.3, 0.6, 0.12), std('#ffffff'), x - 0.8, 1.05, z - 1.3)
    put(root, rbox(1.2, 0.3, 0.6, 0.12), std('#ffffff'), x + 0.8, 1.05, z - 1.3)
    for (const [cx, cz] of [[-1.6, -1.7], [1.6, -1.7], [-1.6, 1.7], [1.6, 1.7]]) put(root, pole(0.07, 0, 3.6, 8), std('#ffffff'), x + cx, 0, z + cz)
    put(root, new BoxGeometry(3.6, 0.1, 3.8), std(fam.fx[1] ?? '#ffb0d0', { roughness: 0.9 }), x, 3.6, z)
    put(root, new SphereGeometry(0.3, 12, 10), glow('#ffd88a'), x + 2.4, 1.6, z - 1.4)
    put(root, pole(0.05, 0, 1.4, 8), std('#ffd84a'), x + 2.4, 0, z - 1.4)
    for (let k = 0; k < 4; k++) put(root, rbox(0.6, 0.12, 0.45, 0.02), std(['#ff4f6d', '#4fb4ff', '#ffd84a', '#7cff6b'][k]), x - 2.3, 0.06 + k * 0.13, z + 1.2)
    solid(1.7, 0.55, 1.8, x, 0.55, z)
    spots.story = { x: O.x + x, z: O.z + z, bed: { x: O.x + x, y: 1.0, z: O.z + z, yaw: 0, top: 1.0 } }
  }
  {
    // photo: a frame arch on a little stage
    const x = 9
    const z = 6
    put(root, new CylinderGeometry(3, 3.2, 0.3, 32), std('#ffffff'), x, 0.15, z)
    put(root, new TorusGeometry(2.4, 0.22, 10, 32, Math.PI), std(fam.fx[0], { metalness: 0.3, roughness: 0.3 }), x, 0.3, z - 1)
    for (let k = 0; k < 9; k++) {
      const a = (k / 8) * Math.PI
      put(root, new SphereGeometry(0.22, 10, 8), glow(fam.fx[k % fam.fx.length]), x + Math.cos(a) * 2.4, 0.3 + Math.sin(a) * 2.4, z - 1)
    }
    const s = label('📸 Family Photo', 0.6, { color: '#ffffff', outline: '#ff4f8a' })
    s.position.set(O.x + x, 3.4, O.z + z - 1)
    scene.add(s)
    live.userData.photoSign = s
    spots.photo = { x: O.x + x, z: O.z + z, cam: { x: O.x + x, y: 2.1, z: O.z + z + 6.5 } }
  }

  // --- Biome dressing -------------------------------------------------------------------------------------
  const ring = (n, rMin, rMax, fn) => {
    for (let i = 0; i < n; i++) {
      const a = r() * TAU
      const d = rMin + r() * (rMax - rMin)
      const x = Math.cos(a) * d
      const z = Math.sin(a) * d
      // keep the middle (pad, house, spots) clear
      if (Math.abs(x) < 20 && z > -26 && z < 24) continue
      fn(x, z, r())
    }
  }
  const tree = (x, z, k, top, trunk = '#8a5a2b', shape = 'ball') => {
    put(root, pole(0.3, 0, 2.6 + k * 1.5, 8, 0.22), std(trunk), x, 0, z)
    const y = 2.8 + k * 1.5
    if (shape === 'cone') for (let i = 0; i < 3; i++) put(root, new ConeGeometry(1.9 - i * 0.45, 1.8, 10), std(top), x, y + i * 1.1, z)
    else if (shape === 'palm') for (let i = 0; i < 6; i++) put(root, new BoxGeometry(0.4, 0.08, 2.8), std(top), x + Math.cos(i) * 1.2, y + 0.2, z + Math.sin(i) * 1.2).rotation.set(0.35, -i, 0)
    else for (let i = 0; i < 3; i++) put(root, new SphereGeometry(1.6 - i * 0.3, 10, 8), std(top), x + (r() - 0.5), y + i * 0.9, z + (r() - 0.5))
    solidCyl(0.35, 3, x, z)
  }
  if (biome === 'farm') {
    ring(18, 26, 44, (x, z, k) => tree(x, z, k, k > 0.5 ? '#4fc06a' : '#7ad84a'))
    for (let i = 0; i < 40; i++) put(root, new SphereGeometry(0.28, 8, 6), std(['#ffd84a', '#ff9a3a'][i % 2]), -30 + r() * 60, 0.9, 26 + r() * 14)
    for (let i = 0; i < 40; i++) put(root, pole(0.03, 0, 0.9, 5), std('#4fa04a'), -30 + r() * 60, 0, 26 + r() * 14)
    // fence round the field
    for (let i = 0; i < 16; i++) put(root, new BoxGeometry(4, 0.15, 0.15), std('#ffffff'), -30 + i * 4, 0.8, 24)
  } else if (biome === 'sea') {
    ring(20, 24, 44, (x, z, k) => tree(x, z, k, '#3ab05a', '#a8783a', 'palm'))
    for (let i = 0; i < 14; i++) put(root, new SphereGeometry(0.4 + r() * 0.6, 10, 8).scale(1, 0.5, 1), std(['#ff9ab8', '#fff0e0', '#ffd0a0'][i % 3]), -40 + r() * 80, 0.1, -40 + r() * 80)
  } else if (biome === 'space') {
    ring(26, 22, 44, (x, z, k) => {
      const c = put(root, new OctahedronGeometry(0.8 + k * 1.6, 0), glow(fam.fx[Math.floor(k * fam.fx.length)] ?? '#7cf0ff'), x, 1 + k, z)
      c.scale.y = 2
      solidCyl(0.8 + k, 3, x, z)
    })
    for (let i = 0; i < 18; i++) put(root, new TorusGeometry(1.5 + r() * 2.5, 0.35, 6, 20).rotateX(Math.PI / 2), std(B.ground2), -40 + r() * 80, 0.05, -40 + r() * 80).castShadow = false
    // planets in the sky
    for (let i = 0; i < 3; i++) {
      const p = put(root, new SphereGeometry(8 + i * 5, 24, 16), std(['#ff9ad8', '#7cf0ff', '#ffd84a'][i], { emissive: ['#ff4fb0', '#2ab0ff', '#ffb000'][i], emissiveIntensity: 0.3 }), -80 + i * 90, 60 + i * 12, -140)
      p.castShadow = false
      if (i === 1) put(root, new TorusGeometry(19, 1.2, 4, 40).rotateX(1.2), std('#ffffff', { transparent: true, opacity: 0.6 }), 10, 72, -140)
    }
  } else if (biome === 'sky') {
    ring(22, 22, 44, (x, z, k) => tree(x, z, k, ['#ffb0d8', '#d0b0ff', '#b0e8ff'][Math.floor(k * 3)], '#ffffff'))
    put(root, new TorusGeometry(26, 1.6, 10, 48, Math.PI), std('#ff8ac8', { emissive: '#ff4fb0', emissiveIntensity: 0.2 }), 0, 0, -36)
    put(root, new TorusGeometry(24, 1.4, 10, 48, Math.PI), std('#ffd84a', { emissive: '#ffb000', emissiveIntensity: 0.2 }), 0, 0, -36)
    put(root, new TorusGeometry(22.2, 1.3, 10, 48, Math.PI), std('#7cf0ff', { emissive: '#2ab0ff', emissiveIntensity: 0.2 }), 0, 0, -36)
  } else if (biome === 'castle') {
    ring(20, 24, 44, (x, z, k) => tree(x, z, k, k > 0.5 ? '#ff9ad0' : '#6fd65a'))
  } else if (biome === 'spooky') {
    ring(24, 22, 44, (x, z, k) => {
      put(root, pole(0.35, 0, 4 + k * 2, 6, 0.15), std('#3a2a2a'), x, 0, z)
      for (let i = 0; i < 3; i++) put(root, new BoxGeometry(0.12, 2, 0.12), std('#3a2a2a'), x + (i - 1) * 0.7, 3.5 + k * 2, z).rotation.z = (i - 1) * 0.7
      solidCyl(0.35, 3, x, z)
    })
    for (let i = 0; i < 16; i++) {
      const x = -38 + r() * 76
      const z = -38 + r() * 76
      if (Math.abs(x) < 18 && z > -26 && z < 24) continue
      put(root, rbox(0.9, 1.3, 0.25, 0.2), std('#8a8a9a'), x, 0.6, z)
    }
  } else if (biome === 'volcano') {
    ring(26, 22, 44, (x, z, k) => tree(x, z, k, '#3aa84a', '#6a4a2a', 'palm'))
    // the volcano: a big cone with a lava glow in its mouth and smoke
    put(root, lathe([[0, 0], [22, 0], [14, 14], [6, 26], [4.5, 27]], 32), std('#5a3a2a', { roughness: 0.95 }), -6, 0, -78)
    put(root, new CircleGeometry(4.6, 24).rotateX(-Math.PI / 2), glow('#ff5a1a'), -6, 26.9, -78)
  } else if (biome === 'snow') {
    // snowy pines, snowmen, icy rocks
    ring(28, 22, 44, (x, z, k) => {
      tree(x, z, k, '#2f7a4a', '#6a4a2a', 'cone')
      put(root, new ConeGeometry(1.2, 0.7, 10), std('#ffffff'), x, 3.6 + k * 1.5 + 1.6, z)
    })
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.4
      const x = Math.cos(a) * 30
      const z = Math.sin(a) * 30
      put(root, new SphereGeometry(0.9, 14, 10), std('#ffffff'), x, 0.8, z)
      put(root, new SphereGeometry(0.65, 14, 10), std('#ffffff'), x, 2.0, z)
      put(root, new SphereGeometry(0.45, 14, 10), std('#ffffff'), x, 2.95, z)
      put(root, new ConeGeometry(0.08, 0.4, 8).rotateX(Math.PI / 2), std('#ff8a1a'), x, 2.95, z + 0.55)
      for (const s of [-1, 1]) put(root, new SphereGeometry(0.06, 6, 5), std('#1a1a22'), x + s * 0.15, 3.1, z + 0.4)
      solidCyl(0.9, 3, x, z)
    }
  } else if (biome === 'time') {
    // floating clock faces + hourglasses on a checker plain
    for (let i = 0; i < 14; i++) {
      const a = r() * TAU
      const d = 22 + r() * 22
      const x = Math.cos(a) * d
      const z = Math.sin(a) * d
      const face = new Group()
      face.position.set(x, 5 + r() * 10, z)
      put(face, new CylinderGeometry(1.4, 1.4, 0.2, 24).rotateX(Math.PI / 2), std('#fff8e8', { emissive: '#7cf0ff', emissiveIntensity: 0.15 }))
      put(face, new TorusGeometry(1.42, 0.1, 6, 24), std('#ffcf3a', { metalness: 0.7 }))
      const hand = put(face, new BoxGeometry(0.08, 1.1, 0.05).translate(0, 0.5, 0), std('#1a1a22'), 0, 0, 0.14)
      face.rotation.y = r() * TAU
      live.add(face)
      spinners.push([hand, 'z', -(0.5 + r() * 3)])
      spinners.push([face, 'y', 0.2 + r() * 0.3])
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2
      const x = Math.cos(a) * 34
      const z = Math.sin(a) * 34
      put(root, lathe([[0.9, 0], [0.15, 1.2], [0.9, 2.4]], 16), new MeshStandardMaterial({ color: '#bfefff', transparent: true, opacity: 0.45, roughness: 0.1 }), x, 0.2, z)
      put(root, new ConeGeometry(0.7, 0.8, 14), std('#ffd84a'), x, 0.6, z)
      solidCyl(0.9, 2.6, x, z)
    }
  } else {
    // town: lamp posts + flower boxes + bunting
    ring(16, 24, 44, (x, z, k) => tree(x, z, k, k > 0.5 ? '#6fd65a' : '#ffb0d8'))
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU
      const x = Math.cos(a) * 22
      const z = Math.sin(a) * 22
      if (Math.abs(x) < 10 && z > 0) continue
      put(root, pole(0.12, 0, 4, 8), std('#2a2a33'), x, 0, z)
      put(root, new SphereGeometry(0.4, 12, 10), glow('#fff2b0'), x, 4.2, z)
    }
  }

  // --- The centrepiece (per family) ---------------------------------------------------------------------------
  {
    const cp = new Group()
    cp.position.set(-24, 0, -20)
    const F = fam.fx
    if (piece === 'barn' || piece === 'ranch') {
      put(cp, rbox(10, 7, 8, 0.2), std('#d6283a'), 0, 3.5, 0)
      put(cp, new ConeGeometry(7.6, 3.6, 4).rotateY(Math.PI / 4), std('#7a3a2a'), 0, 8.8, 0).scale.set(1, 1, 0.75)
      put(cp, new BoxGeometry(4, 4.4, 0.2), std('#ffffff'), 0, 2.2, 4.05)
      put(cp, new CylinderGeometry(2, 2, 11, 18), std('#d8dde6', { metalness: 0.5, roughness: 0.3 }), 8, 5.5, 0)
      put(cp, new SphereGeometry(2, 18, 10, 0, TAU, 0, Math.PI / 2), std('#c8321e'), 8, 11, 0)
      // windmill
      const mill = new Group()
      mill.position.set(-9, 9, 2)
      for (let k = 0; k < 4; k++) put(mill, new BoxGeometry(0.6, 4.5, 0.1).translate(0, 2.3, 0), std('#ffffff')).rotation.z = (k * Math.PI) / 2
      live.add(mill)
      mill.position.x += cp.position.x
      mill.position.z += cp.position.z
      spinners.push([mill, 'z', 1.2])
      put(cp, pole(0.4, 0, 9, 8), std('#ffffff'), -9, 0, 1.6)
      solid(5, 3.5, 4, -24, 3.5, -20)
      solidCyl(2, 11, -16, -20)
    } else if (piece === 'cake') {
      for (let k = 0; k < 3; k++) {
        put(cp, new CylinderGeometry(6 - k * 1.8, 6 - k * 1.8, 2.6, 32), std(['#ffb0d0', '#fff4e4', '#c8783a'][k]), 0, 1.3 + k * 2.6, 0)
        put(cp, new TorusGeometry(6 - k * 1.8, 0.35, 8, 32).rotateX(Math.PI / 2), std('#ffffff'), 0, 2.6 + k * 2.6, 0)
      }
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU
        put(cp, pole(0.15, 7.8, 9.4, 8), std(F[k % F.length]), Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2)
        put(cp, new SphereGeometry(0.22, 8, 6), glow('#ffb02a'), Math.cos(a) * 1.2, 9.6, Math.sin(a) * 1.2)
      }
      put(cp, new SphereGeometry(1, 16, 12), std('#ff2a4a'), 0, 8.6, 0)
      solidCyl(6, 7.8, -24, -20)
    } else if (piece === 'circus') {
      put(cp, new CylinderGeometry(8, 8, 4, 24, 1, true), std('#ffffff', { side: DoubleSide, map: stripes('#ff3a4a', '#ffffff') }), 0, 2, 0)
      put(cp, new ConeGeometry(9, 7, 24, 1, true), std('#ffffff', { side: DoubleSide, map: stripes('#ff3a4a', '#ffd84a') }), 0, 7.5, 0)
      put(cp, pole(0.2, 11, 13, 8), std('#ffd84a'), 0, 0, 0)
      put(cp, new PlaneGeometry(1.6, 1), std('#4fb4ff', { side: DoubleSide }), 0.8, 12.4, 0)
      solidCyl(8, 4, -24, -20)
    } else if (piece === 'castle' || piece === 'tower') {
      const stone = std(piece === 'tower' ? '#8a7ad8' : '#ffe0f0', { roughness: 0.8 })
      if (piece === 'castle') {
        put(cp, rbox(14, 7, 10, 0.2), stone, 0, 3.5, 0)
        for (const [x, z] of [[-7, -5], [7, -5], [-7, 5], [7, 5]]) {
          put(cp, new CylinderGeometry(1.8, 2, 10, 16), stone, x, 5, z)
          put(cp, new ConeGeometry(2.3, 4, 16), std(F[0]), x, 12, z)
        }
        put(cp, rbox(3, 4.5, 0.4, 0.2), std('#8a5a2b'), 0, 2.2, 5.1)
        solid(8.5, 5, 6.5, -24, 5, -20)
      } else {
        put(cp, new CylinderGeometry(3, 3.6, 18, 20), stone, 0, 9, 0)
        put(cp, new ConeGeometry(4.2, 7, 20), std('#3b2aa8'), 0, 21.5, 0)
        for (let k = 0; k < 6; k++) put(cp, new BoxGeometry(0.9, 1.4, 0.2), glow('#ffe14a'), Math.cos(k) * 3.1, 4 + k * 2.4, Math.sin(k) * 3.1).rotation.y = -k + Math.PI / 2
        const orb = put(live, new SphereGeometry(1, 20, 14), new MeshBasicMaterial({ color: '#c8a8ff' }), -24, 27, -20)
        spinners.push([orb, 'bob', 1])
        solidCyl(3.6, 18, -24, -20)
      }
    } else if (piece === 'dojo') {
      for (let k = 0; k < 3; k++) {
        put(cp, rbox(9 - k * 2.4, 2.4, 9 - k * 2.4, 0.1), std('#fff0e0'), 0, 1.2 + k * 3.2, 0)
        put(cp, new ConeGeometry((9 - k * 2.4) * 0.85, 1.6, 4).rotateY(Math.PI / 4), std('#d6283a'), 0, 3.2 + k * 3.2, 0)
      }
      solid(4.5, 5, 4.5, -24, 5, -20)
    } else if (piece === 'treasure' || piece === 'coral') {
      if (piece === 'treasure') {
        const hull = put(cp, lathe([[0, 0], [2.5, 0.4], [3.5, 2], [3.6, 3.4]], 18), std('#6a4a2a'), 0, 0, 0)
        hull.scale.set(1, 1, 2.6)
        hull.rotation.z = 0.35
        put(cp, pole(0.2, 0, 10, 8), std('#5a3a1a'), 0, 0, 0).rotation.z = 0.35
        put(cp, rbox(1.6, 1, 1.1, 0.1), std('#a0602a'), 6, 0.5, 4)
        put(cp, new SphereGeometry(0.8, 12, 8, 0, TAU, 0, Math.PI / 2), glow('#ffd84a'), 6, 1, 4)
        solid(3.6, 2, 9, -24, 2, -20)
      } else {
        for (let k = 0; k < 7; k++) {
          const c = put(cp, new CylinderGeometry(0.4, 0.7, 4 + k, 8), std(['#ff7aa8', '#ffb06a', '#c88aff'][k % 3]), Math.cos(k) * 4, 2 + k / 2, Math.sin(k) * 4)
          c.rotation.z = (k % 3) * 0.3 - 0.3
        }
        put(cp, new SphereGeometry(1.2, 16, 12), new MeshStandardMaterial({ color: '#ffffff', emissive: '#ffd8f0', emissiveIntensity: 0.6, roughness: 0.15 }), 0, 1.2, 0)
        solidCyl(5, 4, -24, -20)
      }
    } else if (piece === 'towers') {
      for (let k = 0; k < 3; k++) {
        put(cp, rbox(5, 14 + k * 6, 5, 0.2), std(F[k % F.length] === '#ffd84a' ? '#4fb4ff' : F[k % F.length]), (k - 1) * 7, (14 + k * 6) / 2, 0)
        solid(2.5, (14 + k * 6) / 2, 2.5, -24 + (k - 1) * 7, (14 + k * 6) / 2, -20)
      }
      put(cp, new CircleGeometry(2, 5), glow('#ffd84a'), 7, 17, 2.6)
    } else if (piece === 'gears') {
      for (let k = 0; k < 3; k++) {
        const gr = new Group()
        gr.position.set(-24 + (k - 1) * 6, 6 + k * 2, -20 - k)
        put(gr, new CylinderGeometry(3 - k * 0.6, 3 - k * 0.6, 0.8, 12).rotateX(Math.PI / 2), std('#b8c4d4', { metalness: 0.7, roughness: 0.3 }))
        for (let t = 0; t < 10; t++) put(gr, new BoxGeometry(0.7, 0.9, 0.8), std('#b8c4d4', { metalness: 0.7, roughness: 0.3 }), Math.cos((t / 10) * TAU) * (3.3 - k * 0.6), Math.sin((t / 10) * TAU) * (3.3 - k * 0.6), 0).rotation.z = (t / 10) * TAU
        live.add(gr)
        spinners.push([gr, 'z', k % 2 ? -0.8 : 0.8])
      }
      put(cp, rbox(8, 3, 4, 0.2), std('#7f8ea6'), 0, 1.5, 0)
      solid(4, 1.5, 2, -24, 1.5, -20)
    } else if (piece === 'pods' || piece === 'base') {
      for (let k = 0; k < 4; k++) {
        const x = (k % 2) * 8 - 4
        const z = Math.floor(k / 2) * 8 - 4
        put(cp, new SphereGeometry(3, 20, 12, 0, TAU, 0, Math.PI / 2), piece === 'pods' ? new MeshStandardMaterial({ color: F[k % F.length], emissive: F[k % F.length], emissiveIntensity: 0.25, transparent: true, opacity: 0.7 }) : std('#e8ecf4'), x, 0, z)
        solidCyl(2.6, 2.6, -24 + x, -20 + z)
      }
      put(cp, pole(0.15, 0, 12, 6), std('#ffffff'), 0, 0, 0)
      const dish = new Group()
      dish.position.set(-24, 12, -20)
      put(dish, new SphereGeometry(1.6, 16, 8, 0, TAU, 0, Math.PI / 3).rotateX(Math.PI / 2), std('#ffffff', { side: DoubleSide }))
      live.add(dish)
      spinners.push([dish, 'y', 0.6])
    } else if (piece === 'manor' || piece === 'mansion') {
      put(cp, rbox(12, 9, 9, 0.2), std('#3a2a4a'), 0, 4.5, 0)
      put(cp, new ConeGeometry(8, 5, 4).rotateY(Math.PI / 4), std('#1a1424'), 0, 11.5, 0).scale.set(1, 1, 0.8)
      put(cp, new CylinderGeometry(1.6, 1.6, 14, 12), std('#3a2a4a'), 6, 7, 3)
      put(cp, new ConeGeometry(2.2, 4, 12), std('#1a1424'), 6, 16, 3)
      for (let k = 0; k < 6; k++) put(cp, new BoxGeometry(1.2, 1.6, 0.2), glow(piece === 'manor' ? '#ff8a3a' : '#9fffd8'), -4 + (k % 3) * 4, 3 + Math.floor(k / 3) * 3.5, 4.6)
      solid(6, 4.5, 4.5, -24, 4.5, -20)
    } else if (piece === 'eggs' || piece === 'peaks') {
      put(cp, new TorusGeometry(4, 1.4, 10, 24).rotateX(Math.PI / 2), std('#a07a4a', { roughness: 1 }), 0, 1, 0)
      for (let k = 0; k < 3; k++) put(cp, new SphereGeometry(1.3, 16, 12).scale(1, 1.35, 1), std(['#fff4e0', '#ffe0a0', '#d0ffd0'][k], { roughness: 0.4 }), Math.cos(k * 2.1) * 1.6, 1.8, Math.sin(k * 2.1) * 1.6)
      if (piece === 'peaks') for (let k = 0; k < 3; k++) put(cp, new ConeGeometry(4, 12 + k * 4, 6), std('#5a4a4a', { roughness: 1 }), 10 + k * 5, (12 + k * 4) / 2, -8 - k * 4)
      solidCyl(5, 2, -24, -20)
    } else if (piece === 'igloo') {
      put(cp, new SphereGeometry(6, 24, 14, 0, TAU, 0, Math.PI / 2), std('#f4fbff', { roughness: 0.4 }), 0, 0, 0)
      put(cp, new CylinderGeometry(2, 2, 3.4, 18, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), std('#e8f4ff'), 0, 0, 6)
      for (let k = 0; k < 4; k++) put(cp, new TorusGeometry(6 - k * 0.05, 0.06, 4, 40, Math.PI * 2).rotateX(Math.PI / 2), std('#c8dcf0'), 0, 1.4 + k * 1.3, 0).scale.setScalar(Math.cos(Math.asin((1.4 + k * 1.3) / 6)))
      for (let k = 0; k < 3; k++) put(cp, new ConeGeometry(4 + k, 10 + k * 5, 6), std('#e8f0ff', { roughness: 0.6 }), -12 - k * 7, (10 + k * 5) / 2, -10 - k * 4)
      solidCyl(5.6, 4, -24, -20)
    } else if (piece === 'clocktower') {
      put(cp, rbox(5, 16, 5, 0.2), std('#4a3a8a'), 0, 8, 0)
      put(cp, new ConeGeometry(4, 5, 4).rotateY(Math.PI / 4), std('#2ad1c0'), 0, 18.5, 0)
      for (const [rx, ry, x, z] of [[0, 0, 0, 2.55], [0, Math.PI, 0, -2.55], [0, Math.PI / 2, 2.55, 0], [0, -Math.PI / 2, -2.55, 0]]) {
        const f = new Group()
        f.position.set(-24 + x, 12, -20 + z)
        f.rotation.set(rx, ry, 0)
        put(f, new CylinderGeometry(1.8, 1.8, 0.15, 28).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: '#fff8e8', emissive: '#7cf0ff', emissiveIntensity: 0.4 }))
        const hand = put(f, new BoxGeometry(0.12, 1.4, 0.06).translate(0, 0.65, 0), std('#1a1a22'), 0, 0, 0.12)
        live.add(f)
        spinners.push([hand, 'z', -1.5])
      }
      solid(2.5, 8, 2.5, -24, 8, -20)
    } else if (piece === 'rainbow') {
      for (let k = 0; k < 5; k++) put(cp, new SphereGeometry(3 + (k % 2), 14, 10), std('#ffffff', { roughness: 1 }), (k - 2) * 3.5, 2 + (k % 2), 0)
      put(cp, new CylinderGeometry(2, 2.4, 10, 16), std('#ffe0f4'), 0, 6, 0)
      put(cp, new ConeGeometry(2.8, 5, 16), std('#c79bff'), 0, 13.5, 0)
      solidCyl(4, 4, -24, -20)
    }
    root.add(cp)
  }

  // --- Bounce pads ----------------------------------------------------------------------------------
  const bounces = []
  {
    const look = { space: ['#b8a8ff', 'crater'], sea: ['#ff9ab8', 'clam'], sky: ['#ffffff', 'cloud'], farm: ['#e8c36a', 'hay'], castle: ['#ff9ad0', 'jelly'], spooky: ['#9fffd8', 'jelly'], volcano: ['#ff5a4a', 'mushroom'], town: ['#4fb4ff', 'tramp'], snow: ['#ffffff', 'cloud'], time: ['#7cf0ff', 'jelly'] }[biome]
    const at = [[-6, 30], [6, 34], [22, 12]]
    for (const [x, z] of at) {
      const g = new Group()
      g.position.set(x, 0, z)
      if (look[1] === 'mushroom') {
        put(g, pole(0.4, 0, 1.0, 10), std('#fff4e0'), 0, 0, 0)
        put(g, new SphereGeometry(1.6, 18, 10, 0, TAU, 0, Math.PI / 2), std(look[0]), 0, 0.95, 0).scale.y = 0.6
        for (let k = 0; k < 5; k++) put(g, new SphereGeometry(0.2, 8, 6), std('#ffffff'), Math.cos(k * 1.3) * 0.9, 1.6, Math.sin(k * 1.3) * 0.9)
      } else if (look[1] === 'cloud') {
        for (let k = 0; k < 4; k++) put(g, new SphereGeometry(1.0, 12, 10), std('#ffffff', { roughness: 1 }), Math.cos(k * 1.6) * 0.8, 0.6, Math.sin(k * 1.6) * 0.8).scale.y = 0.55
      } else if (look[1] === 'hay') {
        put(g, new CylinderGeometry(1.4, 1.4, 1.1, 18).rotateZ(Math.PI / 2), std(look[0], { roughness: 1 }), 0, 0.8, 0)
      } else {
        put(g, new CylinderGeometry(1.6, 1.7, 0.8, 24), std(look[0], { roughness: 0.3, transparent: look[1] === 'jelly', opacity: 0.8 }), 0, 0.4, 0)
      }
      live.add(g)
      colliders.push(world.createCollider(RAPIER.ColliderDesc.cylinder(0.55, 1.5).setTranslation(O.x + x, 0.55, O.z + z)))
      bounces.push({ x: O.x + x, z: O.z + z, top: 1.1, mesh: g, dip: 0, dipV: 0 })
    }
  }

  // --- Props to kick about ---------------------------------------------------------------------------------
  const props = []
  {
    const kind = { farm: 'hay', sea: 'barrel', space: 'rock', sky: 'ball', castle: 'ball', spooky: 'pumpkin', volcano: 'egg', town: 'ball', snow: 'ball', time: 'rock' }[biome]
    for (let i = 0; i < 8; i++) {
      const x = -12 + (i % 4) * 8 + r() * 2
      const z = 26 + Math.floor(i / 4) * 6 + r() * 2
      let mesh
      let shape
      if (kind === 'hay' || kind === 'barrel') {
        mesh = new Mesh(new CylinderGeometry(0.6, 0.6, 1.1, 14), std(kind === 'hay' ? '#e8c36a' : '#8a5a2b', { roughness: 1 }))
        shape = RAPIER.ColliderDesc.cylinder(0.55, 0.6)
      } else if (kind === 'rock') {
        mesh = new Mesh(new IcosahedronGeometry(0.7, 0), std('#a8a0c0'))
        shape = RAPIER.ColliderDesc.ball(0.65)
      } else if (kind === 'egg') {
        mesh = new Mesh(new SphereGeometry(0.6, 14, 10).scale(1, 1.3, 1), std(['#fff4e0', '#d0ffd0', '#ffe0a0'][i % 3]))
        shape = RAPIER.ColliderDesc.ball(0.65)
      } else if (kind === 'pumpkin') {
        mesh = new Mesh(new SphereGeometry(0.7, 14, 10).scale(1.2, 0.85, 1.2), std('#ff8a1a'))
        shape = RAPIER.ColliderDesc.ball(0.7)
      } else {
        mesh = new Mesh(new SphereGeometry(0.6, 16, 12), std(fam.fx[i % fam.fx.length], { roughness: 0.3 }))
        shape = RAPIER.ColliderDesc.ball(0.6)
      }
      mesh.castShadow = true
      scene.add(mesh)
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(O.x + x, 1.2, O.z + z).setLinearDamping(0.4).setAngularDamping(0.5).setCanSleep(true))
      world.createCollider(shape.setDensity(0.2).setFriction(0.6).setRestitution(kind === 'ball' ? 0.7 : 0.25), body)
      bodies.push(body)
      props.push({ mesh, body, prevV: 0, cool: 0, kind })
    }
  }

  // --- Treasures -------------------------------------------------------------------------------------
  const treasures = []
  {
    const geo = biome === 'space' ? new OctahedronGeometry(0.45) : biome === 'sea' ? new CylinderGeometry(0.45, 0.45, 0.12, 20).rotateX(Math.PI / 2) : new OctahedronGeometry(0.42)
    const col = biome === 'sea' ? '#ffd84a' : fam.fx[0]
    const mat = new MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.2 })
    const halo = new MeshBasicMaterial({ color: col, transparent: true, opacity: 0.25, blending: AdditiveBlending, depthWrite: false })
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + r()
      const d = 18 + r() * 22
      const x = Math.cos(a) * d
      const z = Math.sin(a) * d
      const m = new Mesh(geo, mat)
      m.add(new Mesh(new SphereGeometry(0.8, 12, 8), halo))
      m.position.set(x, 1.3, z)
      live.add(m)
      treasures.push({ m, x: O.x + x, z: O.z + z, got: false })
    }
  }

  // --- Bake, add, ambient -----------------------------------------------------------------------------------
  const baked = bake(root, true)
  baked.position.copy(root.position)
  baked.traverse((o) => {
    if (o.isMesh) o.receiveShadow = true
  })
  for (const c of [...root.children]) if (c.isSprite) baked.add(c)
  scene.add(baked, live)
  root.traverse((o) => {
    if (o.isMesh) o.geometry.dispose()
  })

  let ambIn = 0
  function ambient(dt, focus) {
    ambIn -= dt
    if (ambIn > 0) return
    ambIn = 0.08
    const x = focus.x + (Math.random() - 0.5) * 30
    const z = focus.z + (Math.random() - 0.5) * 30
    const k = B.fx
    if (k === 'twinkle') fx.trail(x, 2 + Math.random() * 10, z, { glow: true, color: Math.random() < 0.5 ? '#ffffff' : fam.fx[0], size: 0.12, size1: 0.02, life: 2, vy: 0, alpha: 1, grav: 0, fadeIn: 0.5 })
    else if (k === 'bubbles') fx.trail(x, 0.2, z, { glow: true, color: '#bff4ff', size: 0.18, size1: 0.3, life: 3, vy: 0.9, alpha: 0.6, grav: -0.1 })
    else if (k === 'leaves') fx.trail(x, 8 + Math.random() * 4, z, { color: ['#7ad84a', '#ffd84a', '#ff9a3a'][Math.floor(Math.random() * 3)], size: 0.18, size1: 0.18, life: 5, vx: 0.6, vy: -1, alpha: 0.9, grav: 0, drag: 0 })
    else if (k === 'wisps') fx.trail(x, 0.6 + Math.random() * 2, z, { glow: true, color: '#9fffd8', size: 0.25, size1: 0.05, life: 3, vy: 0.3, alpha: 0.7, grav: -0.05 })
    else if (k === 'embers') fx.trail(x, 0.3, z, { glow: true, color: Math.random() < 0.5 ? '#ff8a2a' : '#ffd84a', size: 0.1, size1: 0.02, life: 2.5, vy: 1.6, alpha: 1, grav: -0.2 })
    else if (k === 'snow') {
      for (let i = 0; i < 3; i++) fx.trail(focus.x + (Math.random() - 0.5) * 30, 10 + Math.random() * 4, focus.z + (Math.random() - 0.5) * 30, { color: '#ffffff', size: 0.16, size1: 0.16, life: 6, vx: 0.3, vy: -1.6, alpha: 0.95, grav: 0, drag: 0 })
    } else if (k === 'clocks') fx.trail(x, 0.5 + Math.random() * 6, z, { glow: true, color: Math.random() < 0.5 ? '#7cf0ff' : '#c79bff', size: 0.18, size1: 0.02, life: 2, vx: (Math.random() - 0.5) * 2, vy: 0.2, vz: (Math.random() - 0.5) * 2, alpha: 1, grav: 0, drag: 0.3 })
    else if (k === 'sparkles') fx.trail(x, 1 + Math.random() * 5, z, { glow: true, color: fam.fx[Math.floor(Math.random() * fam.fx.length)], size: 0.14, size1: 0.02, life: 1.6, vy: -0.2, alpha: 1, grav: 0 })
    else fx.trail(x, 7 + Math.random() * 3, z, { glow: true, color: ['#ff4f6d', '#ffd84a', '#4fd6ff', '#7cff6b'][Math.floor(Math.random() * 4)], size: 0.12, size1: 0.12, life: 4, vy: -1.2, alpha: 1, grav: 0, drag: 0 })
    // the volcano smokes
    if (biome === 'volcano' && Math.random() < 0.4) fx.puff(O.x - 6 + (Math.random() - 0.5) * 6, 28, O.z - 78, { count: 1, color: '#6a5a5a', size: 3, grow: 3, alpha: 0.5, up: 3, life: 5, speed: 0.6 })
  }

  return {
    famId,
    fam,
    biome,
    pad,
    spawn: { x: pad.x, y: 0.3, z: pad.z + 4 },
    spots,
    bounces,
    props,
    treasures,
    gravity: B.gravity,
    music: B.music,
    contains: (x, z) => Math.hypot(x - O.x, z - O.z) < WORLD_R + 20,
    update(dt, t, focus) {
      for (const [o, ax, k] of spinners) {
        if (ax === 'bob') o.position.y = 27 + Math.sin(t * k * 1.5) * 0.8
        else o.rotation[ax] += dt * k
      }
      for (const tr of treasures) {
        if (tr.got) continue
        tr.m.rotation.y += dt * 2.4
        tr.m.position.y = 1.3 + Math.sin(t * 2.2 + tr.x) * 0.25
      }
      for (const p of props) {
        const q = p.body.translation()
        const ro = p.body.rotation()
        p.mesh.position.set(q.x, q.y, q.z)
        p.mesh.quaternion.set(ro.x, ro.y, ro.z, ro.w)
      }
      ambient(dt, focus)
    },
    clear() {
      for (const c of colliders) world.removeCollider(c, false)
      for (const b of bodies) world.removeRigidBody(b)
      for (const g of [baked, live]) {
        g.removeFromParent()
        g.traverse((o) => {
          if (o.isMesh) {
            o.geometry.dispose()
            o.material.dispose?.()
          }
          if (o.isSprite) o.material.map?.dispose()
        })
      }
      for (const s of [live.userData.sign, live.userData.photoSign]) {
        s?.removeFromParent()
        s?.material.map?.dispose()
      }
      for (const p of props) {
        p.mesh.removeFromParent()
        p.mesh.geometry.dispose()
      }
    },
  }
}

function stripes(a, b) {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 8
  const x = c.getContext('2d')
  for (let i = 0; i < 16; i++) {
    x.fillStyle = i % 2 ? a : b
    x.fillRect(i * 8, 0, 8, 8)
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = RepeatWrapping
  return t
}
