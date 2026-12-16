import test from 'node:test'
import assert from 'node:assert/strict'
import { circuit, angle } from '../src/modes/kart/circuits.js'
import { race, timeText, laps } from '../src/modes/kart/race.js'

for (const id of ['whu', 'zgca']) {
  const course = circuit(id, (x, z) => 4 * Math.sin(x / 26) + 2 * Math.cos(z / 30))
  test(id + ' circuit has a continuous seam, paved width, safe grades and distinct boost strips', () => {
    assert.ok(course.length > 1200 && course.length < 1400)
    const gap = course.length / course.nodes.length
    for (const n of course.nodes) {
      const a = course.sample(n.s),
        b = course.sample(n.s + gap),
        l = course.sample(n.s, course.width / 2)
      assert.ok(Math.abs(angle(a.yaw - b.yaw)) < 0.075)
      assert.ok(Math.abs(a.y - b.y) < 0.15 * gap)
      assert.ok(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - gap) < 0.002)
      assert.ok(Math.abs(Math.hypot(l.x - a.x, l.z - a.z) - course.width / 2) < 1e-6)
    }
    for (const { s, lane } of course.pads) {
      assert.ok(s > 30 && s < course.length - 30 && Math.abs(lane) + 1.22 < course.width / 2)
    }
  })
  test(id + ' full race, overtaking, lap timing, legal boost and final standings', () => {
    const play = (assist) => {
      const r = race(course),
        p = r.player
      assert.equal(r.rank().indexOf(p), 5)
      for (let i = 0; i < 60 * 200 && p.finish === null; i++) {
        const bend = course.sample(p.s + p.speed * 0.32).curve
        const turn = assist
          ? Math.sign(bend) * Math.max(0, Math.abs(bend) * p.speed * p.speed - 15) * 0.032 -
            p.lane * 0.5 -
            p.side * 0.12
          : 0
        if (p.nitro === 1) r.boost()
        r.update(1 / 60, {
          gas: true,
          left: turn < -0.25,
          right: turn > 0.25,
          drift: assist && Math.abs(bend) > 0.012,
        })
        for (const c of r.cars)
          assert.ok(Math.abs(c.lane) <= course.width / 2 - 0.89 && c.speed >= 0 && c.speed <= 45)
      }
      assert.ok(p.finish > 80)
      assert.equal(p.splits.length, laps)
      assert.ok(Math.abs(p.splits.reduce((a, b) => a + b) - r.time) < 1e-6)
      assert.equal(r.events.filter((e) => e.kind === 'lap').length, laps - 1)
      const snapshot = JSON.stringify(r.cars)
      r.update(0.25, { gas: true })
      assert.equal(JSON.stringify(r.cars), snapshot)
      return r
    }
    const passive = play(false),
      active = play(true)
    assert.ok(active.time < passive.time)
    assert.ok(passive.events.some((e) => e.kind === 'bump'))
    assert.ok(active.events.some((e) => e.kind === 'drift'))
    assert.ok(active.events.some((e) => e.kind === 'nitro'))
    assert.equal(active.rank()[0], active.player)
    assert.notEqual(passive.rank()[0], passive.player)
  })
  test(id + ' brake, reset, pads and nitro do not skip a lap', () => {
    const r = race(course),
      p = r.player
    r.boost()
    r.update(0.1)
    assert.equal(p.boost, 0)
    const pad = course.pads[0]
    Object.assign(p, { s: pad.s - 0.1, lane: pad.lane, speed: 20 })
    r.update(0.04, { gas: true })
    assert.ok(p.boost > 0 && p.nitro > 0)
    const s = p.s
    r.recover()
    assert.equal(p.s, s)
    assert.equal(p.lane, 0)
    for (let j = 0; j < 10; j++) r.update(0.1, { brake: true })
    assert.equal(p.speed, 0)
    assert.equal(p.splits.length, 0)
  })
}
test('simulation is independent of render frequency', () => {
  const t = circuit('whu'),
    run = (rate) => {
      const r = race(t)
      for (let i = 0; i < rate * 40; i++) r.update(1 / rate, { gas: true })
      return r.cars
    }
  assert.deepEqual(run(20), run(120))
  assert.equal(timeText(67.125), '01:07.125')
  assert.throws(() => circuit('other'), /路线/)
})
