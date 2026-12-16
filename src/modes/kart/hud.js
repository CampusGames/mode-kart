import { icon, esc } from '../../ui/icons.js'
import { laps, paints, timeText } from './race.js'

const colors = ['日落橙', '极光蓝', '向日葵黄', '星云紫', '薄荷绿', '莓果粉']
const messages = {
  pad: '加速带',
  drift: '漂移小喷',
  nitro: '氮气冲刺',
  bump: '擦碰护栏',
  reset: '已回正',
}
function minimap(canvas, track) {
  const g = canvas.getContext('2d'),
    path = new Path2D(),
    { nodes } = track
  const xs = nodes.map((n) => n.x),
    zs = nodes.map((n) => n.z)
  const left = Math.min(...xs),
    top = Math.min(...zs)
  const w = Math.max(...xs) - left,
    h = Math.max(...zs) - top
  const k = Math.min((canvas.width - 52) / w, (canvas.height - 52) / h)
  const point = (p) => [
    (p.x - left - w / 2) * k + canvas.width / 2,
    (p.z - top - h / 2) * k + canvas.height / 2,
  ]
  for (const n of nodes) path.lineTo(...point(n))
  path.closePath()
  g.lineJoin = 'round'
  return (race) => {
    g.clearRect(0, 0, canvas.width, canvas.height)
    for (const [size, color] of [
      [23, '#0b152ccc'],
      [12, '#e6f2ff'],
    ]) {
      g.lineWidth = size
      g.strokeStyle = color
      g.stroke(path)
    }
    g.fillStyle = '#56e9ff'
    for (const pad of track.pads) {
      const [x, y] = point(track.sample(pad.s))
      g.fillRect(x - 7, y - 7, 14, 14)
    }
    const [x, y] = point(track.sample(0))
    g.fillStyle = '#172640'
    g.fillRect(x - 6, y - 14, 12, 28)
    if (!race) return
    for (const c of [...race.cars].reverse()) {
      if (c.finish !== null && c.id) continue
      const p = track.sample(c.s)
      g.save()
      g.translate(...point(p))
      g.beginPath()
      if (c.id) g.arc(0, 0, 10, 0, Math.PI * 2)
      else {
        g.rotate(p.yaw)
        g.moveTo(0, -21)
        g.lineTo(17, 15)
        g.lineTo(0, 10)
        g.lineTo(-17, 15)
        g.closePath()
      }
      g.strokeStyle = '#101f33'
      g.lineWidth = 5
      g.stroke()
      g.fillStyle = c.id ? c.color : '#ffe332'
      g.fill()
      g.restore()
    }
  }
}
export function hud(view, track) {
  const root = document.createElement('section')
  root.id = 'kart'
  root.setAttribute('aria-label', '卡丁竞速')
  root.innerHTML = `
 <div class="kr-tools">
 <button data-action="sound" aria-label="音效" title="音效 M"></button>
 <button data-action="pause" aria-label="暂停比赛" title="暂停 Esc">${icon('pause')}</button>
 </div>
 <button class="kr-back" data-action="home">${icon('home')}返回大厅</button>
 <div class="kr-panel"></div>
 <div class="kr-hud">
  <div class="kr-timing"><div class="kr-place"><b>6</b><span>/ 6</span></div>
   <div class="kr-lap"><b></b><div>00:00.000</div></div>
  </div>
  <div class="kr-route"><canvas width="380" height="266"></canvas><span>${track.title}</span></div>
  <div class="kr-dial"><div><b>0</b> KM/H</div><i><span></span></i><small></small></div>
  <div class="kr-call" role="status"></div>
  <div class="kr-light" aria-live="polite"></div>
  <div class="kr-help">W 加速　S 刹车　A D 转向　Shift 漂移　空格 氮气　R 回正</div>
  <div class="kr-touch">
   <div><button data-drive="left" aria-label="向左">${icon('right')}</button><button data-drive="right" aria-label="向右">${icon('right')}</button></div>
   <div><button data-drive="brake">刹车</button><button data-drive="drift">漂移</button><button data-action="boost">氮气</button></div>
  </div>
 </div>
 <div class="kr-credit">${esc(view.terrain.attribution?.label || view.map.credit || view.map.name)}</div>`
  document.body.append(root)
  const $ = (s) => root.querySelector(s)
  const panel = $('.kr-panel'),
    map = minimap($('.kr-route canvas'), track)
  const button = (action, label, primary = false) =>
    `<button data-action="${action}" class="${primary ? 'kr-main' : 'kr-aux'}">${label}${primary ? icon('start') : ''}</button>`
  const meta = `<div class="kr-kicker"><i></i> ${track.tag}　/　CAMPUS KART</div>`
  const elapsed = $('.kr-lap div'),
    lap = $('.kr-lap b'),
    place = $('.kr-place b'),
    speed = $('.kr-dial b'),
    meter = $('.kr-dial i span'),
    label = $('.kr-dial small'),
    call = $('.kr-call'),
    signal = $('.kr-light')
  let until = 0,
    cue = ''
  function screen(phase, race, best, record = false) {
    root.dataset.phase = phase
    panel.hidden = !['ready', 'pause', 'finish'].includes(phase)
    $('.kr-hud').hidden = !panel.hidden
    $('.kr-back').hidden = phase !== 'ready'
    $('[data-action=pause]').hidden = !panel.hidden
    if (phase === 'ready') {
      panel.innerHTML =
        meta +
        `<h1>${track.title}</h1><div class="kr-sub">${esc(view.map.name)}　·　${(track.length / 1000).toFixed(2)} km × ${laps} 圈</div>
     <div class="kr-preview"><canvas width="380" height="266"></canvas><div><b>6 车竞速</b><span>个人纪录</span><strong>${timeText(best)}</strong></div></div>
     <div class="kr-selector" aria-label="选择车色">${paints.map((c, i) => `<button aria-label="${colors[i]}" title="${colors[i]}" data-color="${i}" style="--paint:${c}"></button>`).join('')}</div>
     ${button('start', '开始比赛', true)}
     <div class="kr-guide">W 加速 · A / D 转向 · Shift 漂移 · 空格氮气</div>
     <div class="kr-mobile">自动油门 · 转向时按住漂移，松手小喷</div>`
      minimap($('.kr-preview canvas'), track)()
    } else if (phase === 'pause') {
      panel.innerHTML =
        meta +
        `<h1>比赛暂停</h1><div class="kr-sub">${track.title}　·　${timeText(race.time)}</div>
    <p>转弯时按住漂移，出现火花后松开小喷。<br>积满氮气即可冲刺，青色箭头也能加速。</p>
    ${button('resume', '继续比赛', true)}
    <div class="kr-actions">${button('restart', '重新开始')}${button('home', '返回大厅')}</div>`
    } else if (phase === 'finish') {
      const rank = race.rank().indexOf(race.player) + 1
      panel.innerHTML =
        meta +
        `<h1>${rank === 1 ? '夺冠！' : '第 ' + rank + ' 名'}</h1>
   <div class="kr-sub">${track.title}　·　${record ? '刷新个人纪录' : '比赛结束'}</div>
   <div class="kr-result"><b>${timeText(race.time)}</b>
   ${race.player.splits.map((t, i) => `<div>第 ${i + 1} 圈<strong>${timeText(t)}</strong></div>`).join('')}</div>
   ${button('restart', '再跑一场', true)}
   <div class="kr-actions">${button('home', '返回大厅')}</div>`
    } else panel.replaceChildren()
  }
  function show(event, t) {
    const text =
      event.kind === 'lap'
        ? event.value === laps
          ? '最后一圈'
          : '第 ' + event.value + ' 圈'
        : messages[event.kind]
    if (text) {
      cue = text
      until = t + (event.kind === 'lap' ? 1.5 : 0.75)
    }
  }
  function update(race, countdown) {
    const p = race.player
    const count = countdown > 0 ? Math.ceil(countdown) : race.time < 0.88 ? 'GO!' : ''
    signal.textContent = count
    signal.hidden = !count
    place.textContent = race.rank().indexOf(p) + 1
    lap.textContent = '第 ' + Math.min(p.splits.length + 1, laps) + ' / ' + laps + ' 圈'
    elapsed.textContent = timeText(race.time)
    speed.textContent = Math.round(p.speed * 3.6)
    meter.style.width = p.nitro * 100 + '%'
    label.textContent = p.nitro >= 1 ? '氮气就绪' : '氮气　' + Math.floor(p.nitro * 100) + '%'
    root.classList.toggle('kr-full', p.nitro >= 1)
    root.classList.toggle('kr-boost', p.boost > 0)
    let msg = cue && race.time < until ? cue : ''
    if (!msg && p.charge > 0.1) msg = p.charge > 0.28 ? '松开小喷' : '漂移蓄力'
    if (!msg && !count && p.speed < 0.5) msg = '按 W 或 ↑ 加速'
    call.textContent = msg
    call.hidden = !msg
    map(race)
  }
  return {
    root,
    screen,
    show,
    update,
    paint(index) {
      for (const b of root.querySelectorAll('[data-color]'))
        b.setAttribute('aria-pressed', String(+b.dataset.color === index))
    },
    audio(enabled) {
      const btn = $('[data-action=sound]')
      btn.innerHTML = icon(enabled ? 'sound' : 'mute')
      btn.setAttribute('aria-pressed', String(enabled))
    },
  }
}
