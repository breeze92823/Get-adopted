// The save: coins + everything you've collected in Get Adopted. Everything is bought with coins earned
// in game: no premium currency. Where it is saved is net.js's call: a signed-in player's progress lives
// on the server (../Get-adopted-backend), a guest's (or everyone's without a server) in this browser.
// `snapshot()` is the saved shape (bounded again by the backend's sanitize.ts), `hydrate(doc)` loads one;
// every change calls the save hook.
//
// data: coins, families (FAMILIES ids collected), goldens (golden pancakes), adoptions (times adopted),
// worlds (family worlds visited), moments ("<family>-<moment>"), outfit (the worn outfit code) +
// wardrobe ("<slot>-<id>" bought), mannersBest (0..4), milestones (collection chests claimed),
// parented (kids adopted as a parent), timed { id: epoch ms a timed reward ends, server clock } and
// dailyLocal (the offline Daily Reward calendar, kept for a Daily Reward later).
import { START_COINS } from './config.js'

const KEY = 'getadopted-save-v1'
const DAY_MS = 86_400_000
const defaults = () => ({
  coins: START_COINS,
  families: [],
  goldens: 0,
  adoptions: 0,
  worlds: [],
  moments: [],
  outfit: '',
  wardrobe: [],
  mannersBest: 0,
  milestones: [],
  parented: 0,
  timed: {},
  dailyLocal: { day: 0, last: -1, claimed: [] },
})

const data = defaults()
const listeners = new Set()
const emit = (e) => {
  for (const fn of listeners) fn(e)
}

// The game's clock for timed rewards: the server's when connected (net.js sets it).
let clock = () => Date.now()
let onSave = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(store.snapshot()))
  } catch {
    // storage blocked: this session only
  }
}
const save = () => onSave()

const isList = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string')
const count = (v, d) => (Number.isInteger(v) && v > 0 ? v : d)

