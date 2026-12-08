// The canvas behind the poster: a grid of dots. Where the pointer passes,
// the dots swell a little and a soft wave runs out from its path, then the
// grid settles. It draws only while something is moving, and not at all with
// reduced motion.
export function dots(stage) {
  const canvas = document.createElement("canvas")
  canvas.className = "dots"
  canvas.setAttribute("aria-hidden", "true")
  stage.prepend(canvas)
  const ctx = canvas.getContext("2d")
  const STEP = 18 // px between dots
  const SPEED = 260 // px/s of the wave
  const LIFE = 1.1 // s a wave lasts
  const still = matchMedia("(prefers-reduced-motion: reduce)")
  let w = 0, h = 0, dpr = 1
  const trail = [] // {x, y, t}
  let pointer = null
  let raf = 0
  let lastDrop = 0

  function size() {
    const r = stage.getBoundingClientRect()
    dpr = Math.min(2, devicePixelRatio || 1)
    w = r.width
    h = r.height
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    draw(performance.now())
  }

  function draw(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const t = now / 1000
    while (trail.length && t - trail[0].t > LIFE) trail.shift()
    const ox = ((w % STEP) / 2) + STEP / 2
    const oy = ((h % STEP) / 2) + STEP / 2
    // dots are batched in a few levels of strength: one path, one fill each
    const LEVELS = 8
    const paths = Array.from({ length: LEVELS }, () => new Path2D())
    for (let y = oy; y < h; y += STEP) {
      for (let x = ox; x < w; x += STEP) {
        let k = 0
        let dx = 0, dy = 0
        // the wave: a ring running out from each point of the path
        for (const p of trail) {
          const age = t - p.t
          const ex = x - p.x, ey = y - p.y
          const d = Math.hypot(ex, ey)
          const ring = Math.exp(-((d - SPEED * age) ** 2) / 400) * (1 - age / LIFE) ** 2
          if (ring > 0.02) {
            k += ring * 0.6
            if (d > 0) { dx += (ex / d) * ring * 3; dy += (ey / d) * ring * 3 }
          }
        }
        // the dots right under the pointer
        if (pointer) {
          const d = Math.hypot(x - pointer.x, y - pointer.y)
          k += Math.exp(-(d * d) / (2 * 70 * 70)) * 0.8
        }
        const lv = Math.min(LEVELS - 1, Math.round(Math.min(1, k) * (LEVELS - 1)))
        const r = 0.9 + (lv / (LEVELS - 1)) * 1.5
        paths[lv].moveTo(x + dx + r, y + dy)
        paths[lv].arc(x + dx, y + dy, r, 0, 6.2832)
      }
    }
    paths.forEach((p, lv) => {
      ctx.fillStyle = `rgba(255,255,255,${0.09 + (lv / (LEVELS - 1)) * 0.3})`
      ctx.fill(p)
    })
    return trail.length > 0
  }

  function loop(now) {
    const moving = draw(now)
    raf = moving ? requestAnimationFrame(loop) : 0
  }
  function kick() {
    if (!raf && !still.matches) raf = requestAnimationFrame(loop)
  }

  stage.addEventListener("pointermove", (e) => {
    if (still.matches || e.pointerType !== "mouse") return
    const r = stage.getBoundingClientRect()
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top }
    const now = performance.now()
    if (now - lastDrop > 70) {
      lastDrop = now
      trail.push({ ...pointer, t: now / 1000 })
      if (trail.length > 14) trail.shift()
    }
    kick()
  })
  stage.addEventListener("pointerleave", () => {
    pointer = null
    kick()
  })
  new ResizeObserver(size).observe(stage)
  size()
}
