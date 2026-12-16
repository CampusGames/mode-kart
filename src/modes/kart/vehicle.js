import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Original open-wheel sprint kart. Bake painted parts together around the
// moving assemblies (shell, helmet and wheel hubs) to keep draw calls low.
const ink = '#111a2b',
  metal = '#56677c',
  ice = '#effaff',
  gold = '#ffdb39'
function parts(material) {
  const pieces = []
  function add(source, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const g = source.index ? source.toNonIndexed() : source
    if (g !== source) source.dispose()
    g.deleteAttribute('uv')
    g.scale(w, h, d)
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)))
    g.translate(x, y, z)
    const c = new T.Color(color),
      count = g.attributes.position.count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) c.toArray(colors, 3 * i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    pieces.push(g)
  }
  const box = (color, x, y, z, w, h, d, rx, ry, rz) =>
    add(new RoundedBoxGeometry(w, h, d, 1, 0.055), color, x, y, z, 1, 1, 1, rx, ry, rz)
  const ball = (...params) => add(new T.SphereGeometry(1, 24, 14), ...params)
  const tube = (color, x, y, z, r, h, rx, rz) =>
    add(new T.CylinderGeometry(r, r, h, 20), color, x, y, z, 1, 1, 1, rx, 0, rz)
  function bake() {
    const mesh = new T.Mesh(mergeGeometries(pieces), material)
    for (const piece of pieces) piece.dispose()
    return mesh
  }
  return { box, ball, tube, bake }
}
function wheel(mat, paint) {
  const { tube, box, bake } = parts(mat)
  const half = Math.PI / 2
  tube('#131925', 0, 0, 0, 0.286, 0.308, 0, half)
  for (const s of [-1, 1]) {
    tube('#222736', s * 0.137, 0, 0, 0.266, 0.058, 0, half)
    tube(paint, s * 0.167, 0, 0, 0.185, 0.015, 0, half)
    tube(ink, s * 0.178, 0, 0, 0.15, 0.014, 0, half)
    tube(ice, s * 0.193, 0, 0, 0.054, 0.018, 0, half)
    for (let j = 0; j < 5; j++) {
      const a = (2 * Math.PI * j) / 5
      box(metal, s * 0.184, Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0.024, 0.124, 0.042, a)
    }
  }
  return bake()
}
function shell(mat, color) {
  const { box, ball, tube, bake } = parts(mat)
  const half = Math.PI / 2
  box(ink, 0, 0.205, 0, 1.22, 0.15, 1.89)
  box(color, 0, 0.358, 0.055, 0.92, 0.29, 1.66)
  box(ink, 0, 0.573, 0.33, 0.7, 0.58, 0.24, -0.19)
  box(color, 0, 0.64, 0.456, 0.75, 0.41, 0.12, -0.19)
  box(ink, 0, 0.218, -1.025, 1.54, 0.17, 0.27)
  box(color, 0, 0.328, -1.028, 1.42, 0.116, 0.26)
  box(color, 0, 0.49, -0.71, 0.48, 0.19, 0.87, -0.35)
  box(ice, 0, 0.59, -0.72, 0.16, 0.02, 0.82, -0.35)
  box(ink, 0, 0.28, 0.94, 1.54, 0.17, 0.22)
  box(color, 0, 0.397, 0.973, 1.14, 0.13, 0.17)
  box(ink, 0, 0.509, 0.87, 0.92, 0.26, 0.21)
  box(metal, 0, 0.455, 0.998, 0.39, 0.18, 0.056)
  box('#fb251a', 0, 0.47, 1.034, 0.32, 0.086, 0.04)
  box(ink, 0, 0.839, 0.892, 1.38, 0.096, 0.291, -0.12)
  box(color, 0, 0.898, 0.914, 1.375, 0.063, 0.303, -0.12)
  box(ice, 0, 0.89, 1.06, 1.24, 0.044, 0.038)
  // Driver, collar, gloves and steering column.
  ball(ink, 0, 0.7, 0.023, 0.33, 0.37, 0.254)
  ball(color, 0, 0.748, 0.013, 0.31, 0.295, 0.256)
  tube(ink, 0, 0.551, -0.443, 0.068, 0.42, 0.64)
  tube(metal, 0, 0.714, -0.322, 0.223, 0.05, 0.64)
  for (const side of [-1, 1]) {
    box(color, side * 0.583, 0.369, 0, 0.397, 0.33, 0.75)
    box(ice, side * 0.586, 0.458, -0.014, 0.412, 0.09, 0.74)
    box(ink, side * 0.599, 0.243, 0.015, 0.414, 0.1, 0.79)
    box(ink, side * 0.535, 0.39, -1.074, 0.294, 0.135, 0.17)
    box(ice, side * 0.535, 0.4, -1.164, 0.228, 0.076, 0.03)
    box(metal, side * 0.325, 0.659, 0.853, 0.065, 0.435, 0.096, 0.25)
    box(color, side * 0.68, 0.87, 0.91, 0.074, 0.23, 0.423, -0.15)
    box(ice, side * 0.68, 0.921, 0.93, 0.086, 0.04, 0.3, -0.15)
    box(ice, side * 0.31, 0.668, -0.156, 0.178, 0.166, 0.45, 0.25, side * 0.23)
    ball(ink, side * 0.255, 0.71, -0.35, 0.11, 0.115, 0.109)
    tube(metal, side * 0.354, 0.54, 1.006, 0.132, 0.245, half)
    tube(ink, side * 0.354, 0.54, 1.134, 0.103, 0.044, half)
    tube(gold, side * 0.354, 0.54, 1.161, 0.06, 0.014, half)
    for (let i = 0; i < 3; i++) box(metal, side * 0.495, 0.52, 0.49 + i * 0.08, 0.17, 0.06, 0.043)
  }
  return bake()
}
function pilot(mat, color) {
  const { box, ball, tube, bake } = parts(mat)
  const half = Math.PI / 2
  ball(ink, 0, -0.064, 0, 0.432, 0.387, 0.421)
  ball(color, 0, 0.013, 0.02, 0.432, 0.402, 0.421)
  ball(ice, 0, 0.021, 0.019, 0.143, 0.408, 0.43)
  ball(color, 0, 0.024, 0.024, 0.07, 0.409, 0.43)
  ball(ink, 0, -0.013, -0.126, 0.446, 0.255, 0.383)
  ball('#1a3652', 0, -0.006, -0.149, 0.424, 0.222, 0.372)
  ball('#76deed', -0.057, 0.061, -0.194, 0.363, 0.106, 0.326)
  ball('#deffff', -0.19, 0.115, -0.203, 0.151, 0.028, 0.281)
  box(ink, 0, 0.006, 0.422, 0.227, 0.128, 0.046)
  for (const s of [-1, 1]) {
    tube(ink, 0.415 * s, -0.045, -0.01, 0.135, 0.058, 0, half)
    tube(ice, 0.443 * s, -0.045, -0.01, 0.085, 0.034, 0, half)
    tube(color, 0.46 * s, -0.045, -0.01, 0.051, 0.024, 0, half)
    box(gold, 0.043 * s, 0.008, 0.451, 0.034, 0.081, 0.021, 0, 0, -0.5)
  }
  return bake()
}
function shadow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const g = canvas.getContext('2d'),
    grad = g.createRadialGradient(64, 64, 8, 64, 64, 64)
  grad.addColorStop(0, '#06091aed')
  grad.addColorStop(0.65, '#0708169c')
  grad.addColorStop(1, '#05071500')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  return new T.Mesh(
    new T.PlaneGeometry(2.7, 3.5),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false }),
  )
}
export function kart(parent, color) {
  const body = new T.Group(),
    mat = new T.MeshPhongMaterial({ vertexColors: true, shininess: 42, specular: 0x393940 })
  const chassis = shell(mat, color),
    head = pilot(mat, color)
  head.position.set(0, 1.227, 0.038)
  const shade = shadow()
  shade.rotation.x = -Math.PI / 2
  shade.position.y = 0.042
  body.add(chassis, head, shade)
  const axles = [],
    tire = wheel(mat, color),
    jets = []
  for (const side of [-1, 1]) {
    for (const z of [-0.707, 0.717]) {
      const hub = tire.clone()
      hub.position.set(0.638 * side, 0.289, z)
      body.add(hub)
      axles.push(hub)
    }
    const jet = new T.Group()
    for (const [r, len, tint] of [
      [0.114, 0.87, 0x00ceff],
      [0.076, 0.61, 0xf5ffff],
    ]) {
      const cone = new T.Mesh(
        new T.ConeGeometry(r, len, 10),
        new T.MeshBasicMaterial({
          color: tint,
          transparent: true,
          opacity: r > 0.1 ? 0.72 : 1,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      )
      cone.rotation.x = Math.PI / 2
      cone.position.z = len / 2
      jet.add(cone)
    }
    jet.position.set(side * 0.354, 0.54, 1.16)
    body.add(jet)
    jets.push(jet)
  }
  parent.add(body)
  return {
    body,
    pose(c, track, t) {
      const p = track.sample(c.s, c.lane),
        slope = track.sample(c.s + 1, c.lane).y - track.sample(c.s - 1, c.lane).y
      body.position.set(p.x, p.y + 0.014, p.z)
      body.rotation.set(Math.atan(slope * 0.5), -p.yaw - c.side * 0.024 - c.slip * 0.36, 0, 'YXZ')
      chassis.rotation.z = c.steer * 0.037
      head.rotation.set(c.boost ? -0.14 : 0, -c.steer * 0.34, c.steer * 0.13)
      head.position.y = 1.227 + Math.sin(c.s * 1.2) * Math.min(c.speed * 0.0005, 0.014)
      for (const hub of axles) {
        hub.rotation.set(-c.s / 0.286, hub.position.z < 0 ? -c.steer * 0.32 : 0, 0, 'YXZ')
      }
      for (const jet of jets) {
        jet.visible = c.boost > 0 || c.charge > 0.28
        jet.scale.z = (c.boost ? 1.48 : 0.36) * (1 + 0.24 * Math.sin(t * 42 + c.id))
      }
    },
  }
}
