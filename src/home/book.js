// The collection book (step 8). Opened from the 👪 pill (or C). Four tabs:
//   👪 FAMILIES - progress bar, the milestone coin chests (MILESTONES: claim with a jingle + coins flying),
//                 every family card (rarity frame, NEW badge, ??? for secrets you haven't found); tap one
//                 you have to open its Album page
//   📖 ALBUM    - a stickers page (STICKERS, earned from your save) then one page per family you've had:
//                 its world, the three moments as stamped stickers (or dashed ? slots), its photos as
//                 polaroids. ‹ › flip pages (3D flip + paper sound), swipe on touch
//   📸 PHOTOS   - every snapshot (auto-snapped big moments + family photos): tap to enlarge, ⭐ to keep
//                 it forever, 💾 save as a picture, 🗑 delete (tap twice)
//   📊 STATS    - your numbers
// NEW badges / the red dot on the pill come from what you haven't looked at yet (kept in this browser).
import { FAMILIES, MILESTONES, MOMENTS, RARITY, STICKERS, WARDROBE } from '../config.js'
import { sfx } from '../audio.js'
import { deletePhoto, listPhotos, setStar } from './photos.js'

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const SEEN_KEY = 'getadopted-seen'
const RANK = { common: 0, rare: 1, epic: 2, legendary: 3, secret: 4 }

export function stickerEarned(id, d) {
  const fams = d.families ?? []
  switch (id) {
    case 'first':
      return fams.length > 0
    case 'golden':
      return (d.goldens ?? 0) >= 1
    case 'golden5':
      return (d.goldens ?? 0) >= 5
    case 'manners':
      return (d.mannersBest ?? 0) >= 4
    case 'moments':
      return fams.some((f) => MOMENTS.every((m) => (d.moments ?? []).includes(`${f}-${m.id}`)))
    case 'worlds3':
      return (d.worlds ?? []).length >= 3
    case 'rare':
      return fams.some((f) => RANK[FAMILIES.find((x) => x.id === f)?.rarity] >= 2)
    case 'secret':
      return fams.some((f) => FAMILIES.find((x) => x.id === f)?.secret)
    case 'style':
      return (d.wardrobe ?? []).length >= 5
    case 'adopt10':
      return (d.adoptions ?? 0) >= 10
    case 'parent':
      return (d.parented ?? 0) >= 1
  }
  return false
}

