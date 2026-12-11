// Ms. Hattie's Manners Test (step 7): her desk in the middle of the corridor, a chalkboard behind her.
// TAKE THE TEST (when it's that step of your round; any time after for practice, no coins):
//   - MANNERS.questions random questions from the pool, three answers each (shuffled; keys 1 / 2 / 3)
//   - the question types itself out (blips), the answers pop in, a timer bar runs (ticks + red at the end)
//   - right: the button glows green, a rising chime that climbs with your streak, a gold star flies into
//     the row, Hattie nods ("Splendid!"); wrong / too slow: a soft boop, the button shakes, the right one
//     lights up, Hattie raises an eyebrow
//   - the grade card: C .. A++ stamped down, stars, coins per star (+ a bonus for a perfect test) and a
//     perfect test makes rare families a little more likely this round (server: `manners` { score })
import { BoxGeometry, CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three'
import { sfx } from '../audio.js'
import { MANNERS, ROUND } from '../config.js'
import { onKey } from '../input.js'
import { player, resetPlayer } from '../player.js'
import { syncYawToPlayer } from '../camera.js'
import { rbox } from '../detail.js'
import { label, solidBox } from '../propkit.js'

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const PRAISE = ['Splendid!', 'Lovely manners!', 'Perfectly polite!', 'Top marks, dear!', 'Very well done!']
const TUT = ['Hmm... not quite, dear.', 'Oh dear, oh dear.', 'Let us try to be kinder.', 'Tsk tsk!']

export function createManners(ctx) {
  const { scene, hud, fx, people, net } = ctx
  const D = MANNERS.desk

  // --- The desk + chalkboard ---------------------------------------------------------------------
  {
    const wood = new MeshStandardMaterial({ color: '#b06a3a', roughness: 0.5 })
    const add = (geo, mat, x, y, z) => {
      const m = new Mesh(geo, mat)
      m.position.set(D.x + x, y, D.z + z)
      m.castShadow = true
      m.receiveShadow = true
      scene.add(m)
      return m
    }
    add(rbox(2.6, 0.1, 1.1, 0.04), wood, 0, 1.0, 0)
    add(new BoxGeometry(2.5, 0.9, 0.08), wood, 0, 0.5, 0.5)
    for (const s of [-1, 1]) add(new BoxGeometry(0.08, 1, 1), wood, s * 1.2, 0.5, 0)
    add(rbox(0.5, 0.18, 0.35, 0.03), new MeshStandardMaterial({ color: '#ff4f6d' }), -0.7, 1.15, 0) // a red apple-ish book stack
    add(rbox(0.4, 0.1, 0.3, 0.03), new MeshStandardMaterial({ color: '#4fb4ff' }), -0.7, 1.28, 0)
    add(new BoxGeometry(0.16, 0.16, 0.16), new MeshStandardMaterial({ color: '#ff2a3a', roughness: 0.3 }), 0.8, 1.13, 0.1)
    solidBox(1.3, 0.55, 0.55, D.x, 0.55, D.z)
    // chalkboard on the corridor's north wall
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 256
    const x = c.getContext('2d')
    x.fillStyle = '#7a4a24'
    x.fillRect(0, 0, 512, 256)
    x.fillStyle = '#23403a'
    x.fillRect(14, 14, 484, 228)
    x.fillStyle = '#ffffff'
    x.textAlign = 'center'
    x.font = '700 54px Fredoka, Arial, sans-serif'
    x.fillText('MANNERS TEST', 256, 92)
    x.font = '600 30px Fredoka, Arial, sans-serif'
    x.fillStyle = '#ffd84a'
    x.fillText('Please  ·  Thank you  ·  Sorry', 256, 150)
    x.fillStyle = '#ffb0c8'
    x.fillText('Be kind to everyone ♥', 256, 200)
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    add(new PlaneGeometry(3.6, 1.8), new MeshStandardMaterial({ map: t, roughness: 0.9 }), 0, 3.2, -1.15)
    const s = label('📝 Ms. Hattie', 0.5, { color: '#ffffff', outline: '#5a4ad9' })
    s.position.set(D.x, 4.5, D.z - 1)
    scene.add(s)
  }

  // --- The quiz panel (DOM) ----------------------------------------------------------------------
  const el = document.createElement('div')
  el.className = 'ga-quiz'
  el.innerHTML = '<div class="qh"><span class="who">👵</span><div><b>Ms. Hattie</b><small>Manners Test</small></div><div class="stars"></div></div><div class="qbody"><p class="q"></p><div class="ans"></div><div class="tbar"><i></i></div></div>'
  hud.root.appendChild(el)
  el.addEventListener('pointerdown', (e) => e.stopPropagation())
  const qEl = el.querySelector('.q')
  const ansEl = el.querySelector('.ans')
  const starsEl = el.querySelector('.stars')
  const barEl = el.querySelector('.tbar i')
  const body = el.querySelector('.qbody')

  let st = null // { qs, i, score, streak, phase, t, typed, answered, practice }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }

  function start(practice) {
    const pool = shuffle([...MANNERS.pool]).slice(0, MANNERS.questions)
    st = { qs: pool, i: -1, score: 0, streak: 0, phase: 'intro', t: 0, practice }
    resetPlayer({ x: MANNERS.stand.x, y: 0.05, z: MANNERS.stand.z }, Math.PI)
    syncYawToPlayer()
    player.frozen = true
    people.hattieDesk(true)
    starsEl.innerHTML = pool.map(() => '<span>☆</span>').join('')
    el.classList.add('open')
    hud.root.classList.add('quiz-open')
    hud.action(null)
    people.say(people.staff.hattie, practice ? 'Practice makes perfect!' : 'Sit up straight, dear. Let us begin!', 2.6)
    sfx('paChime', { vol: 0.25 })
    qEl.textContent = ''
    ansEl.innerHTML = ''
  }

  function next() {
    st.i++
    if (st.i >= st.qs.length) return result()
    const q = st.qs[st.i]
    st.phase = 'type'
    st.t = 0
    st.typed = 0
    st.answered = false
    st.order = shuffle([0, 1, 2])
    qEl.textContent = ''
    ansEl.innerHTML = ''
    barEl.style.width = '100%'
    barEl.classList.remove('late')
    body.classList.remove('right', 'wrong')
    void q
  }

  function showAnswers() {
    const q = st.qs[st.i]
    st.phase = 'answer'
    st.t = 0
    st.order.forEach((k, n) => {
      const b = document.createElement('button')
      b.className = 'a'
      b.dataset.k = k
      b.innerHTML = `<kbd>${n + 1}</kbd>${esc(q.a[k])}`
      b.style.animationDelay = `${n * 90}ms`
      b.addEventListener('click', () => choose(k))
      ansEl.appendChild(b)
      setTimeout(() => sfx('uiPop', { pitch: 1 + n * 0.15, vol: 0.2 }), n * 90)
    })
  }

  function choose(k) {
    if (!st || st.phase !== 'answer' || st.answered) return
    st.answered = true
    st.phase = 'shown'
    st.t = 0
    const right = k === 0
    const btns = [...ansEl.children]
    for (const b of btns) {
      const bk = Number(b.dataset.k)
      if (bk === 0) b.classList.add('right')
      else if (bk === k) b.classList.add('wrong')
      b.disabled = true
    }
    const hattie = people.staff.hattie
    if (right) {
      st.score++
      st.streak++
      body.classList.add('right')
      sfx('ding', { pitch: 1 + st.streak * 0.18, vol: 0.4 })
      sfx('sparkleUp', { pitch: 1 + st.streak * 0.1 })
      const star = starsEl.children[st.i]
      star.textContent = '⭐'
      star.classList.add('got')
      setTimeout(() => sfx('stamp', { vol: 0.2 }), 250)
      people.say(hattie, PRAISE[Math.floor(Math.random() * PRAISE.length)], 2)
      hattie.mode = 'wave'
      const q = player.renderPosition
      fx.sparkle(q.x, q.y + 2.2, q.z, { count: 14 + st.streak * 6, color: '#ffe066', speed: 3, up: 3 })
      if (st.streak >= 3) hud.big(`${st.streak} IN A ROW! 🌟`, 'gold', 0.9)
    } else {
      st.streak = 0
      body.classList.add('wrong')
      sfx(k < 0 ? 'uiClick' : 'deny', { vol: 0.25 })
      people.say(hattie, k < 0 ? 'Too slow, dear!' : TUT[Math.floor(Math.random() * TUT.length)], 2)
      hattie.mode = 'point'
      ctx.shake(0.03, 0.15)
    }
    setTimeout(() => (hattie.mode = 'idle'), 1300)
  }

  function result() {
    st.phase = 'result'
    st.t = 0
    const n = st.qs.length
    const sc = st.score
    const grade = MANNERS.grades[Math.min(MANNERS.grades.length - 1, sc)]
    const perfect = sc === n
    const coins = st.practice ? 0 : sc * ROUND.coins.mannersStar + (perfect ? ROUND.coins.mannersPerfect : 0)
    body.classList.remove('right', 'wrong')
    qEl.innerHTML = ''
    ansEl.innerHTML = `<div class="grade ${perfect ? 'perfect' : ''}"><small>YOUR MANNERS GRADE</small><b>${grade}</b><span>${sc} / ${n} stars${coins ? ` · 🪙 ${coins}` : ''}</span>${perfect && !st.practice ? '<em>🍀 Rare families are more likely this round!</em>' : ''}</div><button class="a go">${st.practice ? 'Thank you, Ms. Hattie!' : 'Off to the Playroom! 🧸'}</button>`
    ansEl.querySelector('.go').addEventListener('click', close)
    setTimeout(() => sfx('stamp', { vol: 0.45 }), 350)
    if (perfect) {
      setTimeout(() => sfx('fanfare', { tier: 2 }), 600)
      hud.big('PERFECT MANNERS! 🌟', 'gold', 2)
      if (!st.practice) ctx.snap('Perfect manners! 🌟', '', 'manners')
      const q = player.renderPosition
      fx.confetti(q.x, q.y + 2.5, q.z, 60)
    } else setTimeout(() => sfx('jingle'), 600)
    if (coins) ctx.earn(coins, { x: player.renderPosition.x, y: 2.2, z: player.renderPosition.z })
    if (!st.practice) {
      st.final = sc
      net.sendHome('manners', { score: sc })
      if (sc > ctx.store.data.mannersBest) ctx.store.set('mannersBest', sc)
    }
    people.say(people.staff.hattie, perfect ? 'Simply marvellous! A family will adore you.' : sc >= 2 ? 'Well done, dear!' : 'Keep practising, little one.', 3)
  }

  function close() {
    if (!st) return
    const done = !st.practice
    const sc = st.final ?? st.score
    st = null
    el.classList.remove('open')
    hud.root.classList.remove('quiz-open')
    player.frozen = false
    people.hattieDesk(false)
    sfx('uiPop')
    if (done) ctx.onMannersDone?.(sc)
  }

  // keys 1 / 2 / 3
  for (const [code, n] of [['Digit1', 0], ['Digit2', 1], ['Digit3', 2]]) onKey(code, () => st && st.phase === 'answer' && choose(st.order[n]))

  const cam = new Vector3()
  const look = new Vector3()
  let score = 0
  return {
    get active() {
      return !!st
    },
    get score() {
      return score
    },
    reset() {
      score = 0
    },
    setScore(s) {
      score = s
    },
    prompt(stage) {
      if (st) return null
      const q = player.renderPosition
      if (Math.hypot(q.x - MANNERS.stand.x, q.z - MANNERS.stand.z) > 3) return null
      const real = stage === 'manners'
      return { icon: '📝', text: real ? 'Take the Manners Test' : 'Practice manners', color: '#5a4ad9', pri: real ? 6 : 1, onTap: () => start(!real) }
    },
    target(stage) {
      return stage === 'manners' && !st ? { x: MANNERS.stand.x, y: 0, z: MANNERS.stand.z } : null
    },
    update(dt) {
      if (!st) return
      st.t += dt
      // camera: over your shoulder at Ms. Hattie
      // (tall screens: wider, and Ms. Hattie in the top half above the quiz sheet)
      const tall = innerHeight > innerWidth
      cam.set(MANNERS.stand.x + (tall ? 0.8 : 1.6), 2.4, MANNERS.stand.z + (tall ? 3.2 : 2.6))
      look.set(D.x, tall ? 0.2 : 1.6, D.z - 0.4)
      ctx.cam.shot(cam, look, tall ? 78 : 50, st.t < 0.05 && st.i < 0 ? 0 : 3)
      if (st.phase === 'intro') {
        if (st.t > 1.2) next()
        return
      }
      if (st.phase === 'type') {
        const text = st.qs[st.i].q
        const n = Math.min(text.length, Math.floor(st.t / 0.032))
        if (n !== st.typed) {
          if (n % 2 === 0) sfx('uiClick', { vol: 0.06 })
          st.typed = n
          qEl.textContent = text.slice(0, n)
        }
        if (n >= text.length && st.t > text.length * 0.032 + 0.25) showAnswers()
        return
      }
      if (st.phase === 'answer') {
        const left = 1 - st.t / MANNERS.time
        barEl.style.width = `${Math.max(0, left) * 100}%`
        const late = left < 0.34
        barEl.classList.toggle('late', late)
        if (late && Math.floor(st.t * 2) !== Math.floor((st.t - dt) * 2)) sfx('uiClick', { vol: 0.2 })
        if (left <= 0) choose(-1)
        return
      }
      if (st.phase === 'shown' && st.t > 1.5) next()
    },
    // set by stages when the real test finishes
    _done(s) {
      score = s
    },
  }
}
