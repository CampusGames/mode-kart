import * as T from 'three'

function texture(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapT = map.wrapS = T.RepeatWrapping
  map.anisotropy = 8
  return map
}
function asphalt() {
  return texture(512, 512, (g, w, h) => {
    let seed = 71
    const pixels = g.createImageData(w, h)
    for (let i = 0; i < w * h; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const u = i % w
      const k = 77 + (seed / 2 ** 32) * 24 - 8 * Math.cos((u * Math.PI) / 64)
      pixels.data.set([k - 10, k - 1, k + 12, 255], i * 4)
    }
    g.putImageData(pixels, 0, 0)
    g.fillStyle = '#ffffff1f'
    g.fillRect(254, 125, 4, 68)
    g.fillRect(254, 381, 4, 68)
    for (const x of [25, 481]) {
      g.fillStyle = '#132338'
      g.fillRect(x - 4, 0, 14, h)
      g.fillStyle = '#fff5c9'
      g.fillRect(x, 0, 6, h)
    }
  })
}
function boostStrip() {
  return texture(256, 512, (g, w, h) => {
    g.fillStyle = '#007eaf'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#09f5f4'
    g.fillRect(5, 0, w - 10, h)
    g.fillStyle = '#0662ab'
    g.fillRect(12, 0, w - 24, h)
    for (let j = 0; j < 4; j++) {
      g.fillStyle = j % 2 ? '#c8fffb' : '#2efffa'
      g.beginPath()
      for (const [x, y] of [
        [17, 68],
        [128, 8],
        [239, 68],
        [239, 117],
        [128, 58],
        [17, 117],
      ])
        g.lineTo(x, y + j * 128)
      g.fill()
    }
  })
}
function chequer(g, x, y, cols, rows, size) {
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      g.fillStyle = (i + j) % 2 ? '#15203a' : '#ffffff'
      g.fillRect(x + i * size, y + j * size, size, size)
    }
}
function sign(logo) {
  return texture(1024, 128, (g, w, h) => {
    g.fillStyle = '#112239'
    g.fillRect(0, 0, w, h)
    chequer(g, 0, 0, 5, 4, 32)
    chequer(g, w - 160, 0, 5, 4, 32)
    g.fillStyle = '#ffda31'
    g.fillRect(160, 0, w - 320, 10)
    g.fillRect(160, 118, w - 320, 10)
    g.textAlign = 'center'
    g.fillStyle = '#f9fbff'
    g.font = 'italic 1000 86px Arial, sans-serif'
    g.fillText(logo, 512, 96, 630)
  })
}
function arrow(right) {
  return texture(256, 128, (g, w, h) => {
    g.fillStyle = '#17233b'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#ffe32e'
    if (!right) {
      g.translate(w, 0)
      g.scale(-1, 1)
    }
    for (let i = 0; i < 3; i++) {
      g.beginPath()
      for (const [x, y] of [
        [0, 14],
        [36, 14],
        [73, 64],
        [36, 114],
        [0, 114],
        [37, 64],
      ])
        g.lineTo(11 + 81 * i + x, y)
      g.fill()
    }
  })
}
export function buildRoad(parent, track) {
  const { width, length, sample, pads } = track
  const half = width / 2
  // One batch per surface, with mileposts sampled from the same centreline as the wheels.
  function batch(map, bright = false) {
    const pos = [],
      uv = [],
      colors = [],
      idx = []
    const rgb = new T.Color()
    function face(a, b, c, d, color = '#fff', u = 0, v = 1) {
      const n = pos.length / 3
      pos.push(...a, ...b, ...c, ...d)
      uv.push(0, u, 1, u, 1, v, 0, v)
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3)
      rgb.set(color)
      for (let i = 0; i < 4; i++) colors.push(rgb.r, rgb.g, rgb.b)
    }
    function finish() {
      const g = new T.BufferGeometry()
      for (const [k, v, size] of [
        ['position', pos, 3],
        ['uv', uv, 2],
        ['color', colors, 3],
      ])
        g.setAttribute(k, new T.Float32BufferAttribute(v, size))
      g.setIndex(idx)
      g.computeVertexNormals()
      const Material = bright ? T.MeshBasicMaterial : T.MeshLambertMaterial
      const m = new T.Mesh(g, new Material({ map, side: T.DoubleSide, vertexColors: true }))
      m.receiveShadow = !bright
      parent.add(m)
    }
    return { face, finish }
  }
  const ground = batch(asphalt()),
    trim = batch(null),
    paint = batch(null, true)
  const line = batch(
    texture(512, 64, (g) => chequer(g, 0, 0, 24, 3, 22)),
    true,
  )
  const gate = batch(sign('CAMPUS KART'), true)
  const padsArt = batch(boostStrip(), true)
  const arrows = [batch(arrow(false), true), batch(arrow(true), true)]
  const point = (s, x, y = 0) => {
    const p = sample(s, x)
    return [p.x, p.y + y, p.z]
  }
  function ribbon(layer, a, b, l, r, h, color, u, v) {
    layer.face(point(a, l, h), point(a, r, h), point(b, r, h), point(b, l, h), color, u, v)
  }
  function wall(layer, a, b, x, lo, hi, color) {
    layer.face(point(a, x, lo), point(b, x, lo), point(b, x, hi), point(a, x, hi), color)
  }
  const count = Math.ceil(length / 3) * 4
  let last = -8
  for (let i = 0; i < count; i++) {
    const a = (length * i) / count,
      b = (length * (i + 1)) / count
    ribbon(ground, a, b, -half, half, 0, '#fff', a / 8, b / 8)
    for (const side of [-1, 1]) {
      const inner = side * (half - 0.08),
        outer = side * (half + 0.14)
      const tint = (i >> 1) % 2 ? '#f2f6ff' : '#fc432a'
      ribbon(trim, a, b, side * (half - 0.41), inner, 0.016, tint)
      wall(trim, a, b, outer, -1.85, 0.43, '#253755')
      wall(trim, a, b, inner, 0, 0.12, '#15253b')
      wall(trim, a, b, inner, 0.12, 0.41, (i >> 2) % 2 ? '#263952' : '#405670')
      ribbon(trim, a, b, inner, outer, 0.43, tint)
      wall(paint, a, b, inner, 0.41, 0.45, tint)
      if (i % 6 === 0) wall(paint, a, b, inner - side * 0.007, 0.2, 0.28, '#ffe530')
    }
    const bend = sample(a).curve
    if (Math.abs(bend) > 0.018 && a - last > 6) {
      last = a
      const side = -Math.sign(bend)
      // Arrow faces the approaching kart, angled along the outside rail.
      const corner = (d, h) => point(a - d * side * 0.84, side * (half + 0.44) + d * 0.51, h)
      arrows[Number(bend > 0)].face(corner(-1, 0.46), corner(1, 0.46), corner(1, 1.46), corner(-1, 1.46))
    }
  }
  for (const pad of pads)
    for (let i = 0; i < 10; i++) {
      const a = pad.s - 2.5 + i * 0.5
      ribbon(padsArt, a, a + 0.5, pad.lane - 1.22, pad.lane + 1.22, 0.033, '#fff', i / 10, (i + 1) / 10)
    }
  ribbon(line, -0.54, 0.54, -half, half, 0.035)
  for (let i = 0; i < 6; i++) {
    const x = (i % 2 ? 1 : -1) * width * 0.18,
      s = -4 - 3.65 * Math.floor(i / 2) - (i % 2) * 0.7
    ribbon(paint, s + 1.28, s + 1.4, x - 1, x + 1, 0.032, '#fff5dc')
    for (const side of [-1, 1])
      ribbon(paint, s + 0.55, s + 1.35, x + side * 0.92, x + side, 0.032, '#fff5dc')
  }
  for (const side of [-1, 1]) {
    const x = side * (half + 0.02)
    for (const [lo, hi, color] of [
      [0, 3.35, '#172641'],
      [0.5, 1.8, '#ffcd20'],
      [2, 2.17, '#ffcd20'],
      [2.33, 2.5, '#ffcd20'],
    ]) {
      trim.face(
        point(-0.24, x - 0.17, lo),
        point(-0.24, x + 0.17, lo),
        point(-0.24, x + 0.17, hi),
        point(-0.24, x - 0.17, hi),
        color,
      )
    }
    wall(trim, -0.23, 0.18, x - side * 0.16, 0.32, 3.68, '#13213a')
  }
  const beam = (x, y) => point(-0.26, x, y)
  gate.face(
    beam(-half - 0.3, 3.22),
    beam(half + 0.3, 3.22),
    beam(half + 0.3, 4.26),
    beam(-half - 0.3, 4.26),
  )
  ribbon(trim, -0.25, 0.23, -half - 0.3, half + 0.3, 3.22, '#1e2d44')
  for (const l of [ground, trim, paint, line, gate, padsArt, ...arrows]) l.finish()
}
