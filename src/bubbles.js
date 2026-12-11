// Speech bubbles + name tags for crowd.js NPCs (canvas painters, repainted in place).
const FONT = 'Fredoka, "Arial Rounded MT Bold", Arial, sans-serif'

function cv(w, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

// Speech bubble: white rounded rect + tail, dark text. Repaints in place.
export function drawBubble(c, text) {
  const ctx = c.getContext('2d')
  ctx.font = `500 30px ${FONT}`
  const w = Math.min(c.width - 8, ctx.measureText(text).width + 44)
  ctx.clearRect(0, 0, c.width, c.height)
  const x = (c.width - w) / 2
  ctx.fillStyle = 'rgba(245, 246, 250, 0.96)'
  roundRect(ctx, x, 4, w, 56, 18)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(c.width / 2 - 10, 58)
  ctx.lineTo(c.width / 2, 74)
  ctx.lineTo(c.width / 2 + 10, 58)
  ctx.fill()
  ctx.fillStyle = '#2a2f3a'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, c.width / 2, 33)
  return c
}
export const bubbleCanvas = () => cv(640, 80)

// Name tag: light grey text with a dark soft outline.
export function drawName(c, text) {
  const ctx = c.getContext('2d')
  ctx.clearRect(0, 0, c.width, c.height)
  ctx.font = `500 34px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 6
  ctx.strokeStyle = 'rgba(30, 34, 48, 0.55)'
  ctx.strokeText(text, c.width / 2, c.height / 2)
  ctx.fillStyle = '#f2f4f8'
  ctx.fillText(text, c.width / 2, c.height / 2)
  return c
}
export const nameCanvas = () => cv(320, 48)
