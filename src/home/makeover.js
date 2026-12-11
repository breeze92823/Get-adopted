// The Sunday-best makeover (step 7): the Makeover Corner in the dorm, three Hollywood vanities with
// light-bulb frames. Step up to a free one: MAKEOVER.
//   - the camera becomes the mirror (it looks back at you from the glass), the bulbs light up one by one
//   - the wardrobe sheet: slots (hat / neck / eyes / back / sparkle), items, a colour palette. Tapping
//     an item puts it on at once: a pop, a hop, sparkles where it goes. Locked items show their coin
//     price: tap again to buy (coins only; jingle + stamp), not enough coins = a shake + how many more
//   - RANDOM rolls a look from what you own, DONE = a twirl, SUNDAY BEST!, confetti, coins (once a round)
// The look is saved (store.outfit) and every other kid sees it (outfit code in your presence).
import { AdditiveBlending, CylinderGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, Vector3 } from 'three'
import { sfx } from '../audio.js'
import { MAKEOVER, OUTFIT_COLORS, ROUND, WARDROBE, WARDROBE_SLOTS } from '../config.js'
import { player, resetPlayer } from '../player.js'
import { syncYawToPlayer } from '../camera.js'
import { rbox } from '../detail.js'
import { label, solidBox } from '../propkit.js'
import { DEFAULT_OUTFIT, itemOf } from './outfit.js'

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

