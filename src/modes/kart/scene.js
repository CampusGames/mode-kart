import * as T from 'three'
import { kart } from './vehicle.js'
import { buildRoad } from './road.js'
import { wrap, clamp } from './circuits.js'

function release(group) {
  group.removeFromParent()
  const resources = new Set()
  group.traverse((o) => {
    if (o.geometry) resources.add(o.geometry)
    if (o.material) resources.add(o.material)
    if (o.material?.map) resources.add(o.material.map)
  })
  for (const r of resources) r.dispose()
}
function trails(parent) {
  const count = 84,
    geometry = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(count * 6), 3),
    colors = new T.BufferAttribute(new Float32Array(count * 6), 3)
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', colors)
  const lines = new T.LineSegments(
    geometry,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  lines.frustumCulled = false
  parent.add(lines)
  const emit = new T.Vector3()
  const seeds = Array.from({ length: count }, () => ({ life: 0 }))
  return (c, body, dt) => {
    let active = false
    for (const [i, p] of seeds.entries()) {
      if (p.life <= 0 && (c.charge > 0.02 || c.boost > 0 || c.hit > 0.4) && dt > 0) {
        const side = i % 2 ? 1 : -1
        emit
          .set(side * (c.boost ? 0.35 : 0.68), c.boost ? 0.55 : 0.12, 0.9)
          .applyQuaternion(body.quaternion)
          .add(body.position)
        Object.assign(p, emit)
        p.life = 0.1 + Math.random() * 0.18
        p.up = Math.random() * 2.8
        p.dx = side * Math.cos(body.rotation.y) * (1 + Math.random() * 3)
        p.dz = -side * Math.sin(body.rotation.y) * (1 + Math.random() * 3)
        p.hot = !c.boost && c.charge < 0.65
      }
      if (p.life <= 0) {
        colors.setXYZ(i * 2, 0, 0, 0)
        colors.setXYZ(i * 2 + 1, 0, 0, 0)
        continue
      }
      active = true
      p.life -= dt
      p.x += p.dx * dt
      p.y += p.up * dt
      p.z += p.dz * dt
      p.up -= 8 * dt
      const fade = clamp(p.life * 5, 0, 1)
      positions.setXYZ(2 * i, p.x, p.y, p.z)
      positions.setXYZ(2 * i + 1, p.x - p.dx * 0.05, p.y - p.up * 0.05, p.z - p.dz * 0.05)
      colors.setXYZ(i * 2, p.hot ? fade : 0.2 * fade, 0.85 * fade, p.hot ? 0.16 * fade : fade)
      colors.setXYZ(i * 2 + 1, 0.1 * fade, 0.12 * fade, 0.12 * fade)
    }
    lines.visible = active
    positions.needsUpdate = colors.needsUpdate = true
  }
}
// Give the timing bridge clearance beneath the low blossom canopy for this race only.
function bridgeClearance(view, track) {
  const changes = []
  if (track.tag === 'WHU') {
    const gate = track.sample(0)
    for (const m of view.terrain.layers.trees) {
      if (!m.isInstancedMesh) continue
      const a = m.instanceMatrix.array
      for (let i = 0; i < m.count; i++) {
        const k = i * 16
        if (Math.hypot(a[k + 12] - gate.x, a[k + 14] - gate.z) > 15) continue
        changes.push([m, k + 5, a[k + 5]])
        a[k + 5] *= 1.56
        m.instanceMatrix.needsUpdate = true
      }
    }
  }
  view.renderer.shadowMap.needsUpdate = true
  return () => {
    for (const [m, k, value] of changes) {
      m.instanceMatrix.array[k] = value
      m.instanceMatrix.needsUpdate = true
    }
    view.renderer.shadowMap.needsUpdate = true
  }
}
export function scene(view, track) {
  const { camera, control, terrain } = view
  const parent = new T.Group()
  parent.name = 'Campus Kart'
  terrain.scene.add(parent)
  buildRoad(parent, track)
  const effects = trails(parent),
    restore = bridgeClearance(view, track)
  let models = []
  function grid(race) {
    for (const m of models) release(m.body)
    models = race.cars.map((c) => kart(parent, c.color))
  }
  function draw(race, phase, now, dt) {
    const { player: p } = race
    const ready = phase === 'ready',
      result = phase === 'finish'
    for (const c of race.cars) {
      const m = models[c.id]
      const gap = wrap(c.s - p.s + track.length / 2, track.length) - track.length / 2
      m.body.visible = !c.id || (!ready && !result && c.finish === null && gap < 165 && gap > -1.65)
      if (m.body.visible) m.pose(c, track, now)
    }
    effects(p, models[0].body, dt)
    const narrow = camera.aspect < 0.92
    const focus = track.sample(p.s, p.lane)
    let pos, target, fov
    if (ready || result) {
      const shift = narrow ? 0 : 1.28
      pos = track.sample(p.s + (narrow ? 5.6 : 4.1), p.lane * (narrow ? 0.48 : 0.12) - 1.58)
      pos.y = focus.y + (narrow ? 1.9 : 1.42)
      target = track.sample(p.s + 0.23, p.lane + shift)
      target.y = focus.y + (narrow ? -0.73 : 0.89)
      fov = narrow ? 56 : 37
    } else {
      const back = narrow ? 6.15 : 5.18
      pos = track.sample(p.s - back, p.lane * 0.84)
      pos.y = Math.max(pos.y + 2.15, focus.y + 2.35)
      target = track.sample(p.s + 4.7, p.lane * 0.74)
      target.y = target.y + 0.56
      fov = (narrow ? 69 : 56) + Math.min(p.speed * 0.17, 5) + (p.boost ? 7 : 0)
      if (p.hit > 0.4) pos.x += 0.038 * Math.sin(now * 125)
    }
    const dx = target.x - pos.x,
      dz = target.z - pos.z
    Object.assign(control.pose, {
      mode: 'fly',
      x: pos.x,
      y: pos.y,
      z: pos.z,
      yaw: Math.atan2(dx, -dz),
      pitch: Math.atan2(target.y - pos.y, Math.hypot(dx, dz)),
    })
    camera.fov += (fov - camera.fov) * (ready || result ? 1 : Math.min(1, dt * 10))
    camera.updateProjectionMatrix()
    view.draw(now)
  }
  return {
    draw,
    grid,
    dispose() {
      restore()
      release(parent)
    },
  }
}
