// Parent mode (step 10). Once you've been adopted you can come back to the Home as a grown-up of any
// family you've collected and adopt a REAL kid.
//   PARENT side
//     - VISIT AS A PARENT (after your reveal) -> pick a family from your collection -> you arrive at the
//       front door, bigger (PARENT.scale), wearing that family's look; a banner says who you are
//     - kids waiting in the playroom get a floating 💌 over their head (only those can be adopted);
//       walk up: ADOPT <NAME> -> the server passes the offer on; the button waits while they decide
//     - YES: "<NAME> SAID YES!", hearts, a fanfare, the arrow points to the stage; when their curtain
//       rises (with your family) you get coins, a photo and the Parent of the Year sticker
//     - BACK TO BEING A KID = a New Day
//   KID side (adoptOffer): a card slides in, "<Name> wants to adopt you!" with the family, its rarity and
//     world, ACCEPT / NO THANKS and a countdown. Accept = called to the stage straight away
//     (nameCalled carries `by`), and the reveal is that family.
import { CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace } from 'three'
import { sfx } from '../audio.js'
import { FAMILIES, PARENT, RARITY } from '../config.js'
import { player, resetPlayer } from '../player.js'
import { syncYawToPlayer } from '../camera.js'

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const famOf = (id) => FAMILIES.find((f) => f.id === id)

function heartSprite() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')
  x.font = '96px serif'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillText('💌', 64, 70)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  const s = new Sprite(new SpriteMaterial({ map: t, transparent: true, depthWrite: false }))
  s.scale.set(0.8, 0.8, 1)
  s.renderOrder = 20
  s.visible = false
  return s
}

