// The other real players: the other kids in the Children's Home (and in a family world). Every client
// in the room is on the server's roster (net.room.state.players, backend presence.ts); each one is drawn
// here with their own Bloxity look (base rig + equipped cosmetics + proportions), walk cycle, name tag,
// their Sunday-best outfit (`hat` = an outfit code, home/outfit.js), sitting / knocked-over poses, the
// emote they play and their chat bubble. Positions are drawn REMOTE.delay behind real time, interpolated
// between the poses they send ~10 a second.
//
// Who you see: everyone at the Home (zone 'home'); in a family world (zone 'world') only the kids in the
// same family's world (same `dest`). Parents (parent mode, `parent` = a family id) are drawn bigger and in
// that family's look; a kid waiting in the playroom gets a 🧸 on their tag.
import { Group, Vector3 } from 'three'
import { FAMILIES, PARENT, PLAYER_DIMS, REMOTE } from './config.js'
import { net } from './net.js'
import { playerInRoom, playerJoined, skinTextureUrlFor } from './bloxity.js'
import { buildDefaultCharacter, loadBaseCharacter } from './avatar/character.js'
import { applyProportions, attachEquippedAccessories, setGrownUp } from './avatar/loader.js'
import { disposeAnimator, makeAnimator } from './avatar/animator.js'
import { label } from './propkit.js'
import { SIT } from './seating.js'
import { createEmotePlayer } from './emotes.js'
import { animateOutfit, decodeOutfit, takeOff, wearOutfit } from './home/outfit.js'
import { makeParts } from './home/people.js'

const KO = { Spine1: { x: -1.3 }, ArmL1: { z: 1.2 }, ArmR1: { z: -1.2 }, LegL1: { x: 0.1 }, LegR1: { x: -0.1 } }
const OVERLAYS = { sit: SIT, ko: KO }
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

