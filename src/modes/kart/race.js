import { clamp, wrap } from './circuits.js'

export const laps = 3
export const paints = ['#ff5428', '#13b6fd', '#ffca14', '#874cff', '#0ddbac', '#ff478b']
const names = ['你', '小岚', '阿柏', '飞鱼', '豆包', '闪电']
const step = 1 / 120
export function timeText(t) {
  if (!Number.isFinite(t)) return '--:--.---'
  const ms = Math.floor(t * 1000)
  return (
    String(Math.floor(ms / 60000)).padStart(2, '0') +
    ':' +
    String(Math.floor(ms / 1000) % 60).padStart(2, '0') +
    '.' +
    String(ms % 1000).padStart(3, '0')
  )
}
export function race(track, paint = 0) {
  const { length, width, sample, pads } = track
  const edge = width / 2 - 0.89
  const cars = names.map((name, id) => {
    const slot = [5, 0, 3, 1, 2, 4][id]
    return {
      name,
      id,
      color: paints[(id + paint) % paints.length],
      s: -4 - 3.65 * Math.floor(slot / 2) - (slot % 2) * 0.7,
      lane: (slot % 2 ? 1 : -1) * width * 0.18,
      speed: 0,
      side: 0,
      steer: 0,
      slip: 0,
      charge: 0,
      nitro: 0,
      boost: 0,
      flash: 0,
      hit: 0,
      finish: null,
      splits: [],
      last: 0,
      avoid: 0,
    }
  })
  const player = cars[0]
  let elapsed = 0,
    buffer = 0,
    boostQueued = false
  const events = []
  const emit = (kind, value) => events.push({ kind, value })
  const ahead = (a, b) => wrap(b.s - a.s + length / 2, length) - length / 2
  const rank = () =>
    [...cars].sort((a, b) => (a.finish ?? Infinity) - (b.finish ?? Infinity) || b.s - a.s)
  function burst(c, duration, kind) {
    c.boost = Math.min(2.5, Math.max(c.boost, duration) + Math.min(c.boost, duration) * 0.25)
    c.speed = Math.min(45, c.speed + 5.2)
    if (!c.id) emit(kind)
  }
  function drive(c, input, curve) {
    const gas = input.gas && !input.brake
    const turn = Number(!!input.right) - Number(!!input.left)
    const drift = !!(input.drift && turn && c.speed > 10 && !input.brake)
    c.steer += (turn - c.steer) * step * (drift ? 5 : 10)
    c.slip += ((drift ? turn : 0) - c.slip) * step * 6
    if (boostQueued) {
      if (c.nitro >= 1) {
        c.nitro = 0
        burst(c, 1.85, 'nitro')
      }
      boostQueued = false
    }
    const bend = curve * c.speed * c.speed
    // Lateral dynamics in the moving road frame. Grip absorbs shallow bends.
    // Countersteer to oppose the outward slide on faster corners.
    const slide = -Math.sign(bend) * Math.max(0, Math.abs(bend) - (drift ? 19 : 10))
    const grip = drift ? 3.5 : 5.5
    const target = c.steer * Math.min(c.speed * 0.63, drift ? 6.75 : 7.5) + clamp(slide * 0.235, -12, 12)
    c.side += (target - c.side) * step * grip
    if (drift) {
      const carving = Math.sign(curve) === turn && Math.abs(curve) > 0.006
      c.charge = Math.min(1, c.charge + step * (carving ? 1.36 : 0.72))
    } else if (c.charge > 0) {
      if (c.charge >= 0.28 && c.speed > 9 && !input.brake) {
        c.nitro = Math.min(1, c.nitro + c.charge * 0.65)
        burst(c, 0.16 + 0.58 * c.charge, 'drift')
      }
      c.charge = 0
    }
    const limit = c.boost ? 45 : 30
    const accel = input.brake
      ? -25
      : gas
        ? c.speed < limit
          ? (c.boost ? 24 : 14) * (1 - (0.47 * c.speed) / limit)
          : -11
        : -7
    c.speed = clamp(c.speed + (accel - (drift ? 3 : 0)) * step, 0, 45)
  }
  function rival(c, curve) {
    const seed = c.id * 5.7
    let target = Math.sin(c.s * 0.015 + seed) * edge * 0.44 + clamp(curve * 25, -1, 1)
    let speed = 26.6 + c.id * 0.62 + Math.sin(c.s * 0.038 + seed) * 1.35
    for (const d of [0, 9, 19, 32, 46]) {
      const bend = Math.abs(sample(c.s + d).curve)
      speed = Math.min(speed, Math.sqrt(16.5 / Math.max(0.001, bend) + d * 29) + c.id * 0.42)
    }
    let near = 16,
      avoid = 0
    for (const other of cars) {
      if (c === other || other.finish !== null) continue
      const gap = ahead(c, other)
      if (gap <= 0 || gap > near || Math.abs(other.lane - c.lane) > 1.75) continue
      near = gap
      avoid = other.lane > 0 ? -1 : 1
      if (gap < 4.6) speed = Math.min(speed, other.speed + 1.8)
    }
    if (avoid) c.avoid = avoid
    else c.avoid *= 1 - step * 1.55
    target = clamp(target * (1 - Math.abs(c.avoid)) + c.avoid * edge * 0.86, -edge + 0.1, edge - 0.1)
    c.side += (clamp((target - c.lane) * 2.5, -4, 4) - c.side) * step * 5
    c.steer = clamp(curve * 13 + c.side * 0.14, -1, 1)
    c.slip = clamp(curve * 10, -0.5, 0.5)
    if (c.boost) speed = Math.min(41, speed + 10)
    c.speed += clamp(speed - c.speed, -17 * step, (c.boost ? 19 : 9 + c.id * 0.52) * step)
  }
  function wall(c) {
    if (Math.abs(c.lane) <= edge) return
    const sign = Math.sign(c.lane)
    c.lane = edge * sign
    c.side = -sign * Math.max(0.7, Math.abs(c.side) * 0.36)
    if (c.hit <= 0 && c.speed > 4) {
      c.speed *= 0.58
      c.boost = 0
      c.charge = 0
      c.hit = 0.56
      if (!c.id) emit('bump')
    }
  }
  function advance(c, input) {
    if (c.finish !== null) return
    c.hit = Math.max(0, c.hit - step)
    c.flash = Math.max(0, c.flash - step)
    c.boost = Math.max(0, c.boost - step)
    const curve = sample(c.s).curve
    if (c.id) rival(c, curve)
    else drive(c, input, curve)
    c.lane += c.side * step
    wall(c)
    const from = c.s
    c.s += c.speed * step * clamp(1 + curve * c.lane, 0.86, 1.14)
    for (const pad of pads) {
      if (wrap(pad.s - from, length) < c.s - from && Math.abs(c.lane - pad.lane) < 1.39) {
        burst(c, 0.87, 'pad')
        if (!c.id) c.nitro = Math.min(1, c.nitro + 0.16)
      }
    }
    const line = (c.splits.length + 1) * length
    if (c.s >= line) {
      const time = elapsed + (step * (line - from)) / (c.s - from)
      c.splits.push(time - c.last)
      c.last = time
      if (c.splits.length === laps) {
        c.finish = time
        c.s = line
      } else if (!c.id) emit('lap', c.splits.length + 1)
    }
  }
  function contact(a, b) {
    const gap = ahead(a, b)
    if (Math.abs(gap) >= 2.16 || a.finish !== null || b.finish !== null) return
    const side = b.lane - a.lane
    if (Math.abs(side) >= 1.54) return
    const back = gap > 0 ? a : b,
      front = back === a ? b : a
    const push = (1.54 - Math.abs(side)) * 0.5 * (side >= 0 ? 1 : -1)
    a.lane -= push
    b.lane += push
    if (Math.abs(push) > 0.45 || Math.abs(a.lane) > edge || Math.abs(b.lane) > edge) {
      const dv = Math.max(0, back.speed - front.speed)
      back.speed -= dv * 0.74
      front.speed += dv * 0.26
    }
    a.lane = clamp(a.lane, -edge, edge)
    b.lane = clamp(b.lane, -edge, edge)
    if (!a.id && a.flash <= 0) {
      a.flash = 0.4
      emit('touch')
    }
  }
  function update(dt, input = {}) {
    if (player.finish !== null) return
    buffer += clamp(dt, 0, 0.25)
    while (buffer + 1e-10 >= step && player.finish === null) {
      for (const car of cars) advance(car, input)
      for (let i = 0; i < cars.length; i++)
        for (let j = i + 1; j < cars.length; j++) contact(cars[i], cars[j])
      elapsed += step
      buffer -= step
    }
  }
  return {
    cars,
    player,
    rank,
    events,
    update,
    get time() {
      return player.finish ?? elapsed
    },
    boost() {
      boostQueued = true
    },
    recover() {
      if (player.finish !== null) return
      Object.assign(player, {
        side: 0,
        steer: 0,
        lane: 0,
        boost: 0,
        hit: 0,
        charge: 0,
        slip: 0,
        speed: Math.min(7, player.speed),
      })
      emit('reset')
    },
  }
}
