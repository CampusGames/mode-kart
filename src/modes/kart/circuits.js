// Metres, X east / Z south. Each route begins on its pit straight.
// WHU control points derived from map-whu, © OpenStreetMap contributors, ODbL.
const circuits = {
  whu: {
    title: '樱花环线',
    tag: 'WHU',
    width: 6.4,
    points: [
      [24, 41],
      [56, 33],
      [92, 25],
      [125, 17],
      [163, 10],
      [222, 2],
      [304, -7],
      [329, -11],
      [340, -11.7],
      [347.6, -6.5],
      [350, 7],
      [353, 33],
      [359, 86],
      [367, 173],
      [367, 185],
      [363, 196],
      [354, 204],
      [339, 208],
      [302, 210],
      [280, 211],
      [265, 213],
      [247, 218],
      [218, 223],
      [198, 228],
      [183, 234],
      [165, 246],
      [148, 261],
      [116, 283],
      [101, 290],
      [82, 294],
      [58, 296],
      [26, 296],
      [2, 293],
      [-18, 287],
      [-34, 278],
      [-79, 250],
      [-91, 241],
      [-96, 231],
      [-97, 218],
      [-95, 188],
      [-94, 144],
      [-93, 117],
      [-93, 103],
      [-87, 95],
      [-62, 77],
      [-47, 66],
      [-30, 58],
      [-6, 50],
    ],
    pads: [
      [0.115, -1.1],
      [0.365, 1.1],
      [0.6, -1],
      [0.843, 1],
    ],
  },
  zgca: {
    title: '学园疾风',
    tag: 'ZGCA',
    width: 9,
    points: [
      [69, 85],
      [96, 101],
      [122, 111],
      [141, 114],
      [151, 112],
      [162, 103],
      [192, 69],
      [241, 6],
      [253, -11],
      [267, -42],
      [279, -72],
      [286, -96],
      [287, -126],
      [286, -142],
      [282, -151],
      [273, -160],
      [246, -167],
      [190, -177],
      [140, -185],
      [116, -185],
      [88, -188],
      [51, -199],
      [-56, -215],
      [-99, -221],
      [-114, -220],
      [-125, -213],
      [-132, -200],
      [-133, -178],
      [-133, -97],
      [-132, -50],
      [-134, -32],
      [-132, -4],
      [-129, 12],
      [-121, 25],
      [-106, 30],
      [-87, 30],
      [-41, 35],
      [-8, 45],
      [28, 61],
    ],
    pads: [
      [0.12, 1.65],
      [0.318, -1.6],
      [0.52, 1.7],
      [0.735, -1.7],
      [0.922, 1.7],
    ],
  },
}
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n))
export const wrap = (v, length) => ((v % length) + length) % length
export const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))

// Centripetal Catmull-Rom, resampled by arc length so speed, ranking,
// the checkpoint line and lane markings all use the same metre coordinate.
function spline(points) {
  const p = (i) => points[wrap(i, points.length)]
  const samples = []
  for (let i = 0; i < points.length; i++) {
    const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(p)
    const gap = (u, v) => Math.sqrt(Math.hypot(u[0] - v[0], u[1] - v[1]))
    const l = gap(a, b),
      m = gap(b, c),
      r = gap(c, d)
    const n = Math.ceil(m * m * 3)
    for (let j = 0; j < n; j++) {
      const t = j / n
      samples.push(
        b.map((v, k) => {
          const h = c[k] - v
          const start = m * ((v - a[k]) / l - (c[k] - a[k]) / (l + m)) + h
          const end = m * ((d[k] - c[k]) / r - (d[k] - v) / (m + r)) + h
          return v + h * t * t * (3 - 2 * t) + t * (1 - t) * ((1 - t) * start - t * end)
        }),
      )
    }
  }
  samples.push(samples[0])
  return samples
}
const mix = (a, b, t) => a + (b - a) * t
export function circuit(id, height = () => 0) {
  const def = circuits[id]
  if (!def) throw Error('当前校园还没有比赛路线')
  const raw = spline(def.points)
  let length = 0
  const distances = raw.map(([x, z], i) => {
    if (i) length += Math.hypot(x - raw[i - 1][0], z - raw[i - 1][1])
    return length
  })
  const count = Math.ceil(length * 2),
    step = length / count
  let idx = 1
  const nodes = Array.from({ length: count }, (_, i) => {
    const s = i * step
    while (distances[idx] < s) idx++
    const t = (s - distances[idx - 1]) / (distances[idx] - distances[idx - 1])
    const [x, z] = raw[idx].map((v, k) => mix(raw[idx - 1][k], v, t))
    return { x, z, s }
  })
  const at = (i) => nodes[wrap(i, count)]
  for (const [i, p] of nodes.entries()) {
    const a = at(i - 2),
      b = at(i + 2)
    p.yaw = Math.atan2(b.x - a.x, a.z - b.z)
    const dx = Math.cos(p.yaw),
      dz = Math.sin(p.yaw)
    p.base =
      id === 'zgca'
        ? 0.32
        : Math.max(
            ...[-0.5, 0, 0.5].map((k) => height(p.x + dx * def.width * k, p.z + dz * def.width * k)),
          ) + 0.25
  }
  // Start at the summit and propagate the grade limit in both directions.
  // This also bounds the last step across the start line on long hills.
  let summit = 0
  for (const [i, p] of nodes.entries()) {
    p.grade = p.base
    if (p.base > nodes[summit].base) summit = i
  }
  for (const direction of [-1, 1]) {
    for (let j = 1; j < count; j++) {
      const i = summit + j * direction
      at(i).grade = Math.max(at(i).grade, at(i - direction).grade - step * 0.145)
    }
  }
  for (const [i, p] of nodes.entries()) {
    let sum = 0
    for (let k = -8; k <= 8; k++) sum += at(i + k).grade * (9 - Math.abs(k))
    p.y = sum / 81
    p.curve = angle(at(i + 5).yaw - at(i - 5).yaw) / (10 * step)
  }
  function sample(s, lane = 0) {
    const f = wrap(s, length) / step,
      i = Math.floor(f),
      t = f - i,
      a = at(i),
      b = at(i + 1)
    const yaw = a.yaw + angle(b.yaw - a.yaw) * t
    return {
      x: mix(a.x, b.x, t) + lane * Math.cos(yaw),
      z: mix(a.z, b.z, t) + lane * Math.sin(yaw),
      y: mix(a.y, b.y, t),
      yaw,
      curve: mix(a.curve, b.curve, t),
    }
  }
  return { ...def, length, nodes, sample, pads: def.pads.map(([f, lane]) => ({ s: f * length, lane })) }
}