export function createMakeover(ctx) {
  const { scene, hud, fx, store } = ctx

  // --- The vanities -----------------------------------------------------------------------------------
  const wood = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 })
  const pinkM = new MeshStandardMaterial({ color: '#ff9ac0', roughness: 0.5 })
  const glass = new MeshStandardMaterial({ color: '#dfefff', roughness: 0.02, metalness: 1, envMapIntensity: 1.6 })
  const mirrors = MAKEOVER.mirrors.map((m) => {
    const put = (geo, mat, x, y, z) => {
      const o = new Mesh(geo, mat)
      o.position.set(m.x + x, y, m.z + z)
      o.castShadow = true
      o.receiveShadow = true
      scene.add(o)
      return o
    }
    put(rbox(1.5, 0.8, 0.7, 0.06), pinkM, 0, 0.4, 0.1) // the dresser
    put(rbox(1.6, 0.06, 0.8, 0.03), wood, 0, 0.82, 0.1)
    put(rbox(1.4, 1.7, 0.1, 0.08), wood, 0, 1.85, 0.42) // frame
    put(new PlaneGeometry(1.15, 1.45), glass, 0, 1.85, 0.36)
    put(new CylinderGeometry(0.28, 0.24, 0.5, 16), pinkM, 0, 0.25, -1.1) // stool
    const bulbs = []
    for (let k = 0; k < 10; k++) {
      const side = k < 4 ? -1 : k < 8 ? 1 : 0
      const x = side ? side * 0.66 : (k - 8.5) * 0.4
      const y = side ? 1.25 + (k % 4) * 0.4 : 2.66
      const b = put(new SphereGeometry(0.07, 10, 8), new MeshBasicMaterial({ color: '#fff3c0' }), x, y, 0.34)
      b.castShadow = false
      bulbs.push(b)
    }
    // a soft glow on the glass while it's in use
    const glow = put(new PlaneGeometry(1.4, 1.7), new MeshBasicMaterial({ color: '#ffd8f0', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }), 0, 1.85, 0.34)
    glow.castShadow = false
    solidBox(0.75, 0.45, 0.4, m.x, 0.45, m.z + 0.1)
    return { ...m, bulbs, glow, stand: { x: m.x, z: m.z - MAKEOVER.stand } }
  })
  {
    const s = label('🎀 Makeover Corner', 0.6, { color: '#ffffff', outline: '#ff4f8a' })
    s.position.set(MAKEOVER.mirrors[1].x, 3.4, MAKEOVER.mirrors[1].z + 0.3)
    scene.add(s)
  }

  // --- The wardrobe sheet (DOM) ---------------------------------------------------------------------
  const sheet = document.createElement('div')
  sheet.className = 'ga-wardrobe'
  sheet.innerHTML = '<div class="wh"><b>🎀 Sunday-Best Makeover</b><span class="wc">🪙 0</span></div><div class="tabs"></div><div class="items"></div><div class="cols"></div><div class="wf"><button class="rnd">🎲 Random</button><button class="done">✨ Done!</button></div>'
  hud.root.appendChild(sheet)
  const tabs = sheet.querySelector('.tabs')
  const items = sheet.querySelector('.items')
  const cols = sheet.querySelector('.cols')
  const wc = sheet.querySelector('.wc')
  let slot = 'hat'
  let armed = '' // an item tapped once to buy
  for (const s of WARDROBE_SLOTS) {
    const b = document.createElement('button')
    b.className = 'tab'
    b.dataset.slot = s.id
    b.innerHTML = `<span>${s.icon}</span>${s.label}`
    b.addEventListener('click', () => {
      slot = s.id
      armed = ''
      sfx('uiClick')
      render()
    })
    tabs.appendChild(b)
  }
  OUTFIT_COLORS.forEach((c, i) => {
    const b = document.createElement('button')
    b.className = 'dot'
    b.style.background = c
    b.addEventListener('click', () => {
      const o = { ...ctx.outfit.get(), color: i }
      ctx.outfit.set(o)
      sfx('uiPop', { pitch: 0.8 + i * 0.08 })
      burst('#ffffff', 12)
      render()
    })
    cols.appendChild(b)
  })
  sheet.querySelector('.rnd').addEventListener('click', () => {
    const o = { ...ctx.outfit.get() }
    for (const s of WARDROBE_SLOTS) {
      const owned = WARDROBE[s.id].filter((it) => owns(s.id, it))
      o[s.id] = owned[Math.floor(Math.random() * owned.length)].id
    }
    o.color = Math.floor(Math.random() * OUTFIT_COLORS.length)
    ctx.outfit.set(o)
    sfx('whoosh', { vol: 0.25, dur: 0.4 })
    sfx('sparkleUp')
    ctx.pose.squash = 0.8
    burst('#ffe066', 30)
    render()
  })
  sheet.querySelector('.done').addEventListener('click', () => finish())
  sheet.addEventListener('pointerdown', (e) => e.stopPropagation())

  const owns = (s, it) => it.price === 0 || store.data.wardrobe.includes(`${s}-${it.id}`)

  function render() {
    wc.textContent = `🪙 ${store.coins}`
    for (const b of tabs.children) b.classList.toggle('on', b.dataset.slot === slot)
    const o = ctx.outfit.get()
    items.innerHTML = ''
    for (const it of WARDROBE[slot]) {
      const b = document.createElement('button')
      const have = owns(slot, it)
      const on = o[slot] === it.id
      b.className = `it ${on ? 'on' : ''} ${have ? '' : 'locked'} ${armed === it.id ? 'armed' : ''}`
      b.innerHTML = `<span class="ic">${it.icon}</span><span class="nm">${esc(it.name)}</span>${on ? '<span class="tg w">WEARING</span>' : have ? '' : armed === it.id ? `<span class="tg b">BUY 🪙${it.price}</span>` : `<span class="tg p">🪙${it.price}</span>`}`
      b.addEventListener('click', () => pick(it, b))
      items.appendChild(b)
    }
    for (const [i, d] of [...cols.children].entries()) d.classList.toggle('on', o.color === i)
  }

  function pick(it, btn) {
    if (!owns(slot, it)) {
      if (armed !== it.id) {
        armed = it.id
        sfx('uiClick')
        render()
        return
      }
      if (!store.spend(it.price)) {
        sfx('deny')
        btn.classList.remove('shake')
        void btn.offsetWidth
        btn.classList.add('shake')
        hud.toast(`You need ${it.price - store.coins} more coins!`, '🪙')
        return
      }
      store.own('wardrobe', `${slot}-${it.id}`)
      sfx('jingle')
      setTimeout(() => sfx('stamp', { vol: 0.3 }), 200)
      hud.big(`NEW: ${it.name.toUpperCase()}!`, 'gold', 1.2)
    }
    armed = ''
    const o = { ...ctx.outfit.get(), [slot]: it.id }
    ctx.outfit.set(o)
    sfx('uiPop', { pitch: 1.1 + Math.random() * 0.3 })
    if (it.id !== '0') sfx('sparkleUp', { vol: 0.18 })
    ctx.pose.squash = 0.82
    burst(slot === 'aura' ? (it.colors?.[0] ?? '#ffffff') : OUTFIT_COLORS[o.color], 18, slot)
    render()
  }

  const at = new Vector3()
  function burst(color, n, where = 'hat') {
    const q = player.renderPosition
    const y = where === 'hat' || where === 'eyes' ? 2.0 : where === 'aura' ? 1.0 : 1.4
    at.set(q.x, q.y + y, q.z)
    fx.sparkle(at.x, at.y, at.z, { count: n, color, speed: 2.5, up: 2, grav: 3, size: 0.22 })
  }

  // --- Using a mirror -------------------------------------------------------------------------------
  let st = null // { m, t, done, twirl }
  let doneThisRound = false
  function freeMirror(m) {
    return !ctx.otherPositions().some((o) => Math.hypot(o.x - m.stand.x, o.z - m.stand.z) < 0.9)
  }
  function open(m) {
    st = { m, t: 0, twirl: -1 }
    resetPlayer({ x: m.stand.x, y: 0.05, z: m.stand.z }, 0)
    syncYawToPlayer()
    player.frozen = true
    slot = 'hat'
    armed = ''
    render()
    sheet.classList.add('open')
    hud.root.classList.add('wardrobe-open')
    hud.action(null)
    sfx('uiPop')
    m.bulbs.forEach((b, i) => setTimeout(() => sfx('ding', { pitch: 1.5 + i * 0.08, vol: 0.06 }), i * 45))
  }
  function finish() {
    if (!st || st.twirl >= 0) return
    sheet.classList.remove('open')
    hud.root.classList.remove('wardrobe-open')
    st.twirl = 0
    sfx('whoosh', { vol: 0.35, dur: 0.7 })
    sfx('sparkleUp')
  }
  function close() {
    const m = st.m
    st = null
    player.frozen = false
    resetPlayer({ x: m.stand.x, y: 0.05, z: m.stand.z - 0.4 }, Math.PI)
    syncYawToPlayer()
    m.glow.material.opacity = 0
    if (!doneThisRound) {
      doneThisRound = true
      ctx.earn(ROUND.coins.makeover, { x: m.stand.x, y: 2, z: m.stand.z })
    }
    ctx.onMakeoverDone?.()
  }

  store.on((e) => {
    if (e.type === 'coins' && sheet.classList.contains('open')) wc.textContent = `🪙 ${store.coins}`
  })

  return {
    get active() {
      return !!st
    },
    reset() {
      doneThisRound = false
    },
    prompt(stage) {
      if (st) return null
      const q = player.renderPosition
      for (const m of mirrors) {
        if (Math.hypot(q.x - m.stand.x, q.z - m.stand.z) < 1.6 && freeMirror(m)) return { icon: '🎀', text: stage === 'makeover' ? 'Get your makeover!' : 'Makeover', color: '#ff5f8f', pri: stage === 'makeover' ? 6 : 2, onTap: () => open(m) }
      }
      return null
    },
    target(stage) {
      if (stage !== 'makeover' || st) return null
      const q = player.renderPosition
      let best = null
      let bd = 1e9
      for (const m of mirrors) {
        const d = Math.hypot(q.x - m.stand.x, q.z - m.stand.z)
        if (d < bd && freeMirror(m)) {
          bd = d
          best = m
        }
      }
      return best ? { x: best.stand.x, y: 0, z: best.stand.z } : null
    },
    update(dt, t) {
      for (const m of mirrors) {
        const on = st?.m === m
        m.bulbs.forEach((b, i) => {
          const k = on ? (st.t * 12 > i ? 1 : 0.3) * (0.85 + 0.15 * Math.sin(t * 9 + i)) : 0.45 + 0.1 * Math.sin(t * 2 + i)
          b.material.color.setRGB(1 * k + 0.2, 0.95 * k + 0.15, 0.7 * k + 0.1)
        })
      }
      if (!st) return
      st.t += dt
      const m = st.m
      m.glow.material.opacity = 0.12 + Math.sin(t * 3) * 0.04
      // the mirror's point of view: from the glass, looking back at you (you sit a bit high in the
      // frame so the wardrobe sheet doesn't cover you)
      // wide screens: the sheet is docked on the right, so frame you on the left; tall screens: the
      // sheet is at the bottom, so you stand in the top half
      const wide = innerWidth > innerHeight
      const cam = new Vector3(m.x, 1.5, m.z - 0.1)
      const look = wide ? new Vector3(m.stand.x + 1.1, 1.0, m.stand.z) : new Vector3(m.stand.x, -0.35, m.stand.z)
      if (st.twirl >= 0) {
        st.twirl += dt
        const k = Math.min(1, st.twirl / 0.9)
        const e = 1 - Math.pow(1 - k, 3)
        const q = player.renderPosition
        ctx.pose.body = { x: q.x, y: q.y + Math.sin(k * Math.PI) * 0.5, z: q.z, yaw: e * Math.PI * 2, rx: 0 }
        ctx.pose.overlay = { ArmL1: { x: -0.4, z: 1.2 }, ArmR1: { x: -0.4, z: -1.2 } }
        ctx.pose.weight = Math.sin(k * Math.PI)
        if (Math.random() < dt * 30) burst(OUTFIT_COLORS[ctx.outfit.get().color], 2, 'neck')
        if (st.twirl >= 0.9 && !st.ta) {
          st.ta = true
          hud.big('SUNDAY BEST! ✨', 'pink', 1.6)
          if (!doneThisRound) ctx.snap('My Sunday best! 🎀', '', 'makeover')
          sfx('jingle')
          sfx('cheer', { vol: 0.15 })
          fx.confetti(q.x, q.y + 2.2, q.z, 40)
        }
        cam.set(m.stand.x + 0.6, 1.8, m.stand.z + 3.2)
        look.set(m.stand.x, 1.1, m.stand.z)
        if (st.twirl > 1.8) return close()
      }
      ctx.cam.shot(cam, look, innerWidth > innerHeight ? 58 : 84, st.t < 0.05 ? 0 : 4)
    },
  }
}
export { DEFAULT_OUTFIT, itemOf }
