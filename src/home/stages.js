// One round of Get Adopted, start to finish (ROUND.steps):
//   wake      -> wake.js plays in your bed
//   breakfast -> breakfast.js (counter -> seat -> eat; golden pancake)
//   playroom  -> go to the playroom; once inside, the server starts your wait (`playroom`), offline a
//                local timer (ROUND.callAfter). Play meanwhile (playroom.js).
//   stage     -> NAME CALLED: PA chime, the ribbon, a spotlight beam on you, the guide arrow to the
//                stage. Step up and the reveal starts (reveal.js).
//   family    -> your family follows you round the Home. NEW DAY starts the next round (they wave
//                goodbye, fade, back to bed); the collection keeps every family you've had.
// A bouncing 3D arrow + a pulsing floor ring always point at what to do next, and the music follows
// the room you're in. Other kids' news comes in as toasts (golden pancakes, name calls, adoptions),
// and their reveal is seen on stage by anyone in the stage hall.
import { AdditiveBlending, ConeGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, RingGeometry, DoubleSide } from 'three'
import { sfx } from '../audio.js'
import { FAMILIES, HOME, MANNERS, RARITY, ROUND } from '../config.js'
import { player, resetPlayer } from '../player.js'
import { syncYawToPlayer } from '../camera.js'
import { rollFamily } from './reveal.js'

