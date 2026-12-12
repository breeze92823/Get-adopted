// Get Adopted sound effects: every one synthesised (audio.js helpers), registered once and played with
// sfx(name, { vol, pan, pitch }). `pitch` multiplies the frequencies so repeated sounds (bites, coin
// chains, bounce combos) climb instead of repeating. Small random detune on most of them keeps them
// from ever sounding identical.
import { registerSfx } from '../audio.js'

const jit = (k = 0.08) => 1 + (Math.random() - 0.5) * 2 * k

let done = false
export function registerHomeSounds() {
  if (done) return
  done = true
  const R = registerSfx

  // --- Waking up ------------------------------------------------------------------------------
  R('snore', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.25, o.pan)
    noise('brown', d, t, 1.1, { type: 'lowpass', f: 300, f2: 700, peak: 0.9, a: 0.5 })
    tone(d, t, 1.1, { type: 'sawtooth', f: 70, f2: 95, peak: 0.08, a: 0.5 })
    noise('pink', d, t + 1.25, 0.7, { f: 1800, q: 0.7, peak: 0.12, a: 0.15 }) // the breath out
  })
  R('yawn', ({ now, out, tone }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.35, o.pan)
    const p = (o.pitch ?? 1) * jit(0.05)
    tone(d, t, 1.4, { type: 'triangle', f: 520 * p, f2: 300 * p, peak: 0.3, a: 0.25, vib: 8, vibRate: 5 })
    tone(d, t, 1.4, { type: 'sine', f: 1040 * p, f2: 600 * p, peak: 0.08, a: 0.3 })
  })
  R('morningBell', ({ now, out, bell }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.35, o.pan)
    const notes = [1047, 1319, 1568, 2093]
    notes.forEach((f, i) => bell(d, t + i * 0.16, f, 1.4, 0.22))
    notes.reverse().forEach((f, i) => bell(d, t + 0.75 + i * 0.12, f, 1.2, 0.14))
  })
  R('stretch', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.3, o.pan)
    noise('pink', d, t, 0.5, { f: 900, f2: 2400, q: 1.2, peak: 0.25, a: 0.2 })
    tone(d, t + 0.1, 0.5, { type: 'sine', f: 400, f2: 800, peak: 0.15, a: 0.1 })
  })
  R('blanket', ({ now, out, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.35, o.pan)
    noise('pink', d, t, 0.45, { f: 700, f2: 2600, q: 0.7, peak: 0.7, a: 0.05 })
    noise('white', d, t + 0.05, 0.3, { f: 4200, q: 0.8, peak: 0.2, a: 0.02 })
  })
  R('bedBoing', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.35, o.pan)
    const p = (o.pitch ?? 1) * jit(0.06)
    tone(d, t, 0.35, { type: 'sine', f: 180 * p, f2: 420 * p, peak: 0.45, a: 0.004, vib: 30, vibRate: 22 })
    noise('white', d, t, 0.06, { f: 900, q: 2, peak: 0.25 }) // spring creak
  })

  // --- UI ---------------------------------------------------------------------------------------
  R('uiClick', ({ now, out, tone }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.25, o.pan)
    tone(d, t, 0.06, { type: 'triangle', f: 1400 * jit(0.04), f2: 900, peak: 0.4, a: 0.002 })
  })
  R('uiPop', ({ now, out, tone }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.3, o.pan)
    const p = (o.pitch ?? 1) * jit(0.05)
    tone(d, t, 0.12, { type: 'sine', f: 380 * p, f2: 1200 * p, peak: 0.5, a: 0.003 })
  })
  R('whoosh', ({ now, out, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.3, o.pan)
    noise('pink', d, t, o.dur ?? 0.5, { f: 400, f2: 3200, q: 1.5, peak: 0.8, a: 0.12 })
  })
  R('stamp', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.5, o.pan)
    tone(d, t, 0.25, { type: 'sine', f: 120, f2: 45, peak: 0.9, a: 0.002 })
    noise('white', d, t, 0.12, { type: 'lowpass', f: 2000, peak: 0.6, a: 0.001 })
  })
  R('sparkleUp', ({ now, out, tone }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.25, o.pan)
    const p = o.pitch ?? 1
    for (let i = 0; i < 6; i++) tone(d, t + i * 0.045, 0.25, { f: (1568 + i * 260) * p, peak: 0.2 - i * 0.02, a: 0.002 })
  })
  R('coinChain', ({ now, out, tone }, o) => {
    // One coin of a chain: o.pitch climbs per coin so a payout rings upward.
    const t = now()
    const d = out(o.vol ?? 0.22, o.pan)
    const p = o.pitch ?? 1
    tone(d, t, 0.09, { type: 'square', f: 988 * p, peak: 0.12, a: 0.002 })
    tone(d, t + 0.06, 0.28, { type: 'square', f: 1319 * p, peak: 0.12, a: 0.002 })
  })
  R('jingle', ({ now, out, bell }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.3, o.pan)
    ;[784, 988, 1175, 1568].forEach((f, i) => bell(d, t + i * 0.09, f, 0.8, 0.18))
  })
  R('ding', ({ now, out, bell }, o) => {
    const t = now()
    bell(out(o.vol ?? 0.35, o.pan), t, (o.pitch ?? 1) * 1568, 1.1, 0.3)
  })
  R('deny', ({ now, out, tone }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.25, o.pan)
    tone(d, t, 0.12, { type: 'square', f: 330, peak: 0.12 })
    tone(d, t + 0.13, 0.2, { type: 'square', f: 247, peak: 0.12 })
  })

  // --- Breakfast --------------------------------------------------------------------------------
  R('sizzle', ({ now, out, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.15, o.pan)
    noise('white', d, t, o.dur ?? 1.2, { type: 'highpass', f: 3500, q: 0.5, peak: 0.5, a: 0.1 })
    for (let i = 0; i < 8; i++) noise('white', d, t + Math.random() * (o.dur ?? 1.2), 0.02, { f: 5000 + Math.random() * 3000, q: 3, peak: 0.6, a: 0.001 })
  })
  R('flip', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.3, o.pan)
    noise('pink', d, t, 0.18, { f: 800, f2: 2200, q: 1, peak: 0.5, a: 0.02 })
    tone(d, t + 0.22, 0.12, { type: 'sine', f: 160, f2: 90, peak: 0.5, a: 0.002 }) // splat
    noise('white', d, t + 0.22, 0.4, { type: 'highpass', f: 4000, peak: 0.3, a: 0.01 })
  })
  R('trayClank', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.35, o.pan)
    noise('white', d, t, 0.08, { f: 2600, q: 4, peak: 0.6, a: 0.001 })
    tone(d, t, 0.35, { f: 1820 * jit(0.04), peak: 0.12, a: 0.001 })
    tone(d, t, 0.25, { f: 2730 * jit(0.04), peak: 0.06, a: 0.001 })
  })
  R('plateDown', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.3, o.pan)
    tone(d, t, 0.3, { f: 2100 * jit(0.05), peak: 0.1, a: 0.001 })
    noise('white', d, t, 0.05, { f: 3000, q: 2, peak: 0.4, a: 0.001 })
  })
  R('pour', ({ now, out, tone }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.25, o.pan)
    for (let i = 0; i < 7; i++) tone(d, t + i * 0.08, 0.08, { f: 280 + i * 60, f2: 460 + i * 60, peak: 0.22, a: 0.01 })
  })
  R('bite', ({ now, out, tone, noise }, o) => {
    // A soft pancake squish; pitch climbs with each bite of the stack.
    const t = now()
    const d = out(o.vol ?? 0.4, o.pan)
    const p = (o.pitch ?? 1) * jit(0.08)
    noise('pink', d, t, 0.16, { f: 900 * p, f2: 380 * p, q: 2.5, peak: 0.9, a: 0.004 })
    tone(d, t, 0.14, { type: 'sine', f: 240 * p, f2: 120 * p, peak: 0.4, a: 0.004 })
    noise('pink', d, t + 0.2, 0.1, { f: 700 * p, q: 3, peak: 0.4, a: 0.004 }) // chew
    noise('pink', d, t + 0.36, 0.1, { f: 760 * p, q: 3, peak: 0.3, a: 0.004 })
  })
  R('gulp', ({ now, out, tone }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.4, o.pan)
    tone(d, t, 0.18, { type: 'sine', f: 300, f2: 120, peak: 0.6, a: 0.004 })
    tone(d, t + 0.12, 0.12, { type: 'sine', f: 520, f2: 260, peak: 0.3, a: 0.004 })
  })
  R('burp', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.35, o.pan)
    tone(d, t, 0.45, { type: 'sawtooth', f: 110 * jit(0.1), f2: 80, peak: 0.25, a: 0.02, vib: 12, vibRate: 30 })
    noise('brown', d, t, 0.4, { type: 'lowpass', f: 600, peak: 0.5, a: 0.02 })
  })
  R('choir', ({ now, out, tone }, o) => {
    // "Aaaah": a held major chord with vibrato and a slow swell (the golden pancake).
    const t = now()
    const d = out(o.vol ?? 0.35, o.pan)
    const chord = [523, 659, 784, 1047, 1319]
    for (const f of chord) {
      tone(d, t, 2.6, { type: 'sawtooth', f, peak: 0.035, a: 0.5, curve: 'hold', vib: 5, vibRate: 5.5 })
      tone(d, t, 2.6, { type: 'sine', f: f * 2, peak: 0.03, a: 0.6, curve: 'hold', vib: 6, vibRate: 5 })
    }
  })
  R('goldenHit', ({ now, out, tone, noise, bell }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.55, o.pan)
    tone(d, t, 0.6, { type: 'sine', f: 90, f2: 40, peak: 0.9, a: 0.003 })
    noise('white', d, t, 0.5, { type: 'highpass', f: 5000, peak: 0.4, a: 0.002 })
    ;[1047, 1319, 1568, 2093, 2637].forEach((f, i) => bell(d, t + 0.04 * i, f, 2, 0.16))
  })
  R('cashDing', ({ now, out, tone, bell }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.4, o.pan)
    noise0(tone, d, t)
    bell(d, t + 0.08, 2637, 1.2, 0.25)
    bell(d, t + 0.16, 3520, 1, 0.18)
  })
  R('plateDone', ({ now, out, bell }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.35, o.pan)
    ;[523, 659, 784, 1047].forEach((f, i) => bell(d, t + i * 0.1, f, 1, 0.2))
    bell(d, t + 0.45, 1568, 1.6, 0.25)
  })

  // --- Eating: a bite is a little sequence (breakfast.js picks a fresh variant every time) ------------
  R('forkTink', ({ now, out, tone, noise }, o) => {
    // the fork touching the plate as it scoops
    const t = now()
    const d = out(o.vol ?? 0.18, o.pan)
    const p = jit(0.06)
    tone(d, t, 0.22, { f: 3150 * p, peak: 0.12, a: 0.001 })
    tone(d, t, 0.16, { f: 4720 * p, peak: 0.05, a: 0.001 })
    noise('white', d, t, 0.05, { type: 'highpass', f: 5000, peak: 0.2, a: 0.001 })
  })
  R('biteCrisp', ({ now, out, tone, noise }, o) => {
    // the toasty edge: a cluster of tiny crunches + a soft thud of the jaw
    const t = now()
    const d = out(o.vol ?? 0.45, o.pan)
    const p = (o.pitch ?? 1) * jit(0.07)
    for (let i = 0; i < 6; i++) noise('white', d, t + i * 0.014 + Math.random() * 0.01, 0.025, { f: (2600 + Math.random() * 2600) * p, q: 2.5, peak: 0.55 - i * 0.05, a: 0.001 })
    tone(d, t, 0.1, { f: 170 * p, f2: 80 * p, peak: 0.45, a: 0.002 })
  })
  R('biteSquish', ({ now, out, tone, noise }, o) => {
    // a fluffy, syrupy middle: a wet squelch with a little wobble
    const t = now()
    const d = out(o.vol ?? 0.45, o.pan)
    const p = (o.pitch ?? 1) * jit(0.08)
    noise('pink', d, t, 0.2, { f: 1300 * p, f2: 320 * p, q: 3.5, peak: 0.9, a: 0.004 })
    tone(d, t, 0.16, { type: 'sine', f: 300 * p, f2: 110 * p, peak: 0.35, a: 0.004, vib: 25, vibRate: 30 })
  })
  R('slurp', ({ now, out, tone, noise }, o) => {
    // syrup sucked off the fork
    const t = now()
    const d = out(o.vol ?? 0.3, o.pan)
    const p = (o.pitch ?? 1) * jit(0.08)
    noise('pink', d, t, 0.28, { f: 500 * p, f2: 2600 * p, q: 7, peak: 0.9, a: 0.03 })
    tone(d, t + 0.04, 0.22, { type: 'sine', f: 380 * p, f2: 900 * p, peak: 0.18, a: 0.02, vib: 30, vibRate: 26 })
  })
  R('chew', ({ now, out, tone, noise }, o) => {
    // one muffled chomp (synced to the head nod)
    const t = now()
    const d = out(o.vol ?? 0.2, o.pan)
    const p = (o.pitch ?? 1) * jit(0.12)
    noise('brown', d, t, 0.08, { type: 'lowpass', f: 700 * p, peak: 0.9, a: 0.004 })
    noise('pink', d, t + 0.01, 0.06, { f: 1100 * p, q: 4, peak: 0.25, a: 0.004 })
    tone(d, t, 0.06, { f: 140 * p, f2: 90 * p, peak: 0.25, a: 0.003 })
  })
  R('mmm', ({ now, out, tone }, o) => {
    // a happy hummed "mm-MMM!" in a kid's voice
    const t = now()
    const d = out(o.vol ?? 0.3, o.pan)
    const p = (o.pitch ?? 1) * jit(0.05)
    tone(d, t, 0.2, { type: 'triangle', f: 250 * p, f2: 280 * p, peak: 0.28, a: 0.03, curve: 'hold' })
    tone(d, t + 0.2, 0.42, { type: 'triangle', f: 330 * p, f2: 245 * p, peak: 0.32, a: 0.03, vib: 7, vibRate: 6 })
    tone(d, t + 0.2, 0.42, { type: 'sine', f: 660 * p, f2: 490 * p, peak: 0.08, a: 0.03, vib: 14, vibRate: 6 })
  })
  R('swallow', ({ now, out, tone }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.3, o.pan)
    const p = jit(0.06)
    tone(d, t, 0.14, { type: 'sine', f: 420 * p, f2: 160 * p, peak: 0.5, a: 0.004 })
    tone(d, t + 0.1, 0.1, { type: 'sine', f: 700 * p, f2: 380 * p, peak: 0.18, a: 0.004 })
  })
  R('crumbs', ({ now, out, noise }, o) => {
    // crumbs pattering onto the tray
    const t = now()
    const d = out(o.vol ?? 0.16, o.pan)
    const n = o.count ?? 5
    for (let i = 0; i < n; i++) noise('white', d, t + Math.random() * 0.3, 0.018, { f: 3500 + Math.random() * 4000, q: 5, peak: 0.6 * Math.random() + 0.3, a: 0.001 })
  })
  R('cakeGone', ({ now, out, tone, bell }, o) => {
    // a pancake finished: pop + a two-note sparkle that climbs per pancake
    const t = now()
    const d = out(o.vol ?? 0.35, o.pan)
    const p = o.pitch ?? 1
    tone(d, t, 0.12, { type: 'sine', f: 360 * p, f2: 1300 * p, peak: 0.45, a: 0.003 })
    bell(d, t + 0.08, 1047 * p, 0.9, 0.18)
    bell(d, t + 0.17, 1568 * p, 1.2, 0.2)
    for (let i = 0; i < 4; i++) tone(d, t + 0.22 + i * 0.035, 0.18, { f: (2637 + i * 400) * p, peak: 0.06, a: 0.002 })
  })
  R('tummyPat', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.35, o.pan)
    for (let i = 0; i < 2; i++) {
      tone(d, t + i * 0.17, 0.14, { f: 105 * jit(0.05), f2: 60, peak: 0.6, a: 0.002 })
      noise('pink', d, t + i * 0.17, 0.05, { type: 'lowpass', f: 900, peak: 0.3, a: 0.001 })
    }
  })
  R('butterPlop', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.3, o.pan)
    tone(d, t, 0.12, { f: 520 * jit(0.08), f2: 150, peak: 0.5, a: 0.002 })
    noise('pink', d, t + 0.02, 0.08, { f: 900, q: 3, peak: 0.3, a: 0.002 })
  })
  R('syrupSnap', ({ now, out, tone }, o) => {
    // the syrup string stretching then snapping, then a drip lands
    const t = now()
    const d = out(o.vol ?? 0.22, o.pan)
    const p = jit(0.08)
    tone(d, t, 0.08, { f: 900 * p, f2: 2000 * p, peak: 0.25, a: 0.002 })
    tone(d, t + 0.26, 0.1, { f: 1500 * p, f2: 600 * p, peak: 0.2, a: 0.002 })
  })

  // --- Eating rhythm: perfect bites, combos, the plate bonus, a new best time -----------------------
  R('perfect', ({ now, out, tone, bell }, o) => {
    // a bright two-note chime + shimmer; o.pitch climbs with the combo (a scale, not a slide)
    const t = now()
    const d = out(o.vol ?? 0.3, o.pan)
    const p = o.pitch ?? 1
    bell(d, t, 1568 * p, 0.7, 0.2)
    bell(d, t + 0.05, 2349 * p, 0.9, 0.16)
    tone(d, t, 0.18, { type: 'triangle', f: 784 * p, f2: 1568 * p, peak: 0.12, a: 0.002 })
    for (let i = 0; i < 3; i++) tone(d, t + 0.08 + i * 0.03, 0.15, { f: (3136 + i * 520) * p, peak: 0.04, a: 0.002 })
  })
  R('good', ({ now, out, bell }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.22, o.pan)
    bell(d, t, 1175 * (o.pitch ?? 1), 0.5, 0.15)
  })
  R('comboUp', ({ now, out, tone, bell }, o) => {
    // a combo milestone: a quick rising major arpeggio with a whoosh-y swell
    const t = now()
    const d = out(o.vol ?? 0.32, o.pan)
    const p = o.pitch ?? 1
    ;[523, 659, 784, 1047, 1319].forEach((f, i) => bell(d, t + i * 0.05, f * p, 0.8, 0.16))
    tone(d, t, 0.35, { type: 'sawtooth', f: 260 * p, f2: 1040 * p, peak: 0.04, a: 0.05 })
  })
  R('comboBreak', ({ now, out, tone }, o) => {
    // a soft, friendly "aww" (never harsh: it's breakfast)
    const t = now()
    const d = out(o.vol ?? 0.2, o.pan)
    tone(d, t, 0.18, { type: 'triangle', f: 660, f2: 520, peak: 0.25, a: 0.005 })
    tone(d, t + 0.16, 0.3, { type: 'triangle', f: 520, f2: 392, peak: 0.22, a: 0.005, vib: 6, vibRate: 7 })
  })
  R('plateBonus', ({ now, out, tone, bell }, o) => {
    // PERFECT PLATE: a fanfare
    const t = now()
    const d = out(o.vol ?? 0.4, o.pan)
    const notes = [784, 988, 1175, 1568]
    notes.forEach((f, i) => {
      tone(d, t + i * 0.09, 0.3, { type: 'square', f, peak: 0.05, a: 0.004 })
      bell(d, t + i * 0.09, f * 2, 0.9, 0.12)
    })
    tone(d, t + 0.4, 0.9, { type: 'square', f: 1568, peak: 0.05, a: 0.01, vib: 8, vibRate: 7 })
    bell(d, t + 0.4, 3136, 1.6, 0.2)
  })
  R('newBest', ({ now, out, tone, bell }, o) => {
    // a ticking stopwatch click + "ta-da"
    const t = now()
    const d = out(o.vol ?? 0.35, o.pan)
    for (let i = 0; i < 3; i++) tone(d, t + i * 0.07, 0.03, { type: 'square', f: 2400, peak: 0.08, a: 0.001 })
    bell(d, t + 0.25, 1319, 0.8, 0.2)
    bell(d, t + 0.37, 1976, 1.3, 0.22)
  })

  // --- Playroom ---------------------------------------------------------------------------------
  R('boing', ({ now, out, tone }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.45, o.pan)
    const p = (o.pitch ?? 1) * jit(0.03)
    tone(d, t, 0.5, { type: 'sine', f: 140 * p, f2: 620 * p, peak: 0.6, a: 0.003, vib: 40 * p, vibRate: 18 })
    tone(d, t, 0.35, { type: 'triangle', f: 280 * p, f2: 900 * p, peak: 0.15, a: 0.003 })
  })
  R('ballPop', ({ now, out, tone }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.2, o.pan)
    const p = (o.pitch ?? 1) * jit(0.2)
    tone(d, t, 0.07, { type: 'sine', f: 700 * p, f2: 300 * p, peak: 0.5, a: 0.002 })
  })
  R('pitSplash', ({ now, out, tone, noise }, o) => {
    // Diving into the ball pit: a rattle of plastic balls.
    const t = now()
    const d = out(o.vol ?? 0.5, o.pan)
    noise('pink', d, t, 0.5, { f: 1500, q: 0.6, peak: 0.6, a: 0.005 })
    for (let i = 0; i < 18; i++) {
      const f = 500 + Math.random() * 900
      tone(d, t + Math.random() * 0.45, 0.06, { type: 'sine', f, f2: f * 0.5, peak: 0.25, a: 0.002 })
    }
  })
  R('slide', ({ now, out, noise, tone }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.4, o.pan)
    const dur = o.dur ?? 1.4
    noise('pink', d, t, dur, { f: 600, f2: 2400, q: 1.2, peak: 0.5, a: 0.1 })
    tone(d, t, dur, { type: 'triangle', f: 300, f2: 1200, peak: 0.12, a: 0.1, curve: 'hold' })
    tone(d, t + 0.1, dur * 0.9, { type: 'sine', f: 600, f2: 1800, peak: 0.06, a: 0.2, vib: 25, vibRate: 7 }) // "wheee"
  })
  R('blockClack', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.3, o.pan)
    const p = jit(0.15)
    noise('white', d, t, 0.03, { f: 2200 * p, q: 5, peak: 0.8, a: 0.001 })
    tone(d, t, 0.09, { type: 'sine', f: 900 * p, peak: 0.25, a: 0.001 })
  })
  R('towerFall', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.45, o.pan)
    for (let i = 0; i < 12; i++) {
      const at = t + i * 0.06 + Math.random() * 0.05
      noise('white', d, at, 0.03, { f: 1500 + Math.random() * 1500, q: 5, peak: 0.6, a: 0.001 })
      tone(d, at, 0.08, { type: 'sine', f: 600 + Math.random() * 600, peak: 0.15, a: 0.001 })
    }
  })
  R('squeak', ({ now, out, tone }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.35, o.pan)
    const p = (o.pitch ?? 1) * jit(0.1)
    tone(d, t, 0.18, { type: 'square', f: 1400 * p, f2: 2200 * p, peak: 0.1, a: 0.005, vib: 80, vibRate: 30 })
  })
  R('throw', ({ now, out, noise }, o) => {
    const t = now()
    noise('pink', out(o.vol ?? 0.3, o.pan), t, 0.3, { f: 600, f2: 2400, q: 2, peak: 0.6, a: 0.02 })
  })
  R('pickup', ({ now, out, tone }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.3, o.pan)
    tone(d, t, 0.1, { type: 'sine', f: 500, f2: 900, peak: 0.4, a: 0.003 })
  })
  R('quack', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.45, o.pan)
    for (let i = 0; i < 2; i++) {
      tone(d, t + i * 0.2, 0.15, { type: 'sawtooth', f: 520, f2: 380, peak: 0.25, a: 0.005 })
      noise('pink', d, t + i * 0.2, 0.15, { f: 1100, q: 4, peak: 0.4, a: 0.005 })
    }
  })
  R('giggle', ({ now, out, tone }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.12, o.pan)
    const base = (o.pitch ?? 1) * (700 + Math.random() * 300)
    for (let i = 0; i < 5; i++) tone(d, t + i * 0.09, 0.08, { type: 'triangle', f: base * (1 - i * 0.04), f2: base * 1.2, peak: 0.25, a: 0.005 })
  })

  // --- Name call + stage -------------------------------------------------------------------------
  R('paChime', ({ now, out, bell }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.45, o.pan)
    bell(d, t, 1319, 1.4, 0.3)
    bell(d, t + 0.45, 1047, 1.8, 0.3)
  })
  R('spotlightOn', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.45, o.pan)
    tone(d, t, 0.18, { type: 'square', f: 70, f2: 50, peak: 0.4, a: 0.001 })
    noise('white', d, t, 0.05, { type: 'lowpass', f: 1800, peak: 0.8, a: 0.001 })
    tone(d, t + 0.05, 1.2, { type: 'sawtooth', f: 120, peak: 0.02, a: 0.2, curve: 'hold' }) // lamp hum
  })
  R('drumroll', ({ now, out, noise, tone }, o) => {
    // Snare roll that speeds up over `dur` s and swells.
    const t = now()
    const d = out(o.vol ?? 0.45, o.pan)
    const dur = o.dur ?? 3
    let at = 0
    let gap = 0.11
    while (at < dur) {
      const k = at / dur
      noise('white', d, t + at, 0.06, { f: 2400, q: 0.8, peak: 0.15 + k * 0.55, a: 0.001 })
      at += gap
      gap = Math.max(0.035, gap * 0.965)
    }
    tone(d, t, dur, { type: 'sine', f: 55, peak: 0.12, a: dur * 0.8, curve: 'hold' }) // timpani-ish rumble under it
  })
  R('curtainUp', ({ now, out, noise, tone }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.55, o.pan)
    noise('pink', d, t, 1.1, { f: 300, f2: 2600, q: 0.6, peak: 0.8, a: 0.05 })
    noise('brown', d, t, 1.2, { type: 'lowpass', f: 500, peak: 0.6, a: 0.05 })
    tone(d, t, 0.9, { type: 'sine', f: 200, f2: 900, peak: 0.12, a: 0.1 })
  })
  R('cymbal', ({ now, out, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.45, o.pan)
    noise('white', d, t, 2.4, { type: 'highpass', f: 4500, peak: 0.6, a: 0.002 })
    noise('white', d, t, 0.8, { f: 8000, q: 1, peak: 0.35, a: 0.002 })
  })
  R('confettiPop', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.5, o.pan)
    tone(d, t, 0.15, { type: 'sine', f: 160, f2: 50, peak: 0.9, a: 0.002 })
    noise('white', d, t, 0.1, { type: 'lowpass', f: 3000, peak: 0.9, a: 0.001 })
    for (let i = 0; i < 16; i++) noise('white', d, t + 0.1 + Math.random() * 0.8, 0.02, { f: 3000 + Math.random() * 4000, q: 2, peak: 0.25, a: 0.001 })
  })
  R('bassDrop', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.6, o.pan)
    tone(d, t, 1.4, { type: 'sine', f: 110, f2: 32, peak: 1, a: 0.003 })
    tone(d, t, 0.8, { type: 'square', f: 55, f2: 30, peak: 0.12, a: 0.003 })
    noise('brown', d, t, 0.9, { type: 'lowpass', f: 300, peak: 0.8, a: 0.003 })
  })
  R('glitch', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.4, o.pan)
    for (let i = 0; i < 10; i++) {
      const at = t + i * 0.07
      tone(d, at, 0.05, { type: 'square', f: 200 + Math.random() * 2000, peak: 0.12, a: 0.001 })
      noise('white', d, at + 0.02, 0.03, { f: 1000 + Math.random() * 6000, q: 6, peak: 0.4, a: 0.001 })
    }
  })
  // Fanfare stinger per rarity tier (0 common .. 4 secret): longer + brighter as it climbs.
  R('fanfare', ({ now, out, tone, bell }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.45, o.pan)
    const tier = o.tier ?? 0
    const lines = [
      [[523, 0], [659, 0.14], [784, 0.28], [1047, 0.42]],
      [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36], [1319, 0.52]],
      [[392, 0], [523, 0.12], [659, 0.24], [784, 0.36], [1047, 0.48], [1319, 0.64], [1568, 0.84]],
      [[392, 0], [523, 0.1], [659, 0.2], [784, 0.3], [1047, 0.4], [784, 0.52], [1047, 0.62], [1319, 0.74], [1568, 0.9], [2093, 1.1]],
      [[523, 0], [659, 0.08], [784, 0.16], [1047, 0.24], [1319, 0.32], [1568, 0.4], [2093, 0.5], [1568, 0.62], [2093, 0.72], [2637, 0.86], [3136, 1.04]],
    ][Math.min(4, tier)]
    for (const [f, at] of lines) {
      tone(d, t + at, 0.32, { type: 'sawtooth', f, peak: 0.08, a: 0.01, curve: 'hold' })
      tone(d, t + at, 0.32, { type: 'square', f: f * 2, peak: 0.025, a: 0.01, curve: 'hold' })
    }
    const end = lines[lines.length - 1][1] + 0.25
    const chord = tier >= 3 ? [523, 659, 784, 1047, 1568] : [523, 659, 784, 1047]
    for (const f of chord) tone(d, t + end, 1.6 + tier * 0.3, { type: 'sawtooth', f, peak: 0.05, a: 0.02, curve: 'hold', vib: 4, vibRate: 6 })
    for (let i = 0; i < 3 + tier * 2; i++) bell(d, t + end + i * 0.08, 2093 + i * 260, 1, 0.08)
  })
  R('heart', ({ now, out, tone }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.3, o.pan)
    tone(d, t, 0.25, { type: 'sine', f: 660, f2: 990, peak: 0.3, a: 0.01 })
    tone(d, t + 0.12, 0.35, { type: 'sine', f: 880, f2: 1320, peak: 0.25, a: 0.01 })
  })
  R('cheer', ({ now, out, tone, noise }, o) => {
    const t = now()
    const d = out(o.vol ?? 0.3)
    noise('pink', d, t, 2.2, { f: 1400, q: 0.6, peak: 0.5, a: 0.25 })
    for (let i = 0; i < 12; i++) {
      const f = 600 + Math.random() * 700
      tone(d, t + Math.random() * 1.4, 0.25, { type: 'triangle', f, f2: f * 1.35, peak: 0.05, a: 0.02 })
    }
    for (let i = 0; i < 18; i++) noise('white', d, t + 0.2 + Math.random() * 1.8, 0.03, { f: 2000, q: 1, peak: 0.3, a: 0.001 })
  })

  // --- Family voices (formant-ish synth "words", one per family theme) -----------------------------
  const syll = (tone, d, at, f, f2, type = 'sawtooth', dur = 0.16, peak = 0.12) => tone(d, at, dur, { type, f, f2, peak, a: 0.01, vib: 6, vibRate: 7 })
  const VOICES = {
    cheer: (k, d, t) => [500, 640, 800].forEach((f, i) => syll(k.tone, d, t + i * 0.14, f, f * 1.2, 'triangle', 0.14, 0.2)),
    honk: (k, d, t) => [0, 0.25].forEach((at) => k.tone(d, t + at, 0.18, { type: 'square', f: 330, f2: 300, peak: 0.25, a: 0.01 })),
    fanfare: (k, d, t) => [523, 659, 784].forEach((f, i) => k.tone(d, t + i * 0.1, 0.22, { type: 'sawtooth', f, peak: 0.08, a: 0.01, curve: 'hold' })),
    whoosh: (k, d, t) => k.noise('pink', d, t, 0.4, { f: 600, f2: 3600, q: 2, peak: 0.6, a: 0.05 }),
    arr: (k, d, t) => syll(k.tone, d, t, 180, 120, 'sawtooth', 0.6, 0.18),
    magic: (k, d, t) => {
      for (let i = 0; i < 8; i++) k.bell(d, t + i * 0.05, 1568 + i * 220, 0.8, 0.08)
    },
    robot: (k, d, t) => [880, 660, 990, 440].forEach((f, i) => k.tone(d, t + i * 0.12, 0.1, { type: 'square', f, peak: 0.12, a: 0.002 })),
    bubble: (k, d, t) => {
      for (let i = 0; i < 6; i++) k.tone(d, t + i * 0.07, 0.07, { type: 'sine', f: 400 + Math.random() * 500, f2: 1400, peak: 0.25, a: 0.002 })
    },
    vamp: (k, d, t) => {
      syll(k.tone, d, t, 300, 520, 'sawtooth', 0.18, 0.12)
      syll(k.tone, d, t + 0.22, 300, 520, 'sawtooth', 0.18, 0.12)
      k.tone(d, t + 0.5, 0.9, { type: 'sine', f: 880, f2: 220, peak: 0.08, a: 0.05 }) // bats
    },
    alien: (k, d, t) => [1200, 1600, 900, 1900].forEach((f, i) => k.tone(d, t + i * 0.09, 0.08, { type: 'sine', f, f2: f * 1.6, peak: 0.2, a: 0.002, vib: 90, vibRate: 40 })),
    radio: (k, d, t) => {
      k.noise('white', d, t, 0.15, { f: 2400, q: 2, peak: 0.4, a: 0.002 })
      syll(k.tone, d, t + 0.15, 420, 380, 'square', 0.4, 0.06)
      k.tone(d, t + 0.6, 0.12, { type: 'sine', f: 1400, peak: 0.2, a: 0.002 })
    },
    rawr: (k, d, t) => {
      k.tone(d, t, 0.9, { type: 'sawtooth', f: 160, f2: 80, peak: 0.3, a: 0.05, vib: 18, vibRate: 25 })
      k.noise('brown', d, t, 0.9, { type: 'lowpass', f: 700, peak: 0.7, a: 0.05 })
    },
    roar: (k, d, t) => {
      k.tone(d, t, 1.1, { type: 'sawtooth', f: 120, f2: 60, peak: 0.3, a: 0.05, vib: 14, vibRate: 20 })
      k.noise('pink', d, t, 1.1, { f: 900, f2: 300, q: 0.8, peak: 0.7, a: 0.05 })
    },
    boo: (k, d, t) => k.tone(d, t, 1.3, { type: 'sine', f: 330, f2: 260, peak: 0.25, a: 0.2, vib: 14, vibRate: 4 }),
  }
  R('voice', (k, o) => {
    const t = k.now()
    const d = k.out(o.vol ?? 0.45, o.pan)
    ;(VOICES[o.kind] ?? VOICES.cheer)(k, d, t)
  })
}

// A short metallic "ka-" for the till.
function noise0(tone, d, t) {
  tone(d, t, 0.05, { type: 'square', f: 2400, peak: 0.08, a: 0.001 })
}
