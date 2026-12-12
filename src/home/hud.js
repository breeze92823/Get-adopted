// The Get Adopted HUD (DOM over the canvas, styles in home.css). Keeps clear of Boxity's reserved
// toolbar + chat corner (bloxity.onReservedAreas -> CSS vars) and the touch controls.
//   tracker   - the round's steps along the top (done / now / next), bounces when a step completes
//   coins     - pill top-right; earned coins fly from where they were earned and the number rolls up
//   family    - "👪 3/16" pill: opens the Collection book (16 families + "???" secret slots)
//   action    - ONE big contextual button bottom-centre (tap or E), with a hint line above it
//   toast / big / callout - messages: small, huge pop-in, and the full-width NOW CALLING ribbon
//   reveal card, flash, letterbox, fade, eyelids (waking up), meter (eating)
import { FAMILIES, RARITY, ROUND } from '../config.js'
import { onReservedAreas } from '../bloxity.js'
import { onKey } from '../input.js'
import { isMuted, setMuted, sfx } from '../audio.js'
import { store } from '../store.js'
import './home.css'

const el = (tag, cls, html = '') => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (html) e.innerHTML = html
  return e
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

export function createHomeHud() {
  const root = el('div', 'ga-hud')
  document.body.appendChild(root)

  // --- Reserved areas -> CSS vars ---------------------------------------------------------------
  onReservedAreas((areas) => {
    let left = 0
    let right = 0
    let top = 0
    for (const a of areas) {
      const b = a.top + a.height
      if (a.left < 120) left = Math.max(left, b)
      if (a.left + a.width > innerWidth - 64) right = Math.max(right, b)
      if (a.top < 40) top = Math.max(top, b)
    }
    root.style.setProperty('--rz-left', `${left}px`)
    root.style.setProperty('--rz-right', `${right}px`)
    root.style.setProperty('--rz-top', `${top}px`)
  })

  // --- Tracker ---------------------------------------------------------------------------------
  const tracker = el('div', 'ga-tracker')
  const chips = ROUND.steps.map((s) => {
    const c = el('div', 'ga-chip', `<span class="i">${s.icon}</span><span class="l">${s.label}</span>`)
    tracker.appendChild(c)
    return c
  })
  root.appendChild(tracker)
  function setStep(id) {
    const at = ROUND.steps.findIndex((s) => s.id === id)
    chips.forEach((c, i) => {
      const was = c.classList.contains('done')
      c.classList.toggle('done', i < at)
      c.classList.toggle('now', i === at)
      if (i < at && !was) {
        c.classList.remove('pop')
        void c.offsetWidth
        c.classList.add('pop')
      }
    })
  }

  // --- Top-right: mute, coins, family book ---------------------------------------------------------
  const right = el('div', 'ga-right')
  const mute = el('button', 'ga-btn ga-mute', isMuted() ? '🔇' : '🔊')
  mute.addEventListener('click', () => {
    setMuted(!isMuted())
    mute.textContent = isMuted() ? '🔇' : '🔊'
    sfx('uiClick')
  })
  const coins = el('div', 'ga-pill ga-coins', '<span class="c">🪙</span><b>0</b>')
  const coinN = coins.querySelector('b')
  const famBtn = el('button', 'ga-pill ga-fam', '👪 <b>0</b>/16')
  const famN = famBtn.querySelector('b')
  right.append(mute, coins, famBtn)
  root.appendChild(right)

  let shown = store.coins
  coinN.textContent = shown
  let counting = 0
  function countTo(n) {
    cancelAnimationFrame(counting)
    const from = shown
    const t0 = performance.now()
    const dur = Math.min(1400, 400 + Math.abs(n - from) * 6)
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / dur)
      const v = Math.round(from + (n - from) * (1 - (1 - k) ** 3))
      if (v !== shown) {
        shown = v
        coinN.textContent = v
      }
      if (k < 1) counting = requestAnimationFrame(step)
    }
    counting = requestAnimationFrame(step)
    coins.classList.remove('bump')
    void coins.offsetWidth
    coins.classList.add('bump')
  }
  store.on((e) => {
    if (e.type === 'coins') {
      if (e.delta < 0 || !e.from) countTo(store.coins) // earned coins with a `from` fly in first (flyCoins)
    }
    if (e.type === 'hydrate' || e.type === 'families') refreshFamilies()
  })
  // Coins flying from a world point (projected with the camera) into the pill, one ding per coin, pitch rising.
  let camera = null
  function flyCoins(n, world) {
    const rect = coins.getBoundingClientRect()
    let sx = innerWidth / 2
    let sy = innerHeight / 2
    if (world && camera) {
      const v = { x: world.x, y: world.y, z: world.z }
      const p = project(v)
      if (p) [sx, sy] = p
    }
    const k = Math.max(3, Math.min(12, Math.round(n / 4)))
    for (let i = 0; i < k; i++) {
      const c = el('div', 'ga-fly', '🪙')
      c.style.left = `${sx + (Math.random() - 0.5) * 50}px`
      c.style.top = `${sy + (Math.random() - 0.5) * 40}px`
      root.appendChild(c)
      const dx = rect.left + rect.width * 0.25 - parseFloat(c.style.left)
      const dy = rect.top + rect.height / 2 - parseFloat(c.style.top)
      const delay = i * 55
      c.animate(
        [
          { transform: 'translate(-50%,-50%) scale(0.4)', opacity: 0 },
          { transform: `translate(calc(-50% + ${(Math.random() - 0.5) * 60}px), calc(-50% - 50px)) scale(1.2)`, opacity: 1, offset: 0.3 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.6)`, opacity: 1 },
        ],
        { duration: 700, delay, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' },
      ).onfinish = () => {
        c.remove()
        sfx('coinChain', { pitch: 1 + i * 0.06, vol: 0.16 })
        if (i === k - 1) countTo(store.coins)
      }
    }
    const plus = el('div', 'ga-plus', `+${n}`)
    plus.style.left = `${sx}px`
    plus.style.top = `${sy - 30}px`
    root.appendChild(plus)
    setTimeout(() => plus.remove(), 1200)
  }
  function project(v) {
    const p = camera.position
    const e = camera.matrixWorldInverse.elements
    const x = v.x * e[0] + v.y * e[4] + v.z * e[8] + e[12]
    const y = v.x * e[1] + v.y * e[5] + v.z * e[9] + e[13]
    const z = v.x * e[2] + v.y * e[6] + v.z * e[10] + e[14]
    if (z > -0.1) return null
    const pe = camera.projectionMatrix.elements
    const cx = (x * pe[0] + z * pe[8]) / -z
    const cy = (y * pe[5] + z * pe[9]) / -z
    void p
    return [(cx * 0.5 + 0.5) * innerWidth, (-cy * 0.5 + 0.5) * innerHeight]
  }

  function refreshFamilies() {
    const owned = store.data.families ?? []
    famN.textContent = owned.filter((id) => !FAMILIES.find((f) => f.id === id)?.secret).length
  }
  refreshFamilies()

  // --- Collection book -----------------------------------------------------------------------------
  const book = el('div', 'ga-modal')
  book.innerHTML = '<div class="ga-book"><button class="ga-x">✕</button><h2>📖 Family Collection</h2><p class="sub"></p><div class="grid"></div></div>'
  root.appendChild(book)
  const grid = book.querySelector('.grid')
  book.querySelector('.ga-x').addEventListener('click', () => closeBook())
  book.addEventListener('pointerdown', (e) => e.target === book && closeBook())
  function openBook() {
    const owned = new Set(store.data.families ?? [])
    grid.innerHTML = ''
    for (const f of FAMILIES) {
      const has = owned.has(f.id)
      const r = RARITY[f.rarity]
      const card = el('div', `ga-card ${has ? 'has' : 'locked'} r-${f.rarity}`)
      const name = has ? esc(f.name) : f.secret ? '???' : esc(f.name)
      card.innerHTML = `<div class="sw" style="--a:${f.fx[0]};--b:${f.fx[1] ?? f.fx[0]}">${has ? '👪' : f.secret ? '❔' : '🔒'}</div><b>${name}</b><span class="rar" style="color:${r.color}">${r.label}</span>${has ? `<span class="w">🏡 ${esc(f.world)}</span>` : f.secret ? `<span class="w">${esc(f.hint ?? '')}</span>` : ''}`
      grid.appendChild(card)
    }
    const n = FAMILIES.filter((f) => !f.secret && owned.has(f.id)).length
    const sec = FAMILIES.filter((f) => f.secret && owned.has(f.id)).length
    book.querySelector('.sub').textContent = `${n} / 16 families · ${sec} secret found · ${store.data.goldens ?? 0} golden pancakes`
    book.classList.add('open')
    sfx('uiPop')
  }
  function closeBook() {
    book.classList.remove('open')
    sfx('uiClick')
  }
  // the book (book.js) takes over the pill when it exists; the dot = something new inside
  let bookHandler = null
  const dot = el('i', 'ga-dot')
  famBtn.appendChild(dot)
  famBtn.addEventListener('click', () => (bookHandler ? bookHandler() : openBook()))

  // --- Action button + hint --------------------------------------------------------------------------
  const actWrap = el('div', 'ga-act')
  const hint = el('div', 'ga-hint')
  const act = el('button', 'ga-action')
  actWrap.append(hint, act)
  root.appendChild(actWrap)
  let actCb = null
  let actKey = ''
  act.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    fire()
  })
  function fire() {
    if (!actCb) return
    act.classList.remove('press')
    void act.offsetWidth
    act.classList.add('press')
    sfx('uiClick')
    actCb()
  }
  onKey('KeyE', () => fire())
  function action(a) {
    const key = a ? `${a.icon}|${a.text}|${a.color ?? ''}` : ''
    actCb = a?.onTap ?? null
    if (key === actKey) return
    actKey = key
    if (!a) {
      act.classList.remove('show')
      return
    }
    act.innerHTML = `<i class="ga-ring"></i><span class="i">${a.icon ?? ''}</span><span class="t">${esc(a.text)}</span><kbd>E</kbd>`
    act.style.setProperty('--c', a.color ?? '#ff5f8f')
    act.classList.remove('show')
    void act.offsetWidth
    act.classList.add('show')
  }
  let hintKey = null
  function setHint(text) {
    if (text === hintKey) return
    hintKey = text
    hint.textContent = text ?? ''
    hint.classList.toggle('show', !!text)
  }

  // --- Toasts, big text, callout ---------------------------------------------------------------------
  const toasts = el('div', 'ga-toasts')
  root.appendChild(toasts)
  function toast(text, icon = '') {
    const t = el('div', 'ga-toast', `${icon ? `<span>${icon}</span>` : ''}${esc(text)}`)
    toasts.appendChild(t)
    while (toasts.children.length > 3) toasts.firstChild.remove()
    setTimeout(() => t.classList.add('out'), 2800)
    setTimeout(() => t.remove(), 3300)
  }
  const bigEl = el('div', 'ga-big')
  root.appendChild(bigEl)
  let bigTimer = 0
  function big(text, style = '', dur = 1.8) {
    bigEl.className = `ga-big ${style}`
    bigEl.innerHTML = esc(text).replace(/\n/g, '<br>')
    void bigEl.offsetWidth
    bigEl.classList.add('show')
    clearTimeout(bigTimer)
    bigTimer = setTimeout(() => bigEl.classList.remove('show'), dur * 1000)
  }
  const callEl = el('div', 'ga-callout')
  root.appendChild(callEl)
  let callTimer = 0
  function callout(top, name, dur = 4.5) {
    callEl.innerHTML = `<small>${esc(top)}</small><b>${esc(name)}</b>`
    callEl.classList.remove('show')
    void callEl.offsetWidth
    callEl.classList.add('show')
    clearTimeout(callTimer)
    callTimer = setTimeout(() => callEl.classList.remove('show'), dur * 1000)
  }

  // --- Overlays: flash, letterbox, fade, eyelids, meter ---------------------------------------------
  const flashEl = el('div', 'ga-flash')
  const box = el('div', 'ga-letterbox', '<i></i><i></i>')
  const fadeEl = el('div', 'ga-fade')
  const lids = el('div', 'ga-lids', '<i class="t"></i><i class="b"></i>')
  const meterEl = el('div', 'ga-meter', '<b class="ga-judge"></b><span></span><em class="ga-combo"></em><div><i></i></div>')
  root.append(flashEl, box, fadeEl, lids, meterEl)
  const judgeEl = meterEl.querySelector('.ga-judge')
  const comboEl = meterEl.querySelector('.ga-combo')
  // Rhythm (eating): a ring shrinks onto the action button and lands on every beat. p = 0 on the beat,
  // rising to 1 at the next one; null = off.
  let beatOn = false
  function beat(p) {
    if (p == null) {
      if (beatOn) act.classList.remove('beat')
      beatOn = false
      return
    }
    if (!beatOn) act.classList.add('beat')
    beatOn = true
    act.style.setProperty('--bp', p.toFixed(3))
  }
  // A judgement over the meter: PERFECT! / GOOD! / YUMMY x5!
  function judge(text, kind = '') {
    judgeEl.textContent = text
    judgeEl.className = `ga-judge ${kind}`
    void judgeEl.offsetWidth
    judgeEl.classList.add('show')
  }
  let comboShown = 0
  function combo(n) {
    if (n === comboShown) return
    const up = n > comboShown
    comboShown = n
    comboEl.textContent = n >= 2 ? `🔥 x${n}` : ''
    comboEl.classList.toggle('on', n >= 2)
    comboEl.style.setProperty('--heat', String(Math.min(1, n / 9)))
    if (up && n >= 2) {
      comboEl.classList.remove('pop')
      void comboEl.offsetWidth
      comboEl.classList.add('pop')
    }
  }
  function flash(color = '#ffffff', dur = 0.5, peak = 0.85) {
    flashEl.style.background = color
    flashEl.animate([{ opacity: peak }, { opacity: 0 }], { duration: dur * 1000, easing: 'ease-out' })
  }
  function meter(labelText, k) {
    if (labelText == null) return meterEl.classList.remove('show')
    meterEl.classList.add('show')
    meterEl.querySelector('span').textContent = labelText
    meterEl.querySelector('i').style.width = `${Math.round(Math.max(0, Math.min(1, k)) * 100)}%`
  }

  // --- Reveal card -----------------------------------------------------------------------------------
  const cardWrap = el('div', 'ga-reveal')
  root.appendChild(cardWrap)
  function revealCard(fam, isNew, by, onClose) {
    const r = RARITY[fam.rarity]
    cardWrap.innerHTML = `<div class="rc r-${fam.rarity}" style="--rc:${r.color};--g:${r.glow};--a:${fam.fx[0]};--b:${fam.fx[1] ?? fam.fx[0]}"><div class="rays"></div><small>YOU WERE ADOPTED BY</small><h1>${esc(fam.name)}</h1><div class="rar">${r.label}</div>${by ? `<p class="by">💌 Chosen by <b>${esc(by)}</b>!</p>` : ''}<p>🏡 Home: <b>${esc(fam.world)}</b><br>🚀 Ride: <b>${esc(fam.ride)}</b></p>${isNew ? '<div class="stamp">NEW!</div>' : '<div class="dup">Already in your collection</div>'}<button class="ga-ok">Yay! 💖</button></div>`
    cardWrap.classList.add('show')
    const btn = cardWrap.querySelector('.ga-ok')
    const close = () => {
      cardWrap.classList.remove('show')
      sfx('uiPop')
      onClose?.()
    }
    btn.addEventListener('click', close, { once: true })
    if (isNew) setTimeout(() => sfx('stamp'), 650)
    return close
  }

  // --- Polaroid (family photo) ----------------------------------------------------------------------
  const pol = el('div', 'ga-polaroid')
  root.appendChild(pol)
  let polTimer = 0
  function polaroid(url, caption) {
    pol.innerHTML = `<div class="pf"><img alt="" src="${url}"><span>${esc(caption)}</span></div>`
    pol.classList.remove('show')
    void pol.offsetWidth
    pol.classList.add('show')
    clearTimeout(polTimer)
    polTimer = setTimeout(() => pol.classList.remove('show'), 4200)
  }

  return {
    root,
    polaroid,
    onBook(fn) {
      bookHandler = fn
    },
    setBookDot(on) {
      dot.classList.toggle('on', !!on)
    },
    setCamera(c) {
      camera = c
    },
    setStep,
    coins: flyCoins,
    refreshFamilies,
    openBook,
    action,
    hint: setHint,
    toast,
    big,
    callout,
    flash,
    letterbox(on) {
      box.classList.toggle('on', on)
      root.classList.toggle('cine', on)
    },
    fade(on, ms = 500) {
      fadeEl.style.transitionDuration = `${ms}ms`
      fadeEl.classList.toggle('on', on)
    },
    // 0 = eyes shut, 1 = open (waking up)
    eyes(k) {
      lids.style.setProperty('--k', String(Math.max(0, Math.min(1, k))))
      lids.classList.toggle('on', k < 0.999)
    },
    meter,
    beat,
    judge,
    combo,
    revealCard,
  }
}
