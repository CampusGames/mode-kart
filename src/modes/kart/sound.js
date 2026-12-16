// Start Web Audio only in response to a user gesture. Racing still works if unavailable.
export function sound() {
  let ctx, master, motor, engine
  let enabled = true
  function unlock() {
    if (!enabled || !window.AudioContext) return
    try {
      if (!ctx) {
        ctx = new AudioContext()
        master = ctx.createGain()
        master.gain.value = 0.38
        master.connect(ctx.destination)
        motor = ctx.createOscillator()
        motor.type = 'triangle'
        engine = ctx.createGain()
        engine.gain.value = 0
        motor.connect(engine).connect(master)
        motor.start()
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    } catch {
      enabled = false
    }
  }
  function note(hz, end, duration = 0.14, delay = 0, type = 'sine') {
    if (!ctx || !enabled) return
    const start = ctx.currentTime + delay
    const o = ctx.createOscillator(),
      g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(hz, start)
    o.frequency.exponentialRampToValueAtTime(end, start + duration)
    g.gain.setValueAtTime(0.001, start)
    g.gain.linearRampToValueAtTime(0.23, start + 0.012)
    g.gain.exponentialRampToValueAtTime(0.001, start + duration)
    o.connect(g).connect(master)
    o.start(start)
    o.stop(start + duration + 0.01)
  }
  return {
    unlock,
    get enabled() {
      return enabled
    },
    toggle() {
      enabled = !enabled
      if (enabled) unlock()
      if (master) master.gain.value = enabled ? 0.38 : 0
    },
    cue(kind) {
      if (kind === 'finish' || kind === 'lap') {
        for (const [j, h] of (kind === 'lap' ? [660, 990] : [523, 659, 784, 1046, 1568]).entries())
          note(h, h, 0.36, j * 0.115)
      } else if (kind === 'tick') note(420, 420, 0.16)
      else if (kind === 'go') note(880, 900, 0.56)
      else if (kind === 'bump' || kind === 'touch') note(150, 39, 0.19, 0, 'triangle')
      else if (kind === 'reset') note(430, 230)
      else note(200, kind === 'nitro' ? 1520 : 880, 0.36)
    },
    update(c, running) {
      if (!engine) return
      motor.frequency.setTargetAtTime(48 + c.speed * 3 + (c.boost ? 25 : 0), ctx.currentTime, 0.052)
      engine.gain.setTargetAtTime(running ? 0.033 + c.speed * 0.002 : 0, ctx.currentTime, 0.04)
    },
    dispose() {
      ctx?.close().catch(() => {})
    },
  }
}
