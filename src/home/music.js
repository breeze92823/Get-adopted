// Adaptive music: one cheerful song in F major (I-V-vi-IV, MUSIC.bpm) played as six stems that are
// always running and only change volume: pad, music box, bass, drums, bells (the tune) and shaker.
// setMix(name) glides every stem to the MUSIC.mixes level for the room you are in, so walking from
// the quiet dorm into the playroom brings the band in, and the reveal can drop everything to a pad.
// Notes are scheduled ~0.25 s ahead on the AudioContext clock (no timers drift). Plus a quiet room
// ambience bed (clock tick in the dorm, griddle sizzle in the dining hall, giggles in the playroom).
import { audioKit, onAudioUnlocked, sfx } from '../audio.js'
import { MUSIC } from '../config.js'

const STEMS = ['pad', 'box', 'bass', 'drums', 'bells', 'shaker']
// Chords (MIDI roots + triad) per bar: F, C, Dm, Bb.
const BARS = [
  { root: 53, notes: [65, 69, 72] },
  { root: 48, notes: [64, 67, 72] },
  { root: 50, notes: [62, 65, 69] },
  { root: 46, notes: [62, 65, 70] },
]
// The tune (bells), 16th-note grid per bar: [step, midi, len in steps]. Two phrases alternate.
const TUNE = [
  [[0, 77, 2], [2, 76, 2], [4, 77, 2], [6, 81, 4], [12, 79, 2], [14, 77, 2]],
  [[0, 76, 4], [4, 72, 2], [6, 74, 2], [8, 76, 6]],
  [[0, 74, 2], [2, 76, 2], [4, 77, 2], [6, 81, 3], [10, 79, 2], [12, 77, 4]],
  [[0, 77, 2], [2, 74, 2], [4, 72, 4], [8, 70, 2], [10, 72, 6]],
]
const TUNE_B = [
  [[0, 81, 2], [2, 84, 2], [4, 81, 2], [6, 77, 2], [8, 81, 4], [12, 79, 4]],
  [[0, 79, 2], [2, 76, 2], [4, 72, 2], [6, 76, 2], [8, 79, 8]],
  [[0, 77, 2], [2, 81, 2], [4, 86, 4], [8, 84, 2], [10, 81, 2], [12, 77, 4]],
  [[0, 79, 4], [4, 77, 2], [6, 76, 2], [8, 77, 8]],
]
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12)
// Themes (a family world's flavour of the same song): transpose, the relative-minor chord order,
// the music box's voice (bell / pluck = banjo-ish / sine = spacey) and tribal toms under the kick.
const THEMES = {
  home: { tr: 0 },
  space: { tr: -3, box: 'sine', pad: 'sine' },
  sea: { tr: 2, box: 'pluck' },
  sky: { tr: 5, box: 'bell' },
  farm: { tr: 0, box: 'pluck' },
  castle: { tr: -2, minor: true },
  spooky: { tr: -4, minor: true, pad: 'sawtooth' },
  volcano: { tr: -5, tom: true, minor: true },
  town: { tr: 3 },
  snow: { tr: 7, box: 'bell' },
  time: { tr: -1, box: 'sine', pad: 'sine', minor: true },
}