export function createStages(ctx, { wake, breakfast, playroom, reveal, ride, worldplay, makeover, manners, clues, parent }) {
  const { scene, hud, fx, home, people, music, net } = ctx

  // --- Guide: arrow + floor ring --------------------------------------------------------------------
  const guide = new Group()
  const arrowMat = new MeshBasicMaterial({ color: '#ffe066' })
  const arrow = new Mesh(new ConeGeometry(0.42, 0.8, 4).rotateX(Math.PI), arrowMat)
  const shaft = new Mesh(new CylinderGeometry(0.15, 0.15, 0.5, 8), arrowMat)
  shaft.position.y = 0.6
  arrow.add(shaft)
  guide.add(arrow)
  const ringMat = new MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0.7, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })
  const ring = new Mesh(new RingGeometry(0.7, 0.95, 40).rotateX(-Math.PI / 2), ringMat)
  guide.add(ring)
  guide.visible = false
  scene.add(guide)
  // a little trail of footprints toward the target (glow dots on the floor)
  let trailIn = 0

  const R = {
    stage: 'wake',
    bed: null,
    called: false,
    waitT: 0,
    callAt: 0,
    playSent: false,
  }

  function setStage(s) {
    R.stage = s
    hud.setStep(s)
  }

  function pickBed() {
    // a bed nobody stands next to (other kids), else any
    const others = ctx.otherPositions()
    const free = home.beds.filter((b) => !others.some((o) => Math.hypot(o.x - b.stand.x, o.z - b.stand.z) < 2.5))
    const list = free.length ? free : home.beds
    return list[Math.floor(Math.random() * list.length)]
  }

  function newDay(first = false) {
    R.called = false
    R.manners = 0
    R.waitT = 0
    R.playSent = false
    R.callAt = ROUND.callAfter[0] + Math.random() * (ROUND.callAfter[1] - ROUND.callAfter[0])
    breakfast.reset()
    makeover.reset()
    manners.reset()
    clues.shuffle()
    net.sendHome('newDay')
    const go = () => {
      parent.leave()
      setStage('wake')
      R.bed = pickBed()
      wake.play(R.bed, () => {
        setStage('makeover')
        hud.toast('Time for your Sunday-best makeover!', '🎀')
      })
    }
    if (first) return go()
    hud.fade(true, 600)
    setTimeout(() => {
      ride.reset()
      people.dismissFamily()
      go()
      setTimeout(() => hud.fade(false, 700), 250)
    }, 650)
  }

  function nameCalled(by = null) {
    if (R.called || R.stage !== 'playroom') return
    R.called = true
    setStage('stage')
    sfx('paChime')
    setTimeout(() => sfx('spotlightOn', { vol: 0.3 }), 900)
    hud.callout(by ? `${by.toUpperCase()} IS WAITING FOR` : 'NOW CALLING TO THE STAGE', `⭐ ${ctx.playerName()} ⭐`, 5)
    ctx.hitStop(0.08)
    music.setMix('stage', 0.8)
    const q = player.renderPosition
    fx.sparkle(q.x, q.y + 2.4, q.z, { count: 40, color: '#ffe066', speed: 4, up: 4 })
    people.say(people.staff.hattie, `${ctx.playerName()}! Your family is here!`, 4)
    hud.toast('Your family is waiting on the stage!', '🎭')
    if (playroom.holding) playroom.prompt()?.onTap?.()
  }

  // --- Server messages ----------------------------------------------------------------------------
  net.onHome((type, m) => {
    const me = m.sid && m.sid === net.mySession()
    if (type === 'adoptOffer' || type === 'adoptResult') return parent.onMessage(type, m)
    if (type === 'pancake') breakfast.onPancake(m)
    else if (type === 'goldenFound' && !me) hud.toast(`${m.name ?? 'Someone'} found the GOLDEN pancake!`, '✨')
    else if (type === 'nameCalled') {
      if (me) nameCalled(m.by ?? null)
      else hud.toast(m.by ? `${m.by} is adopting ${m.name ?? 'someone'}! 💌` : `${m.name ?? 'Someone'} was called to the stage!`, '🎭')
    } else if (type === 'adopted') {
      if (me) reveal.onAdopted(m.family, m.by ?? null)
      else {
        if (m.bySid && m.bySid === net.mySession()) parent.revealed(m.name ?? 'a kid')
        const fam = FAMILIES.find((f) => f.id === m.family)
        if (fam) {
          hud.toast(`${m.name ?? 'Someone'} was adopted by ${fam.secret ? 'a SECRET family' : fam.name}! (${RARITY[fam.rarity].label})`, '🎉')
          // seen on stage by anyone in the hall (and not in their own reveal)
          if (home.roomAt(player.renderPosition.x, player.renderPosition.z) === 'stage' && !reveal.active) setTimeout(() => reveal.showOther(m.family), 4500)
        }
      }
    }
  })

  function prompt() {
    const s = R.stage
    if (wake.active) return { icon: '⏩', text: 'Skip', color: '#8a6ad9', pri: 1, onTap: () => wake.skip() }
    if (parent.active) return parent.prompt(s)
    if (reveal.active || ride.active || worldplay.active || makeover.active || manners.active) return null
    const cands = ctx.world ? [worldplay.prompt(), ride.prompt()] : [makeover.prompt(s), breakfast.prompt(s), manners.prompt(s), playroom.prompt(), ride.prompt(), clues.prompt(s)]
    if (s === 'stage') {
      const q = player.renderPosition
      const ST = HOME.stage
      if (Math.hypot(q.x - ST.mark.x, q.z - (ST.z1 + 2.6)) < 4 || (q.y > ST.h - 0.2 && Math.abs(q.z - ST.mark.z) < 3 && Math.abs(q.x - ST.mark.x) < 6)) {
        cands.push({ icon: '🌟', text: 'Step into the spotlight!', color: '#a646ff', pri: 10, onTap: startReveal })
      }
    }
    cands.push(parent.prompt(s))
    if (s === 'ride' || s === 'world') cands.push({ icon: '🌅', text: 'New Day (get adopted again)', color: '#ff9a3a', pri: 1, onTap: () => newDay() })
    let best = null
    for (const c of cands) if (c && (!best || c.pri > best.pri)) best = c
    return best
  }
  function startReveal() {
    if (reveal.active) return
    hud.action(null)
    reveal.begin((fam) => {
      setStage('ride')
      hud.toast(`${fam.name} will follow you everywhere!`, '👪')
      setTimeout(() => ride.summon(fam.id), 1200)
    })
  }

  function target() {
    const s = R.stage
    if (parent.active) return parent.target()
    if (s === 'makeover') return makeover.target(s)
    if (s === 'manners') return manners.target(s)
    if (s === 'breakfast') return breakfast.target(s)
    if (s === 'playroom' && !inPlayroom()) return { x: HOME.rooms.playroom.door.x, y: 0, z: HOME.rooms.playroom.door.z - 2 }
    if (s === 'stage') return { x: HOME.stage.mark.x, y: HOME.stage.h, z: HOME.stage.mark.z }
    if (s === 'ride') return ride.target()
    if (s === 'world') return ctx.world ? worldplay.target() : null
    return null
  }
  const inPlayroom = () => home.roomAt(player.renderPosition.x, player.renderPosition.z) === 'playroom'

  function hint() {
    const s = R.stage
    if (parent.active) return parent.hint()
    if (s === 'makeover') return 'Get your Sunday-best makeover at the mirrors! 🎀'
    if (s === 'manners') return 'Ms. Hattie is waiting in the hallway! 📝'
    if (s === 'breakfast') return breakfast.hint(s)
    if (s === 'playroom') return inPlayroom() ? 'Play until your name is called! 🧸' : 'Head to the Playroom! 🧸'
    if (s === 'stage') return 'Run to the stage! 🎭'
    if (s === 'ride') return 'Your ride is waiting on the front lawn! 🚀'
    if (s === 'world') return ctx.world ? worldplay.hint() : 'Ride home again, or start a New Day 🌅'
    return null
  }

  let lastRoom = ''
  return {
    get stage() {
      return R.stage
    },
    newDay,
    start() {
      setStage('wake')
      newDay(true)
    },
    // dev / tests
    dev: {
      call: () => {
        if (R.stage !== 'playroom') setStage('playroom')
        nameCalled()
      },
      toPlayroom: () => {
        setStage('playroom')
      },
      toBreakfast: () => setStage('breakfast'),
      adopt: (id) => reveal.onAdopted(id),
      toRide: () => setStage('ride'),
    },
    // parent mode (parent.js): leave the round's ride / world behind
    toParent() {
      ride.reset()
      people.dismissFamily()
      setStage('parent')
      music.setMix('corridor', 1)
    },
    onArrived() {
      setStage('world')
    },
    onBreakfastDone() {
      setStage('manners')
      hud.toast("Time for Ms. Hattie's Manners Test!", '📝')
    },
    onMakeoverDone() {
      if (R.stage !== 'makeover') return
      setStage('breakfast')
      hud.toast("Big Bertha's breakfast is ready!", '🥞')
    },
    onMannersDone(score) {
      R.manners = score
      if (R.stage !== 'manners') return
      setStage('playroom')
      hud.toast('Off to the Playroom!', '🧸')
    },
    update(dt) {
      const q = player.renderPosition
      // music + ambience follow the room
      const room = home.roomAt(q.x, q.z)
      if (room !== lastRoom) {
        lastRoom = room
        music.setRoom(room)
        if (!wake.active && !reveal.active && R.stage !== 'stage') music.setMix(ctx.world ? 'family' : room === 'outside' ? 'corridor' : room, 1.5)
      }
      // the playroom wait
      if (R.stage === 'playroom' && inPlayroom()) {
        if (!R.playSent) {
          R.playSent = true
          if (net.sendHome('playroom')) R.online = true
          else R.online = false
          hud.big('PLAYTIME! 🧸', 'green', 1.4)
          sfx('jingle')
        }
        R.waitT += dt
        if (!R.online && R.waitT > R.callAt) nameCalled()
      }
      // the spotlight dance on you while called
      if (R.stage === 'stage' && Math.random() < dt * 10) fx.trail(q.x + (Math.random() - 0.5) * 0.8, q.y + 2.4, q.z + (Math.random() - 0.5) * 0.8, { glow: true, color: '#ffe066', size: 0.12, size1: 0.02, life: 1, vy: -0.6, alpha: 1, grav: 0 })
      // walking up the steps starts the reveal on its own
      if (R.stage === 'stage' && !reveal.active && q.y > HOME.stage.h - 0.15 && Math.abs(q.z - HOME.stage.mark.z) < 2.6 && Math.abs(q.x - HOME.stage.mark.x) < 3.2) startReveal()

      // contextual button + hint
      hud.action(prompt())
      people.hattieDesk(R.stage === 'manners' || manners.active)
      const busy = wake.active || reveal.active || ride.active || worldplay.active || makeover.active || manners.active
      hud.hint(busy ? null : hint())

      // guide arrow
      const tg = busy ? null : target()
      guide.visible = !!tg
      // right next to the camera the arrow would fill the screen
      if (tg && ctx.camera.position.distanceToSquared(arrow.position) < 9) guide.visible = false
      if (tg) {
        const bob = Math.abs(Math.sin(performance.now() / 260)) * 0.5
        arrow.position.set(tg.x, (tg.y ?? 0) + 2.6 + bob, tg.z)
        arrow.rotation.y += dt * 2.5
        ring.position.set(tg.x, (tg.y ?? 0) + 0.04, tg.z)
        const pk = (performance.now() / 900) % 1
        ring.scale.setScalar(0.8 + pk * 0.6)
        ringMat.opacity = 0.8 * (1 - pk)
        // glowing breadcrumbs from you toward it
        trailIn -= dt
        const d = Math.hypot(tg.x - q.x, tg.z - q.z)
        if (trailIn <= 0 && d > 3) {
          trailIn = 0.18
          const k = Math.min(1, (performance.now() / 1000) % 1.5 / 1.5)
          const step = Math.min(d - 1, 1.2 + k * Math.min(10, d - 2))
          fx.trail(q.x + ((tg.x - q.x) / d) * step, q.y + 0.15, q.z + ((tg.z - q.z) / d) * step, { glow: true, color: '#ffe066', size: 0.22, size1: 0.05, life: 0.9, vx: 0, vy: 0.2, vz: 0, alpha: 0.9, grav: 0, drag: 0 })
        }
      }
    },
    fallbackFamily: () => rollFamily(breakfast.golden, R.manners >= MANNERS.questions, clues.clueFamilies()),
    perfectManners: () => (R.manners ?? 0) >= MANNERS.questions,
    bedRespawn() {
      if (ctx.world) {
        resetPlayer(ctx.world.spawn, 0)
        syncYawToPlayer()
      } else if (R.bed) {
        resetPlayer(R.bed.stand, R.bed.yaw)
        syncYawToPlayer()
      }
    },
  }
}
