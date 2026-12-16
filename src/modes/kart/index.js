import { circuit } from './circuits.js'
import { race } from './race.js'
import { scene } from './scene.js'
import { hud } from './hud.js'
import { sound } from './sound.js'
import './style.css'

const keys = {
  ArrowUp: 'gas',
  KeyW: 'gas',
  KeyS: 'brake',
  ArrowDown: 'brake',
  ArrowLeft: 'left',
  KeyA: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'drift',
  ShiftRight: 'drift',
}
const actions = {
  Space: 'boost',
  KeyR: 'recover',
  KeyM: 'sound',
  KeyP: 'pause',
  Escape: 'pause',
  Enter: 'enter',
}
export function start({ view, home, restart }) {
  const track = circuit(view.map.id, view.terrain.height)
  const recordKey = 'campus-games:kart:v1:' + view.map.id
  let best = Infinity,
    paint = 0,
    phase = 'ready',
    resume = 'race',
    countdown = 3
  try {
    const n = Number(localStorage.getItem(recordKey))
    if (Number.isFinite(n) && n > 0) best = n
    const selected = Number(localStorage.getItem('campus-games:kart:paint'))
    if (Number.isInteger(selected) && selected >= 0 && selected < 6) paint = selected
  } catch {
    /* Storage may be disabled on file URLs. */
  }
  let state = race(track, paint)
  const world = scene(view, track),
    ui = hud(view, track),
    audio = sound()
  const events = new AbortController()
  const on = (target, name, fun) => target.addEventListener(name, fun, { signal: events.signal })
  const held = new Map(),
    touch = matchMedia('(pointer:coarse)')
  let mobile = touch.matches,
    dirty = true,
    paintedAt = 0
  function screen(name, record = false) {
    phase = name
    ui.screen(phase, state, best, record)
    ui.paint(paint)
    dirty = true
    if (phase === 'pause' || phase === 'finish') {
      held.clear()
      for (const b of ui.root.querySelectorAll('.held')) b.classList.remove('held')
      audio.update(state.player, false)
    }
  }
  function action(which) {
    if (which === 'home') return home()
    if (which === 'sound') {
      audio.toggle()
      ui.audio(audio.enabled)
      return
    }
    if (which === 'enter') which = { ready: 'start', finish: 'restart', pause: 'resume' }[phase]
    if (which === 'restart') return restart()
    if (which === 'start' && phase === 'ready') {
      audio.unlock()
      audio.cue('tick')
      screen('countdown')
    } else if (which === 'resume' || which === 'pause') {
      if (phase === 'pause') {
        audio.unlock()
        screen(resume)
      } else if (phase === 'race' || phase === 'countdown') {
        resume = phase
        screen('pause')
      } else if (phase === 'ready' || phase === 'finish') home()
    } else if (phase === 'race') {
      if (which === 'boost') state.boost()
      if (which === 'recover') state.recover()
    }
  }
  on(ui.root, 'click', (e) => {
    const b = e.target.closest('button')
    if (!b) return
    b.blur()
    if (b.dataset.color !== undefined) {
      paint = Number(b.dataset.color)
      try {
        localStorage.setItem('campus-games:kart:paint', String(paint))
      } catch {}
      state = race(track, paint)
      world.grid(state)
      ui.paint(paint)
      dirty = true
    } else if (b.dataset.action) action(b.dataset.action)
  })
  on(ui.root, 'pointerdown', (e) => {
    if (e.pointerType === 'touch') mobile = true
    const b = e.target.closest('[data-drive]')
    if (!b) return
    e.preventDefault()
    b.setPointerCapture(e.pointerId)
    b.classList.add('held')
    held.set(e.pointerId, b.dataset.drive)
  })
  function lift(e) {
    const key = held.get(e.pointerId)
    if (key) {
      held.delete(e.pointerId)
      if (![...held.values()].includes(key))
        ui.root.querySelector('[data-drive="' + key + '"]').classList.remove('held')
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on(ui.root, type, lift)
  on(window, 'keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || !(keys[e.code] || actions[e.code])) return
    if (e.target instanceof HTMLButtonElement && (e.code === 'Enter' || e.code === 'Space')) return
    e.preventDefault()
    if (e.repeat) return
    if (keys[e.code]) held.set(e.code, keys[e.code])
    else action(actions[e.code])
  })
  on(window, 'keyup', (e) => held.delete(e.code))
  function pause() {
    held.clear()
    if (phase === 'race' || phase === 'countdown') action('pause')
  }
  on(window, 'blur', pause)
  on(document, 'visibilitychange', () => {
    if (document.hidden) pause()
  })
  on(window, 'resize', () => {
    dirty = true
  })
  world.grid(state)
  screen('ready')
  ui.audio(audio.enabled)
  function frame(dt, now) {
    const moving = phase === 'race' || phase === 'countdown'
    if (!moving && !dirty && now - paintedAt < 0.5) return
    dirty = false
    paintedAt = now
    dt = Math.min(0.25, Math.max(0, dt))
    if (phase === 'countdown') {
      const prev = Math.ceil(countdown)
      countdown = Math.max(0, countdown - dt)
      if (countdown === 0) {
        screen('race')
        audio.cue('go')
      } else if (Math.ceil(countdown) < prev) audio.cue('tick')
    } else if (phase === 'race') {
      const input = { gas: mobile }
      for (const key of held.values()) input[key] = true
      state.update(dt, input)
      for (const event of state.events) {
        audio.cue(event.kind)
        ui.show(event, state.time)
      }
      state.events.length = 0
      if (state.player.finish !== null) {
        const record = state.time < best
        if (record) {
          best = state.time
          try {
            localStorage.setItem(recordKey, String(best))
          } catch {}
        }
        audio.cue('finish')
        screen('finish', record)
      }
    }
    if (moving) ui.update(state, countdown)
    audio.update(state.player, phase === 'race')
    world.draw(state, phase, now, moving ? dt : 0)
  }
  return {
    frame,
    dispose() {
      events.abort()
      held.clear()
      audio.dispose()
      world.dispose()
      ui.root.remove()
    },
  }
}