export function createMusic() {
  let kit = null
  let gains = null
  let mix = 'wake'
  let step = 0 // 16th notes since start
  let nextAt = 0
  let running = false
  let room = ''
  let theme = THEMES.home
  // The beat clock: every pair of swung 16ths sums to exactly two 16ths, so quarter notes sit on a
  // straight grid from the last (re)sync: beat n at anchorAt + (n - anchorStep) * sixteenth.
  let anchorAt = 0
  let anchorStep = 0
  // Energy 0..1 (an eating combo): drums / shaker / bells / bass come up and the music box doubles up.
  let energy = 0
  const BOOST = { drums: 0.4, shaker: 0.35, bells: 0.3, bass: 0.25, box: 0.2 }
  const t0 = performance.now()

  function start() {
    kit = audioKit()
    if (!kit || running) return
    const { ctx } = kit
    gains = {}
    for (const s of STEMS) {
      const g = ctx.createGain()
      g.gain.value = 0
      g.connect(kit.music)
      gains[s] = g
    }
    running = true
    nextAt = ctx.currentTime + 0.1
    anchorAt = nextAt
    anchorStep = step
    setMix(mix, 0.5)
  }
  onAudioUnlocked(start)

  function setMix(name, glide = 1.2) {
    mix = name
    if (!gains) return
    const m = MUSIC.mixes[name] ?? MUSIC.mixes.dorm
    const t = kit.ctx.currentTime
    for (const s of STEMS) gains[s].gain.setTargetAtTime(Math.min(1, (m[s] ?? 0) + (BOOST[s] ?? 0) * energy), t, glide / 3)
  }

  // --- One 16th note --------------------------------------------------------------------------------
  function play(at, n) {
    const { tone, noise, bell } = kit
    const stepInBar = n % 16
    const bar = Math.floor(n / 16)
    const tr = theme.tr
    const chord0 = BARS[(bar + (theme.minor ? 2 : 0)) % 4]
    const chord = { root: chord0.root + tr, notes: chord0.notes.map((n) => n + tr) }
    const phrase = Math.floor(bar / 4) % 2 ? TUNE_B : TUNE
    const sixteenth = 60 / MUSIC.bpm / 4
    // Pad: a soft held chord each bar (two detuned triangles per note).
    if (stepInBar === 0) {
      for (const m of chord.notes) {
        tone(gains.pad, at, sixteenth * 16, { type: theme.pad ?? 'triangle', f: hz(m), peak: theme.pad === 'sawtooth' ? 0.018 : 0.05, a: 0.4, curve: 'hold' })
        tone(gains.pad, at, sixteenth * 16, { type: 'sine', f: hz(m + 12) * 1.003, peak: 0.02, a: 0.6, curve: 'hold' })
      }
    }
    // Music box: arpeggio up the chord on 8ths, a sparkle an octave up.
    if (stepInBar % 2 === 0) {
      const i = (stepInBar / 2) % 4
      const m = (chord.notes[i % 3] ?? chord.notes[0]) + 12 + (i === 3 ? 12 : 0)
      if (theme.box === 'pluck') tone(gains.box, at, 0.22, { type: 'sawtooth', f: hz(m), peak: 0.035, a: 0.002 })
      else if (theme.box === 'sine') tone(gains.box, at, 0.7, { type: 'sine', f: hz(m), peak: 0.06, a: 0.02, vib: 6, vibRate: 5 })
      else bell(gains.box, at, hz(m), 0.6, 0.05)
    } else if (energy > 0.45) {
      // on a hot streak the music box sparkles on the in-between 16ths too
      bell(gains.box, at, hz(chord.notes[(stepInBar >> 1) % 3] + 24), 0.35, 0.03 * energy)
    }
    // ...and a clap on every beat
    if (energy > 0.7 && stepInBar % 4 === 0 && stepInBar % 8) noise('white', gains.drums, at, 0.1, { f: 1500, q: 0.8, peak: 0.18, a: 0.002 })
    // Bass: root on 1 and the "and" of 2, fifth on 3, bouncy.
    if (stepInBar === 0 || stepInBar === 6 || stepInBar === 8 || stepInBar === 14) {
      const m = stepInBar === 8 ? chord.root + 7 : chord.root
      tone(gains.bass, at, sixteenth * 1.8, { type: 'triangle', f: hz(m), peak: 0.22, a: 0.005 })
      tone(gains.bass, at, sixteenth * 1.2, { type: 'sine', f: hz(m - 12), peak: 0.18, a: 0.005 })
    }
    // Drums: kick on 1 / 3, snare (soft clap) on 2 / 4, hats on 8ths.
    if (stepInBar === 0 || stepInBar === 8 || stepInBar === 10) tone(gains.drums, at, 0.18, { type: 'sine', f: 120, f2: 45, peak: 0.5, a: 0.002 })
    if (theme.tom && (stepInBar === 3 || stepInBar === 6 || stepInBar === 14)) tone(gains.drums, at, 0.22, { type: 'sine', f: 180 - stepInBar * 4, f2: 90, peak: 0.35, a: 0.002 })
    if (stepInBar === 4 || stepInBar === 12) noise('white', gains.drums, at, 0.12, { f: 1800, q: 0.7, peak: 0.25, a: 0.002 })
    if (stepInBar % 2 === 0) noise('white', gains.drums, at, 0.035, { type: 'highpass', f: 7000, peak: stepInBar % 4 ? 0.08 : 0.12, a: 0.001 })
    // Shaker: every 16th, accent on the off-beats.
    noise('white', gains.shaker, at, 0.05, { f: 6000, q: 1.2, peak: stepInBar % 4 === 2 ? 0.12 : 0.05, a: 0.004 })
    // Bells: the tune.
    for (const [s, m0, len] of phrase[bar % 4]) {
      if (s !== stepInBar) continue
      const m = m0 + tr
      tone(gains.bells, at, sixteenth * len * 1.1, { type: 'triangle', f: hz(m), peak: 0.09, a: 0.005 })
      bell(gains.bells, at, hz(m + 12), sixteenth * len * 1.6, 0.025)
    }
  }

  // --- Ambience per room --------------------------------------------------------------------------
  let ambIn = 1
  function ambienceTick(dt) {
    ambIn -= dt
    if (ambIn > 0) return
    if (room === 'dorm') {
      ambIn = 1
      sfx('uiClick', { vol: 0.025 }) // the dorm clock
    } else if (room === 'dining') {
      ambIn = 1.1 + Math.random() * 0.6
      sfx('sizzle', { vol: 0.05, dur: 1.4 })
    } else if (room === 'playroom') {
      ambIn = 2.5 + Math.random() * 4
      sfx('giggle', { vol: 0.05, pitch: 0.9 + Math.random() * 0.4, pan: Math.random() * 1.4 - 0.7 })
    } else ambIn = 1.5
  }

  return {
    setMix,
    get mix() {
      return mix
    },
    setTheme(name) {
      theme = THEMES[name] ?? THEMES.home
    },
    setRoom(r) {
      room = r
    },
    // Where we are in the current beat, 0 (on it) .. 1 (the next one), as heard (output latency taken
    // off), plus the beat length in seconds. Without running audio (muted / not unlocked yet) a plain
    // clock at the same tempo keeps the eating rhythm going.
    beat() {
      const len = 60 / MUSIC.bpm
      if (running && kit.live()) {
        const c = kit.ctx
        const heard = c.currentTime - (c.outputLatency || c.baseLatency || 0)
        const b = ((heard - anchorAt) / (len / 4) + anchorStep) / 4
        return { phase: b - Math.floor(b), len }
      }
      const b = (performance.now() - t0) / 1000 / len
      return { phase: b - Math.floor(b), len }
    },
    setEnergy(k) {
      const e = Math.max(0, Math.min(1, k))
      if (Math.abs(e - energy) < 0.01) return
      energy = e
      setMix(mix, 0.6)
    },
    update(dt) {
      if (!running || !kit.live()) return
      const sixteenth = 60 / MUSIC.bpm / 4
      const now = kit.ctx.currentTime
      if (nextAt < now - 0.5) {
        // the tab slept: don't burst-play the backlog (and re-anchor the beat clock on a beat)
        while (step % 4) step++
        nextAt = now + 0.05
        anchorAt = nextAt
        anchorStep = step
      }
      while (nextAt < now + 0.25) {
        try {
          play(nextAt, step)
        } catch {
          // audio must never break the game
        }
        // A little swing on the off 16ths.
        nextAt += sixteenth * (step % 2 ? 0.88 : 1.12)
        step++
      }
      ambienceTick(dt)
    },
  }
}
