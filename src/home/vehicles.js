// The family's ride home (FAMILY_WORLD kind): car, carriage, sky-ship, saucer, rocket, jet or dragon,
// all cartoon-sized (~5 m), all able to fly, painted in the family's colours. Forward is +Z. Each has
// open seats on top: `seats[0]` is yours, `seats[1..2]` the grown-ups' (local positions, cushion height).
// update(dt, t, power) animates the moving parts (wheels, wings, lights, flames); power 0..1 = how hard
// it's going (flames + exhaust + wing beat).
import { AdditiveBlending, BoxGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, TorusGeometry } from 'three'
import { rbox, lathe } from '../detail.js'

const std = (color, extra) => new MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05, ...extra })
const add = (g, geo, mat, x = 0, y = 0, z = 0) => {
  const m = new Mesh(geo, mat)
  m.position.set(x, y, z)
  m.castShadow = true
  g.add(m)
  return m
}
function seatMesh(g, mat, x, y, z) {
  add(g, rbox(0.8, 0.18, 0.7, 0.06), mat, x, y - 0.09, z)
  add(g, rbox(0.8, 0.7, 0.16, 0.06), mat, x, y + 0.25, z - 0.38)
}

export function makeVehicle(kind, fam) {
  const g = new Group()
  const body = std(fam.shirt === '#ffffff' ? fam.fx[1] ?? '#ff9ad0' : fam.shirt)
  const trim = std(fam.fx[0], { metalness: 0.3, roughness: 0.3 })
  const dark = std('#2a2a33', { roughness: 0.6 })
  const glass = new MeshStandardMaterial({ color: '#bfefff', transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false })
  const cushion = std('#fff4ea', { roughness: 0.9 })
  const flameMat = new MeshBasicMaterial({ color: '#ffb02a', transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false })
  const spin = [] // [mesh, axis, speed]
  const flames = []
  const flaps = [] // [mesh, side]
  let seats = []
  let exhaust = [] // local points the exhaust / sparkles come from
  let lights = null

  if (kind === 'car') {
    add(g, rbox(2.8, 1.1, 5, 0.35, 3), body, 0, 0.95, 0)
    add(g, rbox(2.9, 0.25, 5.1, 0.1), trim, 0, 0.55, 0)
    add(g, rbox(2.4, 0.9, 0.18, 0.06), glass, 0, 1.85, 1.2) // windscreen
    for (const [x, z] of [[-1.35, 1.6], [1.35, 1.6], [-1.35, -1.6], [1.35, -1.6]]) {
      const w = add(g, new CylinderGeometry(0.55, 0.55, 0.45, 18).rotateZ(Math.PI / 2), dark, x, 0.55, z)
      add(w, new CylinderGeometry(0.3, 0.3, 0.47, 12), trim, 0, 0, 0).rotation.z = Math.PI / 2
      spin.push([w, 'x', 1])
    }
    for (const s of [-1, 1]) add(g, new SphereGeometry(0.18, 10, 8), std('#fff6c0', { emissive: '#fff0a0', emissiveIntensity: 1.2 }), s * 0.9, 1.0, 2.52)
    seats = [{ x: 0, y: 1.55, z: 0.35 }, { x: -0.65, y: 1.55, z: -1.2 }, { x: 0.65, y: 1.55, z: -1.2 }]
    exhaust = [{ x: 0.8, y: 0.5, z: -2.6 }]
    // a little roof treat: a cupcake for the chefs, a big bow otherwise
    add(g, new SphereGeometry(0.5, 14, 10), trim, 0, 2.5, -2.2).scale.set(1, 0.8, 1)
  } else if (kind === 'carriage') {
    const shell = add(g, new SphereGeometry(1.9, 24, 18, 0, Math.PI * 2, Math.PI * 0.32, Math.PI * 0.68), body, 0, 2.2, 0)
    shell.scale.set(1, 0.85, 1.3)
    shell.material.side = DoubleSide
    add(g, new TorusGeometry(1.55, 0.09, 8, 32).rotateX(Math.PI / 2), trim, 0, 2.15, 0).scale.set(1, 1.3, 1)
    for (const [x, z] of [[-1.7, 1.4], [1.7, 1.4], [-1.7, -1.4], [1.7, -1.4]]) {
      const w = new Group()
      w.position.set(x, 0.85, z)
      add(w, new TorusGeometry(0.8, 0.08, 8, 24).rotateY(Math.PI / 2), trim)
      for (let k = 0; k < 6; k++) add(w, new BoxGeometry(0.05, 1.55, 0.05), trim).rotation.x = (k / 6) * Math.PI
      g.add(w)
      spin.push([w, 'x', 1])
    }
    // little wings: it flies
    for (const s of [-1, 1]) {
      const wing = new Group()
      wing.position.set(s * 1.8, 2.3, -0.2)
      const fm = add(wing, new SphereGeometry(1, 12, 8).scale(1.3, 0.12, 0.7), std(fam.fx[0], { roughness: 0.8 }), s * 1.2, 0, 0)
      fm.rotation.z = s * 0.2
      g.add(wing)
      flaps.push([wing, s])
    }
    seats = [{ x: 0, y: 1.25, z: 0.7 }, { x: -0.65, y: 1.25, z: -0.75 }, { x: 0.65, y: 1.25, z: -0.75 }]
    exhaust = [{ x: 0, y: 0.6, z: -2.2 }]
  } else if (kind === 'ship') {
    const hull = add(g, lathe([[0, 0], [1.2, 0.15], [1.7, 0.7], [1.85, 1.5], [1.75, 1.7]], 20), std('#8a5a2b', { roughness: 0.7 }), 0, 0, 0)
    hull.scale.set(1, 1, 2.2)
    add(g, new CylinderGeometry(1.7, 1.7, 0.1, 20).scale(1, 1, 2.1), std('#c89a62'), 0, 1.45, 0)
    add(g, new TorusGeometry(1.75, 0.1, 6, 28).rotateX(Math.PI / 2).scale(1, 2.1, 1), trim, 0, 1.75, 0)
    add(g, new CylinderGeometry(0.12, 0.15, 6, 10), std('#6a4a2a'), 0, 4.4, -0.6)
    const sail = add(g, new PlaneGeometry(3.2, 2.6, 6, 4), std(fam.fx[1] ?? '#ffffff', { side: DoubleSide, roughness: 0.9 }), 0, 4.8, -0.45)
    flaps.push([sail, 0])
    add(g, new PlaneGeometry(0.9, 0.55), std(fam.fx[0], { side: DoubleSide }), 0.45, 7.2, -0.6) // flag
    seats = [{ x: 0, y: 1.6, z: 1.6 }, { x: -0.7, y: 1.6, z: 0.4 }, { x: 0.7, y: 1.6, z: 0.4 }]
    exhaust = [{ x: 0, y: 1, z: -3.6 }]
  } else if (kind === 'saucer') {
    add(g, lathe([[0, 0], [1.2, 0.05], [3.0, 0.45], [3.1, 0.6], [2.2, 0.85], [0, 0.95]], 32), body, 0, 0.9, 0)
    const dome = add(g, new SphereGeometry(1.6, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, 1.8, 0)
    dome.castShadow = false
    lights = new Group()
    lights.position.y = 1.35
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2
      add(lights, new SphereGeometry(0.16, 8, 6), new MeshBasicMaterial({ color: k % 2 ? fam.fx[0] : '#ffffff' }), Math.cos(a) * 2.75, 0, Math.sin(a) * 2.75)
    }
    g.add(lights)
    spin.push([lights, 'y', 0.5])
    for (let k = 0; k < 3; k++) add(g, new CylinderGeometry(0.08, 0.15, 0.9, 8), dark, Math.cos(k * 2.1) * 1.5, 0.45, Math.sin(k * 2.1) * 1.5)
    seats = [{ x: 0, y: 1.95, z: 0.5 }, { x: -0.75, y: 1.95, z: -0.55 }, { x: 0.75, y: 1.95, z: -0.55 }]
    exhaust = [{ x: 0, y: 0.6, z: 0 }]
  } else if (kind === 'rocket') {
    add(g, new CylinderGeometry(1.2, 1.4, 5, 20), body, 0, 3.2, -1.6)
    add(g, new ConeGeometry(1.2, 1.8, 20), trim, 0, 6.6, -1.6)
    for (let k = 0; k < 3; k++) {
      const f = add(g, new BoxGeometry(0.15, 1.6, 1.2), trim, Math.cos(k * 2.1) * 1.4, 1.2, -1.6 + Math.sin(k * 2.1) * 1.4)
      f.rotation.y = -k * 2.1
    }
    add(g, new TorusGeometry(0.5, 0.1, 8, 20), dark, 0, 4.4, -0.35) // porthole
    // the open cockpit on the front: a balcony with seats
    add(g, rbox(2.6, 0.3, 2.6, 0.12), std('#dfe4ee'), 0, 2.0, 0.6)
    add(g, new TorusGeometry(1.3, 0.08, 6, 24).rotateX(Math.PI / 2), trim, 0, 2.7, 0.6)
    const fl = add(g, new ConeGeometry(1.0, 2.2, 16).rotateX(Math.PI), flameMat, 0, -0.3, -1.6)
    fl.castShadow = false
    flames.push(fl)
    seats = [{ x: 0, y: 2.35, z: 1.25 }, { x: -0.65, y: 2.35, z: 0.2 }, { x: 0.65, y: 2.35, z: 0.2 }]
    exhaust = [{ x: 0, y: 0, z: -1.6 }]
  } else if (kind === 'jet') {
    add(g, new CylinderGeometry(0.9, 0.7, 6, 18).rotateX(Math.PI / 2), body, 0, 1.6, 0)
    add(g, new ConeGeometry(0.9, 1.6, 18).rotateX(Math.PI / 2), trim, 0, 1.6, 3.8)
    add(g, new BoxGeometry(7, 0.15, 1.6), body, 0, 1.5, -0.4)
    add(g, new BoxGeometry(0.15, 1.5, 1.2), trim, 0, 2.5, -2.6)
    add(g, new BoxGeometry(2.6, 0.12, 0.9), trim, 0, 1.7, -2.7)
    for (const s of [-1, 1]) add(g, new CylinderGeometry(0.25, 0.3, 1.4, 10).rotateX(Math.PI / 2), dark, s * 2.2, 1.3, -0.4)
    for (const s of [-1, 1, 0]) {
      const fl = add(g, new ConeGeometry(s ? 0.25 : 0.55, 1.4, 12).rotateX(-Math.PI / 2), flameMat, s * 2.2, s ? 1.3 : 1.6, s ? -1.8 : -3.6)
      fl.castShadow = false
      flames.push(fl)
    }
    add(g, rbox(1.6, 0.2, 3.0, 0.08), std('#dfe4ee'), 0, 2.35, 0.6)
    seats = [{ x: 0, y: 2.6, z: 1.5 }, { x: -0.45, y: 2.6, z: 0.2 }, { x: 0.45, y: 2.6, z: -0.2 }]
    exhaust = [{ x: 0, y: 1.6, z: -3.5 }]
  } else {
    // dragon: a big friendly creature with a saddle
    const skin = std(fam.id === 'dinosaurs' ? '#5ccf4a' : '#c8321e', { roughness: 0.7 })
    const belly = std(fam.id === 'dinosaurs' ? '#d8f0a0' : '#ffb02a', { roughness: 0.7 })
    add(g, new SphereGeometry(1.5, 20, 14).scale(1, 0.9, 1.6), skin, 0, 2.0, 0)
    add(g, new SphereGeometry(1.3, 16, 12).scale(0.9, 0.7, 1.4), belly, 0, 1.7, 0.1)
    const neck = add(g, new CylinderGeometry(0.45, 0.7, 2.2, 12), skin, 0, 3.1, 2.1)
    neck.rotation.x = 0.7
    const head = add(g, new SphereGeometry(0.75, 16, 12).scale(1, 0.85, 1.3), skin, 0, 4.0, 3.1)
    for (const s of [-1, 1]) {
      add(head, new SphereGeometry(0.17, 10, 8), std('#ffffff'), s * 0.35, 0.25, 0.45)
      add(head, new SphereGeometry(0.09, 8, 6), std('#111111'), s * 0.37, 0.27, 0.6)
      add(head, new ConeGeometry(0.1, 0.4, 8), belly, s * 0.3, 0.65, -0.2)
    }
    add(g, new ConeGeometry(0.45, 3, 12).rotateX(-Math.PI / 2 - 0.25), skin, 0, 1.7, -3.2)
    for (const [x, z] of [[-0.8, 1], [0.8, 1], [-0.8, -1], [0.8, -1]]) add(g, new CylinderGeometry(0.28, 0.32, 1.2, 10), skin, x, 0.6, z)
    for (const s of [-1, 1]) {
      const wing = new Group()
      wing.position.set(s * 1.2, 2.7, 0.2)
      add(wing, new PlaneGeometry(4, 2.4).rotateX(-Math.PI / 2), std(fam.id === 'dinosaurs' ? '#3a9a2e' : '#ffb02a', { side: DoubleSide, roughness: 0.8 }), s * 2.0, 0, 0)
      g.add(wing)
      flaps.push([wing, s])
    }
    add(g, rbox(1.6, 0.25, 2.6, 0.1), std('#8a4a2a'), 0, 3.25, 0)
    seats = [{ x: 0, y: 3.55, z: 0.9 }, { x: -0.4, y: 3.55, z: -0.3 }, { x: 0.4, y: 3.55, z: -0.9 }]
    exhaust = [{ x: 0, y: 4.2, z: 4.1 }] // the mouth: a puff of (friendly) fire
  }
  for (const s of seats) seatMesh(g, cushion, s.x, s.y, s.z)

  let wheel = 0
  return {
    root: g,
    kind,
    seats,
    exhaust,
    update(dt, t, power = 0, rolling = 0) {
      wheel += rolling * dt * 3
      for (const [m, ax, k] of spin) {
        if (ax === 'x') m.rotation.x = wheel * k
        else m.rotation.y += dt * k * (1 + power * 6)
      }
      for (const [m, s] of flaps) {
        if (s === 0) m.scale.z = 1 + Math.sin(t * 3) * 0.08 + power * 0.2 // the sail fills
        else m.rotation.z = s * (Math.sin(t * (3 + power * 9)) * (0.25 + power * 0.45))
      }
      for (const f of flames) {
        f.visible = power > 0.05
        const k = power * (0.8 + Math.random() * 0.4)
        f.scale.set(0.6 + k * 0.5, 0.3 + k, 0.6 + k * 0.5)
      }
      if (lights) lights.children.forEach((l, i) => (l.material.color.set(Math.sin(t * 8 + i) > 0 ? '#ffffff' : '#ffe066')))
    },
    dispose() {
      g.removeFromParent()
      g.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose()
          o.material.dispose?.()
        }
      })
    },
  }
}
