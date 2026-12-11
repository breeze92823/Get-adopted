// Album photos (step 8), kept on this device in IndexedDB: small JPEG thumbnails (PHOTOS.w x PHOTOS.h)
// with a caption, the family, a kind (photo / adopted / golden / makeover / arrive) and the time. The
// newest PHOTOS.max are kept (starred ones are never dropped). Everything is async and never throws:
// without IndexedDB (private mode) it falls back to memory for the session.
import { PHOTOS } from '../config.js'

const DB = 'getadopted-album'
const STORE = 'photos'
let dbp = null
const memory = []

function db() {
  if (dbp) return dbp
  dbp = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true })
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  return dbp
}
function tx(mode, fn) {
  return db().then(
    (d) =>
      new Promise((resolve) => {
        if (!d) return resolve(fn(null))
        try {
          const t = d.transaction(STORE, mode)
          const out = fn(t.objectStore(STORE))
          t.oncomplete = () => resolve(out?.result ?? out)
          t.onerror = () => resolve(null)
        } catch {
          resolve(null)
        }
      }),
  )
}

// A full-size frame (data URL) -> a small cropped JPEG data URL.
export function thumbnail(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null)
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = PHOTOS.w
      c.height = PHOTOS.h
      const x = c.getContext('2d')
      // cover-crop the middle of the frame
      const k = Math.max(PHOTOS.w / img.width, PHOTOS.h / img.height)
      const w = img.width * k
      const h = img.height * k
      x.drawImage(img, (PHOTOS.w - w) / 2, (PHOTOS.h - h) / 2, w, h)
      resolve(c.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => resolve(null)
    img.src = url
  })
}

export async function addPhoto({ url, caption, fam = '', kind = 'photo' }) {
  const thumb = await thumbnail(url)
  if (!thumb) return null
  const rec = { url: thumb, caption, fam, kind, at: Date.now(), star: false }
  const ok = await tx('readwrite', (s) => (s ? s.add(rec) : (memory.push({ ...rec, id: memory.length + 1 }), null)))
  await trim()
  return ok
}
export async function listPhotos() {
  const all = await tx('readonly', (s) => (s ? s.getAll() : null))
  const list = Array.isArray(all) ? all : memory.slice()
  return list.sort((a, b) => b.at - a.at)
}
export function setStar(id, star) {
  return tx('readwrite', (s) => {
    if (!s) {
      const p = memory.find((m) => m.id === id)
      if (p) p.star = star
      return null
    }
    const g = s.get(id)
    g.onsuccess = () => g.result && s.put({ ...g.result, star })
    return null
  })
}
export function deletePhoto(id) {
  return tx('readwrite', (s) => {
    if (!s) {
      const i = memory.findIndex((m) => m.id === id)
      if (i >= 0) memory.splice(i, 1)
      return null
    }
    s.delete(id)
    return null
  })
}
async function trim() {
  const list = await listPhotos()
  const loose = list.filter((p) => !p.star)
  for (const p of loose.slice(PHOTOS.max)) await deletePhoto(p.id)
}
