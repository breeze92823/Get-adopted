// Sunday-best outfits (WARDROBE in config): procedural pieces worn on any avatar.
//   head group  - hat + glasses, pinned to the neck bone at the top of the head (like suitcase.js wearHat:
//                 its origin is 0.13 m under the crown, +Z = the face)
//   body group  - neckwear on the chest + capes / wings on the back, pinned to the upper spine
//   aura        - a particle colour list (main.js trails it while you move)
// An outfit is a code: "o-" + one char per slot (hat, neck, eyes, back, aura) + the colour index, so it
// fits the presence `hat` field and every other kid sees your look (remote.js).
import { Box3, BoxGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { OUTFIT_COLORS, WARDROBE, WARDROBE_SLOTS } from '../config.js'

const SLOT_IDS = WARDROBE_SLOTS.map((s) => s.id)
export const DEFAULT_OUTFIT = { hat: 'b', neck: 'b', eyes: '0', back: '0', aura: '0', color: 0 }

export function encodeOutfit(o) {
  return `o-${SLOT_IDS.map((k) => o[k] ?? '0').join('')}${(o.color ?? 0).toString(36)}`
}
export function decodeOutfit(code) {
  if (typeof code !== 'string' || !code.startsWith('o-') || code.length < 2 + SLOT_IDS.length) return null
  const o = {}
  SLOT_IDS.forEach((k, i) => {
    const c = code[2 + i]
    o[k] = WARDROBE[k].some((it) => it.id === c) ? c : '0'
  })
  o.color = Math.min(OUTFIT_COLORS.length - 1, parseInt(code[2 + SLOT_IDS.length] ?? '0', 36) || 0)
  return o
}
export const itemOf = (slot, id) => WARDROBE[slot].find((it) => it.id === id) ?? WARDROBE[slot][0]
export const auraColors = (o) => (o && o.aura !== '0' ? itemOf('aura', o.aura).colors ?? null : null)

const M = (c, e) => new MeshStandardMaterial({ color: c, roughness: 0.5, ...e })
function add(g, geo, mat, x = 0, y = 0, z = 0) {
  const m = new Mesh(geo, mat)
  m.position.set(x, y, z)
  m.castShadow = true
  g.add(m)
  return m
}

// --- The pieces (head frame: y 0 = just under the crown, the face ~0.26 in front, eyes at y ~-0.17) --------
function hat(g, id, col) {
  const gold = M('#ffcf3a', { metalness: 0.7, roughness: 0.25 })
  if (id === 'b') {
    // a big bow on top, tilted
    const bow = new Group()
    bow.position.set(0.14, 0.17, 0)
    bow.rotation.z = -0.35
    for (const s of [-1, 1]) add(bow, new ConeGeometry(0.13, 0.22, 4).rotateZ((s * Math.PI) / 2), M(col), s * 0.1, 0, 0)
    add(bow, new SphereGeometry(0.06, 10, 8), M(col), 0, 0, 0)
    g.add(bow)
  } else if (id === 'f') {
    add(g, new TorusGeometry(0.27, 0.035, 6, 24).rotateX(Math.PI / 2), M('#5ccf4a'), 0, 0.12, 0)
    const cols = [col, '#ffffff', '#ffd84a', '#ff9ad0']
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2
      add(g, new SphereGeometry(0.055, 8, 6), M(cols[k % 4]), Math.cos(a) * 0.27, 0.15, Math.sin(a) * 0.27)
    }
  } else if (id === 'p') {
    add(g, new ConeGeometry(0.17, 0.42, 16), M(col), 0.03, 0.33, 0).rotation.z = -0.15
    add(g, new SphereGeometry(0.06, 8, 6), M('#ffffff'), 0.06, 0.55, 0)
  } else if (id === 'r') {
    add(g, new CylinderGeometry(0.3, 0.29, 0.09, 20).scale(1, 1, 0.95), M(col, { roughness: 0.9 }), -0.04, 0.17, 0).rotation.z = 0.25
    add(g, new SphereGeometry(0.03, 6, 5), M(col), -0.03, 0.24, 0)
  } else if (id === 't') {
    add(g, new CylinderGeometry(0.36, 0.36, 0.03, 24), M('#1b1b24'), 0, 0.14, 0)
    add(g, new CylinderGeometry(0.22, 0.23, 0.42, 24), M('#1b1b24'), 0, 0.35, 0)
    add(g, new CylinderGeometry(0.235, 0.235, 0.07, 24), M(col), 0, 0.2, 0)
  } else if (id === 'c') {
    const brim = add(g, new CylinderGeometry(0.42, 0.42, 0.03, 24).scale(1, 1, 0.8), M('#8a5a2b'), 0, 0.14, 0)
    brim.rotation.x = 0.08
    add(g, new CylinderGeometry(0.2, 0.25, 0.26, 20), M('#8a5a2b'), 0, 0.28, 0)
    add(g, new CylinderGeometry(0.255, 0.255, 0.05, 20), M(col), 0, 0.2, 0)
  } else if (id === 'e') {
    for (const s of [-1, 1]) {
      const ear = add(g, new SphereGeometry(0.07, 10, 8).scale(0.8, 3.4, 0.5), M('#ffffff'), s * 0.12, 0.34, -0.02)
      ear.rotation.z = -s * 0.15
      add(ear, new SphereGeometry(0.05, 8, 6).scale(0.7, 3, 0.3), M('#ffb0c8'), 0, 0, 0.02)
    }
  } else if (id === 'i') {
    for (let k = 0; k < 7; k++) {
      const a = Math.PI * 0.2 + (k / 6) * Math.PI * 0.6
      add(g, new ConeGeometry(0.035, 0.1 + (k === 3 ? 0.06 : 0), 6), gold, Math.cos(a) * 0.22, 0.17, Math.sin(a) * 0.22)
    }
    add(g, new TorusGeometry(0.22, 0.018, 6, 24, Math.PI * 0.7).rotateX(Math.PI / 2).rotateY(-Math.PI * 0.15), gold, 0, 0.13, 0)
    add(g, new SphereGeometry(0.03, 8, 6), M(col, { emissive: col, emissiveIntensity: 0.6 }), 0, 0.22, 0.22)
  } else if (id === 'k') {
    add(g, new CylinderGeometry(0.25, 0.23, 0.16, 20, 1, true), M('#ffcf3a', { metalness: 0.7, roughness: 0.25, side: DoubleSide }), 0, 0.2, 0)
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2
      add(g, new ConeGeometry(0.05, 0.14, 6), gold, Math.cos(a) * 0.24, 0.33, Math.sin(a) * 0.24)
      add(g, new SphereGeometry(0.03, 6, 5), M(k % 2 ? '#ff2a4a' : '#3aa0ff', { emissive: '#ffffff', emissiveIntensity: 0.2 }), Math.cos(a) * 0.25, 0.2, Math.sin(a) * 0.25)
    }
  }
}
function eyes(g, id) {
  const frame = M(id === 'h' ? '#ff3a7a' : id === 's' ? '#ffcf3a' : '#2a2a33', { metalness: 0.3 })
  const lens = M(id === 'r' || id === 'm' ? '#bfefff' : '#2a1a3a', { transparent: true, opacity: id === 'r' || id === 'm' ? 0.35 : 0.85, roughness: 0.1 })
  const y = -0.17
  const z = 0.27
  const sides = id === 'm' ? [1] : [-1, 1]
  for (const s of sides) {
    const x = s * 0.1
    if (id === 'h') {
      for (const d of [-1, 1]) add(g, new SphereGeometry(0.04, 10, 8).scale(1, 1, 0.3), lens, x + d * 0.025, y + 0.01, z)
      add(g, new ConeGeometry(0.06, 0.06, 4).rotateZ(Math.PI).scale(1.1, 1, 0.3), lens, x, y - 0.035, z)
    } else if (id === 's') {
      add(g, new CylinderGeometry(0.075, 0.075, 0.02, 5).rotateX(Math.PI / 2), lens, x, y, z)
      add(g, new TorusGeometry(0.075, 0.012, 4, 5).rotateZ(Math.PI / 2), frame, x, y, z + 0.005)
    } else {
      add(g, new CylinderGeometry(0.06, 0.06, 0.015, 18).rotateX(Math.PI / 2), lens, x, y, z)
      add(g, new TorusGeometry(0.062, 0.012, 6, 18), frame, x, y, z + 0.005)
    }
  }
  if (id === 'm') add(g, new CylinderGeometry(0.004, 0.004, 0.25, 4), M('#ffcf3a'), 0.16, y - 0.14, z - 0.02)
  else add(g, new BoxGeometry(0.08, 0.015, 0.015), frame, 0, y + 0.01, z + 0.005)
}
// body frame: y 0 = the base of the neck, +Z = the chest
function neck(g, id, col) {
  if (id === 'b') {
    for (const s of [-1, 1]) add(g, new ConeGeometry(0.07, 0.13, 4).rotateZ((s * Math.PI) / 2), M(col), s * 0.065, -0.04, 0.17)
    add(g, new SphereGeometry(0.035, 8, 6), M(col), 0, -0.04, 0.18)
  } else if (id === 'p') {
    for (let k = 0; k < 13; k++) {
      const a = Math.PI * 0.12 + (k / 12) * Math.PI * 0.76
      add(g, new SphereGeometry(0.028, 8, 6), M('#fffaf0', { roughness: 0.15, metalness: 0.1 }), Math.cos(a) * 0.17, -0.07 - Math.sin(a) * 0.1, Math.sin(a) * 0.17)
    }
  } else if (id === 's') {
    add(g, new TorusGeometry(0.17, 0.06, 8, 20).rotateX(Math.PI / 2), M(col, { roughness: 0.95 }), 0, -0.03, 0.02)
    add(g, new BoxGeometry(0.1, 0.3, 0.05), M(col, { roughness: 0.95 }), 0.08, -0.18, 0.19).rotation.z = 0.15
  } else if (id === 'm') {
    add(g, new BoxGeometry(0.05, 0.2, 0.01), M(col), -0.03, -0.12, 0.17).rotation.z = 0.3
    add(g, new BoxGeometry(0.05, 0.2, 0.01), M(col), 0.03, -0.12, 0.17).rotation.z = -0.3
    add(g, new CylinderGeometry(0.06, 0.06, 0.02, 16).rotateX(Math.PI / 2), M('#ffcf3a', { metalness: 0.8, roughness: 0.2, emissive: '#ffb000', emissiveIntensity: 0.2 }), 0, -0.24, 0.18)
  }
}
function back(g, id, col) {
  if (id === 'c') {
    const cape = add(g, new BoxGeometry(0.55, 0.85, 0.03), M(col, { side: DoubleSide }), 0, -0.45, -0.17)
    cape.rotation.x = 0.12
    g.userData.cape = cape
  } else if (id === 'b' || id === 'a' || id === 'd') {
    const col2 = id === 'a' ? '#ffffff' : id === 'd' ? '#a8122a' : col
    const wings = []
    for (const s of [-1, 1]) {
      const w = new Group()
      w.position.set(s * 0.06, -0.2, -0.18)
      if (id === 'b') {
        add(w, new SphereGeometry(0.22, 12, 8).scale(1, 1.2, 0.1), M(col2, { side: DoubleSide, transparent: true, opacity: 0.85 }), s * 0.2, 0.08, 0)
        add(w, new SphereGeometry(0.15, 12, 8).scale(1, 1, 0.1), M('#ffd84a', { side: DoubleSide }), s * 0.16, -0.2, 0)
      } else if (id === 'a') {
        for (let k = 0; k < 4; k++) add(w, new SphereGeometry(0.11, 10, 8).scale(2.2, 0.7, 0.4), M(col2, { roughness: 0.9 }), s * (0.18 + k * 0.05), 0.12 - k * 0.1, 0)
      } else {
        add(w, new ConeGeometry(0.32, 0.6, 3).rotateZ((-s * Math.PI) / 2).scale(1, 1, 0.08), M(col2, { side: DoubleSide }), s * 0.3, 0.05, 0)
      }
      g.add(w)
      wings.push([w, s])
    }
    g.userData.wings = wings
  }
}