// me: () => { zone, dest } of the local player.
export function createRemotePassengers({ scene, crowd, me }) {
  const people = new Map() // sessionId -> kid
  let roomRef = null
  let clock = 0

  function sameScene(s, mine) {
    if (s.zone !== mine.zone) return false
    return s.zone !== 'world' || s.dest === mine.dest
  }
  function tagText(s) {
    const away = s.away ? ' (away)' : s.idle ? ' (idle)' : ''
    if (s.parent) return `👪 ${s.username || 'Parent'} · ${(FAMILIES.find((f) => f.id === s.parent)?.name ?? 'Family').replace(/^The /, '')}${away}`
    if (s.zone === 'home' && s.stage === 'playroom') return `🧸 ${s.username || 'Kid'}${away}`
    return `${s.username || 'Kid'}${away}`
  }
  const tagColor = (s) => (s.away || s.idle ? '#a9b2c2' : s.parent ? '#ffd0f0' : '#ffffff')

  // --- One kid --------------------------------------------------------------------------------------
  function create(sid, s, announce) {
    const group = new Group()
    group.rotation.order = 'YXZ'
    group.visible = false
    scene.add(group)
    const tag = label(tagText(s), 0.32, { color: tagColor(s) })
    tag.visible = false
    tag.renderOrder = 19
    scene.add(tag)
    const p = {
      sid,
      group,
      tag,
      tagText: tagText(s),
      avatar: null,
      animator: null,
      hat: null, // the worn outfit (head group, body pieces in userData.extra)
      hatKind: '',
      parentParts: null,
      parentKind: '',
      look: null, // the avatar JSON loaded (null = not yet)
      gen: 0,
      emote: createEmotePlayer(),
      emoteId: '',
      buf: [], // interpolation samples [{ t, x, y, z, yaw, speed }]
      last: '',
      x: s.x,
      y: s.y,
      z: s.z,
      yaw: s.yaw,
      speed: 0,
      active: true,
      shown: false,
      uid: s.uid,
      name: s.username,
      state: s,
    }
    setAvatar(p, buildDefaultCharacter())
    loadLook(p, s.avatar)
    people.set(sid, p)
    if (announce) playerJoined(s.username)
    else playerInRoom(s.username)
    return p
  }

  function setAvatar(p, next) {
    if (p.avatar) p.group.remove(p.avatar)
    disposeAnimator(p.animator)
    p.avatar = next
    p.group.add(next)
    p.animator = makeAnimator(next)
    next.rotation.set(0, 0, 0)
    next.position.y = 0
    takeOff(p.hat) // the outfit is worn again on the new avatar
    p.hat = null
    p.hatKind = ''
  }

  async function loadLook(p, json) {
    p.look = json || ''
    const gen = ++p.gen
    let look = null
    try {
      look = json ? JSON.parse(json) : null
    } catch {
      look = null
    }
    try {
      const root = await loadBaseCharacter()
      if (gen !== p.gen || !p.active) return
      const equipped = look?.equipped && typeof look.equipped === 'object' ? look.equipped : null
      if (equipped) await attachEquippedAccessories(root, equipped, { skinTextureUrl: skinTextureUrlFor(equipped) })
      if (gen !== p.gen || !p.active) return
      applyProportions(root, look?.proportions ?? null, !!p.parentKind)
      setAvatar(p, root)
    } catch (err) {
      console.warn('[remote] avatar load failed; default look', err)
    }
  }

  function dispose(p) {
    p.active = false
    p.gen++
    disposeAnimator(p.animator)
    takeOff(p.hat)
    scene.remove(p.group, p.tag)
    p.tag.material.map?.dispose()
    p.tag.material.dispose()
  }

  // --- Sync from the roster -------------------------------------------------------------------------
  function sync() {
    const room = net.room
    if (room !== roomRef) {
      for (const p of people.values()) dispose(p)
      people.clear()
      roomRef = room
    }
    if (!room?.state?.players) return
    const seen = new Set()
    const first = !people.size && clock < 2
    room.state.players.forEach((s, sid) => {
      if (sid === room.sessionId) return
      seen.add(sid)
      let p = people.get(sid)
      if (!p) p = create(sid, s, !first)
      p.state = s
      p.uid = s.uid
      p.name = s.username
      const key = `${s.x}|${s.y}|${s.z}|${s.yaw}|${s.speed}`
      if (key !== p.last) {
        p.last = key
        p.buf.push({ t: clock, x: s.x, y: s.y, z: s.z, yaw: s.yaw, speed: s.speed })
        if (p.buf.length > 20) p.buf.shift()
      }
    })
    for (const [sid, p] of people) {
      if (seen.has(sid)) continue
      dispose(p)
      people.delete(sid)
    }
  }

  // Position at render time (REMOTE.delay behind): between the two samples around it.
  function interpolate(p) {
    const b = p.buf
    if (!b.length) return
    const t = clock - REMOTE.delay
    while (b.length > 2 && b[1].t <= t) b.shift()
    const a = b[0]
    const c = b[1]
    if (!c || t <= a.t) {
      const n = b[b.length - 1]
      p.x += (n.x - p.x) * 0.25
      p.y += (n.y - p.y) * 0.25
      p.z += (n.z - p.z) * 0.25
      p.yaw += wrap(n.yaw - p.yaw) * 0.25
      p.speed = n.speed
      return
    }
    const k = Math.min(1, (t - a.t) / (c.t - a.t || 1))
    p.x = a.x + (c.x - a.x) * k
    p.y = a.y + (c.y - a.y) * k
    p.z = a.z + (c.z - a.z) * k
    p.yaw = a.yaw + wrap(c.yaw - a.yaw) * k
    p.speed = a.speed + (c.speed - a.speed) * k
    // Teleports (a ride, a new day, respawn): snap.
    if (Math.hypot(c.x - a.x, c.z - a.z) > 8) {
      p.x = c.x
      p.y = c.y
      p.z = c.z
    }
  }

  const camPos = new Vector3()
  const order = []
  const animIn = { grounded: true, speed: 0, verticalVelocity: 0, turn: 0, overlay: null, overlayWeight: 0 }

  function draw(p, dt) {
    const s = p.state
    const g = p.group
    g.visible = true
    g.position.set(p.x, p.y, p.z)
    g.rotation.set(0, p.yaw, 0)
    if (s.avatar !== p.look) loadLook(p, s.avatar)
    // the Sunday-best outfit
    if (s.hat !== p.hatKind && p.avatar) {
      takeOff(p.hat)
      p.hat = null
      p.hatKind = s.hat
      const o = decodeOutfit(s.hat)
      if (o) {
        p.animator?.rig.resetToBindPose()
        p.avatar.rotation.set(0, 0, 0)
        p.avatar.position.y = 0
        const sc = g.scale.x
        g.scale.setScalar(1)
        p.hat = wearOutfit(p.avatar, g, o)
        g.scale.setScalar(sc)
      }
    }
    if (p.hat) animateOutfit(p.hat, clock, p.speed ?? 0)
    // parent mode: a grown-up's size + their family's look
    if ((s.parent || '') !== p.parentKind) {
      p.parentParts?.removeFromParent()
      p.parentParts = null
      p.parentKind = s.parent || ''
      setGrownUp(p.avatar, !!p.parentKind)
      const fam = FAMILIES.find((f) => f.id === s.parent)
      if (fam) {
        p.parentParts = makeParts(fam)
        g.add(p.parentParts)
      }
    }
    g.scale.setScalar(p.parentKind ? PARENT.scale : 1)
    const text = tagText(s)
    if (text !== p.tagText) {
      p.tagText = text
      scene.remove(p.tag)
      p.tag.material.map?.dispose()
      p.tag.material.dispose()
      p.tag = label(text, 0.32, { color: tagColor(s) })
      p.tag.renderOrder = 19
      scene.add(p.tag)
    }
    // walk cycle + the reported overlay (sitting / knocked over)
    animIn.grounded = s.grounded
    animIn.speed = s.anim === 'sit' ? 0 : p.speed
    animIn.verticalVelocity = 0
    const over = OVERLAYS[s.anim]
    animIn.overlay = over ?? null
    animIn.overlayWeight = over ? 1 : 0
    p.animator?.update(dt, animIn)
    if (s.emote !== p.emoteId) {
      p.emoteId = s.emote
      if (s.emote) p.emote.play(s.emote)
      else p.emote.stop()
    }
    p.emote.apply(p.avatar, p.animator, dt, 0) // their own client stops it on movement
  }

  function hide(p) {
    p.group.visible = false
    p.tag.visible = false
  }

  return {
    update(dt, camera) {
      clock += dt
      sync()
      const mine = me()
      camera.getWorldPosition(camPos)
      order.length = 0
      for (const p of people.values()) {
        interpolate(p)
        const here = sameScene(p.state, mine)
        p.shown = here
        if (!here) {
          hide(p)
          continue
        }
        const d = Math.hypot(p.x - camPos.x, p.z - camPos.z)
        if (d > REMOTE.drawDist) {
          hide(p)
          continue
        }
        order.push([d, p])
      }
      order.sort((a, b) => a[0] - b[0])
      for (let i = 0; i < order.length; i++) {
        const [d, p] = order[i]
        if (i >= REMOTE.maxDrawn) {
          hide(p)
          continue
        }
        draw(p, dt)
        p.tag.visible = d < REMOTE.tagDist && p.state.anim !== 'ko'
        p.tag.position.set(p.x, p.y + PLAYER_DIMS.height * (p.parentKind ? PARENT.scale : 1) + 0.45, p.z)
      }
    },
    count: () => people.size,
    // The kids shown right now (seats taken, beds, parent mode's waiting kids, chat bubbles).
    actors(out) {
      for (const p of people.values()) if (p.shown && p.group.visible) out.push(p)
      return out
    },
    find(userId, username) {
      for (const p of people.values()) if (p.shown && ((userId && p.uid === userId) || (!userId && username && p.name === username))) return p
      return null
    },
    say(p, text) {
      crowd.say(p, text, 4)
    },
  }
}