export const store = {
  data,
  KEY,
  get coins() {
    return data.coins
  },
  on(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
  setClock(fn) {
    clock = fn
  },
  now: () => clock(),
  setSaveHook(fn) {
    onSave = fn
  },
  // from: optional world position the coins fly from (the HUD animates them).
  addCoins(n, from = null) {
    data.coins += n
    save()
    emit({ type: 'coins', delta: n, from })
    return n
  },
  spend(n) {
    if (data.coins < n) {
      emit({ type: 'broke', need: n })
      return false
    }
    data.coins -= n
    save()
    emit({ type: 'coins', delta: -n })
    return true
  },
  own(list, id) {
    if (!data[list].includes(id)) data[list].push(id)
    save()
    emit({ type: 'own', list, id })
  },
  set(key, value) {
    data[key] = value
    save()
    emit({ type: 'set', key, value })
  },

  // --- Timed rewards (none yet: kept for event boosts) ------------------------------------------------
  timeLeft(id) {
    const at = data.timed[id]
    return at ? Math.max(0, (at - clock()) / 1000) : 0
  },
  has(id) {
    return store.timeLeft(id) > 0
  },
  grantTimed(id, minutes) {
    const from = Math.max(clock(), data.timed[id] ?? 0)
    data.timed[id] = from + minutes * 60_000
    save()
    emit({ type: 'timed', id })
  },

  // --- Get Adopted -------------------------------------------------------------------------------------
  // Adopted by family `id`; true the first time (a NEW collection entry).
  adopt(id) {
    data.adoptions++
    const isNew = !data.families.includes(id)
    if (isNew) data.families.push(id)
    save()
    emit({ type: 'families', id, isNew })
    return isNew
  },
  // A family world reached; true the first time.
  visitWorld(id) {
    if (data.worlds.includes(id)) return false
    data.worlds.push(id)
    save()
    return true
  },
  hasMoment(fam, id) {
    return data.moments.includes(`${fam}-${id}`)
  },
  // A family moment (dinner / story / photo); true the first time for that family.
  addMoment(fam, id) {
    const key = `${fam}-${id}`
    if (data.moments.includes(key)) return false
    data.moments.push(key)
    save()
    emit({ type: 'moment', key })
    return true
  },
  addGolden() {
    data.goldens++
    save()
    emit({ type: 'goldens', n: data.goldens })
  },

  // --- Offline Daily Reward calendar (the same rules as the backend's daily.ts) ---------------------
  localDaily() {
    const d = data.dailyLocal
    const today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / DAY_MS)
    if (d.last < today) {
      if (d.day === 0 || d.claimed.length >= 7) {
        d.day = 1
        d.claimed = []
      } else d.day = Math.min(7, d.day + 1)
      d.last = today
      save()
    }
    const midnight = new Date()
    midnight.setHours(24, 0, 0, 0)
    return { unlocked: d.day, claimed: [...d.claimed], nextAt: midnight.getTime(), serverTime: Date.now() }
  },
  claimLocalDaily(i) {
    const v = store.localDaily()
    if (i < 0 || i >= v.unlocked || v.claimed.includes(i)) return false
    data.dailyLocal.claimed.push(i)
    save()
    return true
  },

  // --- Save shape -----------------------------------------------------------------------------------
  snapshot() {
    return {
      coins: Math.floor(data.coins),
      families: [...data.families],
      goldens: data.goldens,
      adoptions: data.adoptions,
      worlds: [...data.worlds],
      moments: [...data.moments],
      outfit: data.outfit,
      wardrobe: [...data.wardrobe],
      mannersBest: data.mannersBest,
      milestones: [...data.milestones],
      parented: data.parented,
      timed: { ...data.timed },
      dailyLocal: { ...data.dailyLocal, claimed: [...data.dailyLocal.claimed] },
    }
  },
  // Loads a save (server doc or browser save); missing fields keep a fresh player's values.
  hydrate(doc) {
    const d = defaults()
    const src = doc && typeof doc === 'object' ? doc : {}
    data.coins = Number.isFinite(src.coins) ? src.coins : d.coins
    data.families = isList(src.families) ? [...src.families] : d.families
    data.goldens = count(src.goldens, d.goldens)
    data.adoptions = count(src.adoptions, d.adoptions)
    data.worlds = isList(src.worlds) ? [...src.worlds] : d.worlds
    data.moments = isList(src.moments) ? [...src.moments] : d.moments
    data.outfit = typeof src.outfit === 'string' && /^o-[A-Za-z0-9]{1,12}$/.test(src.outfit) ? src.outfit : d.outfit
    data.wardrobe = isList(src.wardrobe) ? [...src.wardrobe] : d.wardrobe
    data.mannersBest = Number.isInteger(src.mannersBest) ? Math.max(0, Math.min(4, src.mannersBest)) : d.mannersBest
    data.milestones = isList(src.milestones) ? [...src.milestones] : d.milestones
    data.parented = count(src.parented, d.parented)
    data.timed = src.timed && typeof src.timed === 'object' ? { ...src.timed } : {}
    const dl = src.dailyLocal
    data.dailyLocal = dl && Number.isInteger(dl.day) && Array.isArray(dl.claimed) ? { day: dl.day, last: dl.last ?? -1, claimed: [...dl.claimed] } : d.dailyLocal
    emit({ type: 'hydrate' })
    emit({ type: 'coins', delta: 0 })
  },
  // A browser save, or null. `key` = KEY (guests / no server) or a per-account mirror (net.js).
  localLoad(key = KEY) {
    try {
      const raw = localStorage.getItem(key)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  },
  localSave(key = KEY) {
    try {
      localStorage.setItem(key, JSON.stringify(store.snapshot()))
    } catch {
      // ignore
    }
  },
}

// The browser save loads at once (net.js swaps in the server's when it answers).
const local = store.localLoad()
if (local) store.hydrate(local)