export function createParent(ctx) {
  const { scene, hud, fx, net, store } = ctx
  let fam = null // the family you visit as (null = you're a kid)
  let asking = null // { sid, name, until }
  let welcomeBy = null // a kid who said yes: { sid, name }

  // --- DOM: the family picker, the parent banner, the kid's offer card ------------------------------
  const picker = document.createElement('div')
  picker.className = 'ga-modal ga-picker'
  picker.innerHTML = '<div class="pk"><button class="ga-x">✕</button><h2>👪 Visit as a Parent</h2><p class="sub">Choose which family you are. Find a kid waiting in the Playroom and offer them a home!</p><div class="grid"></div></div>'
  hud.root.appendChild(picker)
  picker.querySelector('.ga-x').addEventListener('click', () => picker.classList.remove('open'))
  const banner = document.createElement('div')
  banner.className = 'ga-parentbar'
  hud.root.appendChild(banner)
  const offerEl = document.createElement('div')
  offerEl.className = 'ga-offer'
  hud.root.appendChild(offerEl)
  for (const el of [picker, offerEl]) el.addEventListener('pointerdown', (e) => e.stopPropagation())

  function openPicker() {
    const owned = store.data.families ?? []
    const grid = picker.querySelector('.grid')
    grid.innerHTML = ''
    for (const f of FAMILIES.filter((x) => owned.includes(x.id))) {
      const r = RARITY[f.rarity]
      const b = document.createElement('button')
      b.className = `ga-card has r-${f.rarity}`
      b.innerHTML = `<div class="sw" style="--a:${f.fx[0]};--b:${f.fx[1] ?? f.fx[0]}">👪</div><b>${esc(f.name)}</b><span class="rar" style="color:${r.color}">${r.label}</span><span class="w">🏡 ${esc(f.world)}</span>`
      b.addEventListener('click', () => {
        picker.classList.remove('open')
        enter(f.id)
      })
      grid.appendChild(b)
    }
    picker.classList.add('open')
    sfx('uiPop')
  }

  function enter(famId) {
    fam = famOf(famId)
    hud.fade(true, 500)
    sfx('whoosh', { vol: 0.3 })
    setTimeout(() => {
      ctx.onParentEnter?.()
      resetPlayer({ x: PARENT.enter.x, y: 0.05, z: PARENT.enter.z }, PARENT.enter.yaw)
      syncYawToPlayer()
      ctx.setParentLook(fam.id)
      banner.innerHTML = `<span>👪</span><b>Visiting as ${esc(fam.name)}</b><small>Find a kid with a 💌 in the Playroom</small>`
      banner.classList.add('on')
      hud.root.classList.add('parent-mode')
      setTimeout(() => hud.fade(false, 600), 200)
      hud.big(`HELLO, ${fam.name.replace(/^The /, '').toUpperCase()} PARENT!`, 'pink', 2)
      sfx('voice', { kind: fam.voice, vol: 0.4 })
      sfx('jingle')
      const q = player.renderPosition
      for (const col of fam.fx) fx.sparkle(q.x, q.y + 2, q.z, { count: 16, color: col, speed: 4, up: 4 })
      if (!net.online()) hud.toast('Parent visits need other kids online, and nobody else is here yet.', '📡')
    }, 520)
  }
  function leave() {
    fam = null
    asking = null
    welcomeBy = null
    ctx.setParentLook(null)
    banner.classList.remove('on')
    hud.root.classList.remove('parent-mode')
    for (const m of markers) m.visible = false
  }

  // --- Who can be adopted: real kids waiting in the playroom -----------------------------------------
  const markers = Array.from({ length: 12 }, () => {
    const s = heartSprite()
    scene.add(s)
    return s
  })
  function waitingKids() {
    return ctx.remoteKids().filter((p) => p.state?.stage === 'playroom' && !p.state?.parent && !p.state?.away)
  }
  function nearestKid() {
    const q = player.renderPosition
    let best = null
    let bd = PARENT.near
    for (const k of waitingKids()) {
      const d = Math.hypot(k.x - q.x, k.z - q.z)
      if (d < bd) {
        bd = d
        best = k
      }
    }
    return best
  }
  function ask(kid) {
    asking = { sid: kid.sid, name: kid.name, until: performance.now() + 22000 }
    net.sendHome('adoptRequest', { to: kid.sid })
    sfx('paChime', { vol: 0.25 })
    hud.toast(`Asking ${kid.name}...`, '💌')
  }

  // --- Server answers ---------------------------------------------------------------------------------
  let offer = null // the kid side: { from, name, family, until }
  function onMessage(type, m) {
    if (type === 'adoptResult' && fam) {
      const name = asking?.name ?? 'They'
      if (m.reason === 'asked') return
      asking = null
      if (m.ok) {
        welcomeBy = { sid: m.to, name }
        hud.big(`${name.toUpperCase()} SAID YES! 💖`, 'gold', 2.2)
        sfx('fanfare', { tier: 2 })
        sfx('heart')
        const q = player.renderPosition
        for (let i = 0; i < 4; i++) setTimeout(() => fx.sparkle(q.x, q.y + 2.3, q.z, { count: 14, color: i % 2 ? '#ff5f8f' : '#ff9ad0', speed: 2, up: 3, grav: -0.5, size: 0.3 }), i * 150)
        hud.toast(`Go to the stage for ${name}'s big reveal!`, '🎭')
      } else {
        const why = { no: `${name} said no thanks. Maybe another kid?`, notWaiting: `${name} isn't waiting in the playroom any more.`, busy: `${name} is answering someone else.`, cooldown: 'Give it a moment...', notParent: 'Only parents can adopt.' }[m.reason] ?? 'That did not work. Try again!'
        hud.toast(why, m.reason === 'no' ? '💔' : 'ℹ️')
        sfx(m.reason === 'no' ? 'deny' : 'uiClick', { vol: 0.25 })
      }
      return
    }
    if (type === 'adoptOffer') {
      // you're a kid: only while waiting in the playroom
      if (fam || ctx.stage() !== 'playroom') return net.sendHome('adoptReply', { from: m.from, yes: false })
      const f = famOf(m.family)
      if (!f) return net.sendHome('adoptReply', { from: m.from, yes: false })
      offer = { from: m.from, name: String(m.name ?? 'Someone').slice(0, 32), family: f, until: performance.now() + PARENT.offerTime * 1000 }
      const r = RARITY[f.rarity]
      offerEl.innerHTML = `<div class="oc" style="--a:${f.fx[0]};--b:${f.fx[1] ?? f.fx[0]};--rc:${r.color}"><small>💌 A FAMILY WANTS YOU!</small><h2>${esc(offer.name)}</h2><p>wants to adopt you into</p><h1>${esc(f.name)}</h1><span class="rar">${r.label}</span><p class="w">🏡 ${esc(f.world)} · 🚀 ${esc(f.ride)}</p><div class="tb"><i></i></div><div class="ob"><button class="no">No thanks</button><button class="yes">Yes please! 💖</button></div></div>`
      offerEl.classList.add('open')
      sfx('paChime', { vol: 0.4 })
      setTimeout(() => sfx('heart'), 500)
      offerEl.querySelector('.yes').addEventListener('click', () => reply(true))
      offerEl.querySelector('.no').addEventListener('click', () => reply(false))
    }
  }
  function reply(yes) {
    if (!offer) return
    net.sendHome('adoptReply', { from: offer.from, yes })
    offerEl.classList.remove('open')
    if (yes) {
      sfx('jingle')
      hud.toast(`${offer.name} is waiting on the stage with ${offer.family.name}!`, '🎭')
    } else sfx('uiClick')
    offer = null
  }

  return {
    get active() {
      return !!fam
    },
    get family() {
      return fam?.id ?? ''
    },
    onMessage,
    leave,
    // when the reveal of a kid YOU adopted happens (stages.js, `adopted` with bySid = you)
    revealed(kidName) {
      store.set('parented', (store.data.parented ?? 0) + 1)
      ctx.earn(PARENT.reward, { x: player.position.x, y: 2.2, z: player.position.z })
      hud.big(`YOU ADOPTED ${kidName.toUpperCase()}! 👪`, 'gold', 2.4)
      sfx('fanfare', { tier: 3 })
      ctx.snap(`I adopted ${kidName}! 👪`, fam?.id ?? '', 'parent')
      welcomeBy = null
    },
    prompt(stage) {
      if (fam) {
        if (asking) {
          if (performance.now() > asking.until) asking = null
          else return { icon: '⏳', text: `Waiting for ${asking.name}...`, color: '#a98bff', pri: 9, onTap: () => {} }
        }
        const kid = nearestKid()
        if (kid) return { icon: '💌', text: `Adopt ${kid.name}`, color: '#ff5f8f', pri: 8, onTap: () => ask(kid) }
        return { icon: '🏠', text: 'Back to being a kid', color: '#ff9a3a', pri: 1, onTap: () => ctx.onParentLeave?.() }
      }
      if ((stage === 'ride' || stage === 'world') && (store.data.families ?? []).length && !ctx.world) return { icon: '👪', text: 'Visit as a Parent', color: '#c06bff', pri: 2, onTap: openPicker }
      return null
    },
    target() {
      if (!fam || asking) return null
      if (welcomeBy) return { x: -15, y: 1.2, z: -30.2 } // the stage
      const kids = waitingKids()
      if (!kids.length) return { x: 15, y: 0, z: -16 } // the playroom door
      const q = player.renderPosition
      kids.sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))
      return { x: kids[0].x, y: 0, z: kids[0].z }
    },
    hint() {
      if (!fam) return null
      const n = waitingKids().length
      return welcomeBy ? `${welcomeBy.name} is heading to the stage! 🎭` : n ? `${n} kid${n > 1 ? 's' : ''} waiting for a family 💌` : 'No kids waiting yet... check the Playroom 🧸'
    },
    update(dt, t) {
      // the kid's countdown
      if (offer) {
        const left = (offer.until - performance.now()) / (PARENT.offerTime * 1000)
        const bar = offerEl.querySelector('.tb i')
        if (bar) bar.style.width = `${Math.max(0, left) * 100}%`
        if (left <= 0 || ctx.stage() !== 'playroom') reply(false)
      }
      // 💌 over the kids a parent can adopt
      const kids = fam ? waitingKids() : []
      markers.forEach((m, i) => {
        const k = kids[i]
        m.visible = !!k
        if (k) {
          m.position.set(k.x, k.y + 3.0 + Math.sin(t * 3 + i) * 0.15, k.z)
          const s = 0.75 + Math.sin(t * 6 + i) * 0.06
          m.scale.set(s, s, 1)
        }
      })
      // a parent sparkles in their family's colours
      if (fam && Math.random() < dt * 5) {
        const q = player.renderPosition
        fx.trail(q.x + (Math.random() - 0.5), q.y + 0.5 + Math.random() * 2, q.z + (Math.random() - 0.5), { glow: true, color: fam.fx[Math.floor(Math.random() * fam.fx.length)], size: 0.14, size1: 0.02, life: 1, vy: 0.4, alpha: 1, grav: 0 })
      }
    },
  }
}