export function createBook(ctx) {
  const { hud, store } = ctx
  let seen = { fams: [], stickers: [], photoAt: 0 }
  try {
    seen = { ...seen, ...JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') }
  } catch {
    // fresh
  }
  const saveSeen = () => {
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(seen))
    } catch {
      // session only
    }
  }

  const root = document.createElement('div')
  root.className = 'ga-modal ga-bookx'
  root.innerHTML = `<div class="bk"><button class="ga-x">✕</button><div class="btabs">${[
    ['fam', '👪', 'Families'],
    ['album', '📖', 'Album'],
    ['photos', '📸', 'Photos'],
    ['stats', '📊', 'Stats'],
  ]
    .map(([id, i, l]) => `<button data-t="${id}"><span>${i}</span>${l}<i class="nd"></i></button>`)
    .join('')}</div><div class="bpage"></div><div class="bnav"><button class="prev">‹</button><span class="pn"></span><button class="next">›</button></div></div><div class="lightbox"></div>`
  hud.root.appendChild(root)
  const page = root.querySelector('.bpage')
  const nav = root.querySelector('.bnav')
  const pn = root.querySelector('.pn')
  const lb = root.querySelector('.lightbox')
  let tab = 'fam'
  let albumPage = 0
  let photos = []

  root.querySelector('.ga-x').addEventListener('click', close)
  root.addEventListener('pointerdown', (e) => {
    if (e.target === root) close()
  })
  for (const b of root.querySelectorAll('.btabs button')) {
    b.addEventListener('click', () => {
      tab = b.dataset.t
      sfx('uiClick')
      if (tab === 'album') albumPage = 0
      render('none')
    })
  }
  root.querySelector('.prev').addEventListener('click', () => flip(-1))
  root.querySelector('.next').addEventListener('click', () => flip(1))
  // swipe on touch
  let sx = null
  page.addEventListener('pointerdown', (e) => (sx = e.clientX))
  page.addEventListener('pointerup', (e) => {
    if (sx === null || tab !== 'album') return
    const dx = e.clientX - sx
    sx = null
    if (Math.abs(dx) > 50) flip(dx < 0 ? 1 : -1)
  })

  const owned = () => store.data.families ?? []
  const albumFams = () => FAMILIES.filter((f) => owned().includes(f.id))
  const pages = () => 1 + albumFams().length

  function flip(dir) {
    const n = pages()
    const next = Math.max(0, Math.min(n - 1, albumPage + dir))
    if (next === albumPage) {
      sfx('deny', { vol: 0.12 })
      return
    }
    albumPage = next
    sfx('paper', { vol: 0.4 })
    sfx('whoosh', { vol: 0.12, dur: 0.3 })
    render(dir > 0 ? 'flip-r' : 'flip-l')
  }

  // --- Pages ------------------------------------------------------------------------------------------
  function famPage() {
    const have = owned()
    const n = FAMILIES.filter((f) => !f.secret && have.includes(f.id)).length
    const sec = FAMILIES.filter((f) => f.secret && have.includes(f.id)).length
    const chests = MILESTONES.map((m) => {
      const reached = m.at === 'secret' ? sec > 0 : n >= m.at
      const got = store.data.milestones.includes(m.id)
      const cls = got ? 'got' : reached ? 'ready' : 'locked'
      return `<button class="chest ${cls}" data-m="${m.id}"><span class="ci">${got ? '✅' : reached ? '🎁' : '🔒'}</span><b>${m.at === 'secret' ? '🤫' : `${m.at}/16`}</b><small>${esc(m.label)}</small><em>🪙 ${m.coins}</em></button>`
    }).join('')
    const cards = FAMILIES.map((f) => {
      const has = have.includes(f.id)
      const r = RARITY[f.rarity]
      const isNew = has && !seen.fams.includes(f.id)
      return `<button class="ga-card ${has ? 'has' : 'locked'} r-${f.rarity}" data-f="${f.id}">${isNew ? '<span class="newb">NEW!</span>' : ''}<div class="sw" style="--a:${f.fx[0]};--b:${f.fx[1] ?? f.fx[0]}">${has ? '👪' : f.secret ? '❔' : '🔒'}</div><b>${has || !f.secret ? esc(f.name) : '???'}</b><span class="rar" style="color:${r.color}">${r.label}</span>${has ? `<span class="w">🏡 ${esc(f.world)}</span>` : f.secret ? `<span class="w">${esc(f.hint ?? '')}</span>` : ''}</button>`
    }).join('')
    return `<h2>Family Collection</h2><div class="prog"><div class="bar"><i style="width:${(n / 16) * 100}%"></i></div><span>${n} / 16 · 🤫 ${sec} secret</span></div><div class="chests">${chests}</div><div class="grid">${cards}</div>`
  }

  function stickersPage() {
    const d = store.data
    const items = STICKERS.map((s) => {
      const got = stickerEarned(s.id, d)
      const isNew = got && !seen.stickers.includes(s.id)
      return `<div class="stk ${got ? 'got' : ''} ${isNew ? 'fresh' : ''}" style="--r:${(s.id.length * 7) % 14 - 7}deg"><span>${got ? s.icon : '❔'}</span><b>${esc(s.label)}</b><small>${esc(got ? '' : s.hint)}</small></div>`
    }).join('')
    const got = STICKERS.filter((s) => stickerEarned(s.id, d)).length
    return `<div class="apage stickers"><h2>📖 My Album</h2><p class="sub">Stickers ${got} / ${STICKERS.length}</p><div class="stks">${items}</div><p class="tip">${albumFams().length ? 'Flip the page to see your families ›' : 'Get adopted to start filling your Album!'}</p></div>`
  }

  function familyAlbumPage(f) {
    const mo = MOMENTS.map((m) => {
      const done = store.hasMoment(f.id, m.id)
      return `<div class="mo ${done ? 'got' : ''}"><span>${done ? m.icon : '?'}</span><b>${esc(m.label)}</b></div>`
    }).join('')
    const pics = photos.filter((p) => p.fam === f.id)
    const strip = pics.length
      ? pics
          .slice(0, 6)
          .map((p, i) => `<button class="pol" data-id="${p.id}" style="--r:${(i % 2 ? 1 : -1) * (2 + (i % 3))}deg"><img alt="" src="${p.url}"><span>${esc(p.caption)}</span></button>`)
          .join('')
      : `<p class="empty">No photos yet: take a 📸 Family Photo in ${esc(f.world)}!</p>`
    const r = RARITY[f.rarity]
    const visited = (store.data.worlds ?? []).includes(f.id)
    return `<div class="apage fam" style="--a:${f.fx[0]};--b:${f.fx[1] ?? f.fx[0]}"><div class="ah"><b>${esc(f.name)}</b><span class="rar" style="background:${r.color}">${r.label}</span><small>🏡 ${esc(f.world)} · 🚀 ${esc(f.ride)}${visited ? ' · ✅ visited' : ''}</small></div><div class="mos">${mo}</div><div class="pols">${strip}</div></div>`
  }

  function photosPage() {
    if (!photos.length) return '<h2>📸 Photos</h2><p class="empty">Your best moments are snapped here automatically: golden pancakes, makeovers, adoptions, new worlds and family photos.</p>'
    return `<h2>📸 Photos <small>(${photos.length})</small></h2><div class="gal">${photos
      .map((p) => `<button class="pol ${p.star ? 'star' : ''} ${p.at > seen.photoAt ? 'freshp' : ''}" data-id="${p.id}"><img alt="" src="${p.url}"><span>${esc(p.caption)}</span>${p.star ? '<i>⭐</i>' : ''}</button>`)
      .join('')}</div><p class="tip">Photos stay on this device. ⭐ a photo to keep it forever.</p>`
  }

  function statsPage() {
    const d = store.data
    const rows = [
      ['🏡', 'Times adopted', d.adoptions ?? 0],
      ['👪', 'Families collected', `${(d.families ?? []).length} / ${FAMILIES.length}`],
      ['🚀', 'Worlds visited', (d.worlds ?? []).length],
      ['💖', 'Family moments', (d.moments ?? []).length],
      ['🥞', 'Golden pancakes', d.goldens ?? 0],
      ['📝', 'Best manners', `${'⭐'.repeat(d.mannersBest ?? 0)}${'☆'.repeat(4 - (d.mannersBest ?? 0))}`],
      ['🎀', 'Wardrobe items', `${(d.wardrobe ?? []).length} / ${Object.values(WARDROBE).flat().filter((i) => i.price > 0).length}`],
      ['📸', 'Photos', photos.length],
      ['👪', 'Kids you adopted', d.parented ?? 0],
      ['🪙', 'Coins', store.coins],
    ]
    return `<h2>📊 My Stats</h2><div class="stats">${rows.map(([i, l, v]) => `<div class="st"><span>${i}</span><b>${esc(l)}</b><em>${esc(v)}</em></div>`).join('')}</div>`
  }

  function render(anim) {
    for (const b of root.querySelectorAll('.btabs button')) b.classList.toggle('on', b.dataset.t === tab)
    let html = ''
    if (tab === 'fam') html = famPage()
    else if (tab === 'album') html = albumPage === 0 ? stickersPage() : familyAlbumPage(albumFams()[albumPage - 1])
    else if (tab === 'photos') html = photosPage()
    else html = statsPage()
    page.innerHTML = html
    page.classList.remove('flip-l', 'flip-r', 'fade')
    void page.offsetWidth
    page.classList.add(anim && anim !== 'none' ? anim : 'fade')
    nav.style.display = tab === 'album' ? '' : 'none'
    pn.textContent = `${albumPage + 1} / ${pages()}`
    // looking at the families page counts as seeing them (the NEW badges show this once)
    if (tab === 'fam') {
      seen.fams = [...(store.data.families ?? [])]
      saveSeen()
    }
    // wiring
    for (const c of page.querySelectorAll('.chest.ready')) c.addEventListener('click', () => claim(c.dataset.m, c))
    for (const c of page.querySelectorAll('.ga-card.has')) {
      c.addEventListener('click', () => {
        tab = 'album'
        albumPage = 1 + albumFams().findIndex((f) => f.id === c.dataset.f)
        sfx('paper', { vol: 0.4 })
        render('flip-r')
      })
    }
    for (const p of page.querySelectorAll('.pol')) p.addEventListener('click', () => openPhoto(Number(p.dataset.id)))
    // stickers just earned stamp in
    if (tab === 'album' && albumPage === 0) {
      const fresh = page.querySelectorAll('.stk.fresh')
      fresh.forEach((_, i) => setTimeout(() => sfx('stamp', { vol: 0.25 }), 300 + i * 220))
      for (const s of STICKERS) if (stickerEarned(s.id, store.data) && !seen.stickers.includes(s.id)) seen.stickers.push(s.id)
    }
    if (tab === 'album' && albumPage > 0) for (const m of page.querySelectorAll('.mo.got')) m.style.animationDelay = `${Math.random() * 0.3}s`
    updateDots()
  }

  function claim(id, el) {
    const m = MILESTONES.find((x) => x.id === id)
    if (!m || store.data.milestones.includes(id)) return
    store.own('milestones', id)
    el.classList.add('opening')
    sfx('jingle')
    setTimeout(() => sfx('cashDing'), 300)
    setTimeout(() => sfx('fanfare', { tier: 1 }), 500)
    hud.big(`${m.label.toUpperCase()}!`, 'gold', 1.6)
    ctx.earn(m.coins, null)
    setTimeout(() => render('none'), 900)
  }

  // --- Lightbox ---------------------------------------------------------------------------------------
  let delArmed = false
  function openPhoto(id) {
    const p = photos.find((x) => x.id === id)
    if (!p) return
    delArmed = false
    lb.innerHTML = `<div class="lbx"><img alt="" src="${p.url}"><b>${esc(p.caption)}</b><small>${new Date(p.at).toLocaleDateString()}</small><div class="lbb"><button class="s">${p.star ? '⭐ Kept' : '☆ Keep'}</button><a class="d" download="get-adopted-${p.id}.jpg" href="${p.url}">💾 Save</a><button class="del">🗑</button><button class="c">Close</button></div></div>`
    lb.classList.add('open')
    sfx('uiPop')
    lb.querySelector('.c').addEventListener('click', closePhoto)
    lb.querySelector('.s').addEventListener('click', async () => {
      p.star = !p.star
      await setStar(p.id, p.star)
      sfx(p.star ? 'sparkleUp' : 'uiClick')
      lb.querySelector('.s').textContent = p.star ? '⭐ Kept' : '☆ Keep'
    })
    lb.querySelector('.del').addEventListener('click', async (e) => {
      if (!delArmed) {
        delArmed = true
        e.currentTarget.textContent = 'Delete?'
        sfx('uiClick')
        return
      }
      await deletePhoto(p.id)
      sfx('whoosh', { vol: 0.2 })
      photos = photos.filter((x) => x.id !== p.id)
      closePhoto()
      render('none')
    })
  }
  function closePhoto() {
    lb.classList.remove('open')
  }
  lb.addEventListener('pointerdown', (e) => e.target === lb && closePhoto())

  // --- Open / close + the "something new" dots ------------------------------------------------------
  function unseen() {
    const d = store.data
    const fam = (d.families ?? []).some((f) => !seen.fams.includes(f)) || MILESTONES.some((m) => !d.milestones.includes(m.id) && (m.at === 'secret' ? FAMILIES.some((f) => f.secret && d.families.includes(f.id)) : FAMILIES.filter((f) => !f.secret && d.families.includes(f.id)).length >= m.at))
    const album = STICKERS.some((s) => stickerEarned(s.id, d) && !seen.stickers.includes(s.id))
    const pics = photos.some((p) => p.at > seen.photoAt)
    return { fam, album, photos: pics }
  }
  function updateDots() {
    const u = unseen()
    for (const b of root.querySelectorAll('.btabs button')) b.querySelector('.nd').style.display = u[b.dataset.t] ? 'block' : 'none'
    hud.setBookDot(u.fam || u.album || u.photos)
  }
  async function open(which) {
    photos = await listPhotos()
    tab = which ?? (unseen().fam ? 'fam' : unseen().album ? 'album' : unseen().photos ? 'photos' : 'fam')
    albumPage = 0
    root.classList.add('open')
    document.body.classList.add('book-open') // the touch controls step aside (home.css)
    sfx('paper', { vol: 0.5 })
    sfx('uiPop')
    render('fade')
  }
  function close() {
    if (!root.classList.contains('open')) return
    // what you've now looked at
    if (tab === 'fam') seen.fams = [...(store.data.families ?? [])]
    if (tab === 'photos' && photos.length) seen.photoAt = Math.max(seen.photoAt, ...photos.map((p) => p.at))
    saveSeen()
    root.classList.remove('open')
    document.body.classList.remove('book-open')
    closePhoto()
    sfx('uiClick')
    updateDots()
  }
  // looking at a tab counts as seeing it
  for (const b of root.querySelectorAll('.btabs button')) {
    b.addEventListener('click', () => {
      if (b.dataset.t === 'photos' && photos.length) seen.photoAt = Math.max(seen.photoAt, ...photos.map((p) => p.at))
      saveSeen()
    })
  }

  store.on((e) => {
    if (e.type === 'families' || e.type === 'hydrate' || e.type === 'moment' || e.type === 'goldens') updateDots()
  })
  listPhotos().then((p) => {
    photos = p
    updateDots()
  })

  return {
    open,
    close,
    get isOpen() {
      return root.classList.contains('open')
    },
    // a new photo was saved (photos.js): refresh the dot
    async photoAdded() {
      photos = await listPhotos()
      updateDots()
    },
    toggle() {
      if (root.classList.contains('open')) close()
      else open()
    },
  }
}