// Wears outfit `o` on `avatar` (inside playerGroup). Returns the head group, with the body group in
// userData.extra; takeOff(head) removes both.
const box = new Box3()
const v = new Vector3()
export function wearOutfit(avatar, playerGroup, o) {
  const col = OUTFIT_COLORS[o.color ?? 0] ?? OUTFIT_COLORS[0]
  const head = new Group()
  const body = new Group()
  hat(head, o.hat, col)
  if (o.eyes !== '0') eyes(head, o.eyes)
  neck(body, o.neck, col)
  back(body, o.back, col)
  head.userData.extra = body
  body.userData.isOutfit = true
  // place both in the avatar's bind pose, then pin them to their bones
  playerGroup.updateMatrixWorld(true)
  box.setFromObject(avatar)
  const base = playerGroup.position.y
  const top = base + Math.min(2.2, Math.max(1.5, box.max.y - base))
  const h = top - base
  head.position.set(playerGroup.position.x, top - 0.13, playerGroup.position.z)
  head.rotation.set(0, playerGroup.rotation.y, 0)
  playerGroup.parent.add(head)
  head.updateMatrixWorld(true)
  ;(avatar.nodes?.Neck1 ?? avatar).attach(head)
  v.set(0, h * 0.7, 0)
  playerGroup.localToWorld(v)
  body.position.copy(v)
  body.rotation.set(0, playerGroup.rotation.y, 0)
  playerGroup.parent.add(body)
  body.updateMatrixWorld(true)
  ;(avatar.nodes?.Spine2 ?? avatar.nodes?.Spine1 ?? avatar).attach(body)
  return head
}
export function takeOff(head) {
  if (!head) return
  const parts = [head, head.userData.extra]
  for (const g of parts) {
    if (!g) continue
    g.removeFromParent()
    g.traverse((m) => {
      if (m.isMesh) {
        m.geometry.dispose()
        m.material.dispose()
      }
    })
  }
}
// Capes sway and wings flap (speed m/s, t s).
export function animateOutfit(head, t, speed) {
  const body = head?.userData.extra
  if (!body) return
  const k = Math.min(1, speed / 6)
  if (body.userData.cape) body.userData.cape.rotation.x = 0.12 + k * 0.7 + Math.sin(t * (4 + k * 8)) * (0.04 + k * 0.08)
  for (const [w, s] of body.userData.wings ?? []) w.rotation.y = s * (0.2 + Math.sin(t * (3 + k * 10)) * (0.2 + k * 0.25))
}
