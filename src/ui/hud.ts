import {
  ArrowUpRight,
  AudioLines,
  Bike,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUp,
  ChevronUp,
  CircleHelp,
  Compass,
  createElement,
  Expand,
  Eye,
  EyeOff,
  Footprints,
  Map as MapIcon,
  MapPin,
  Maximize,
  Minimize,
  Minus,
  Mouse,
  Navigation,
  Orbit,
  PersonStanding,
  Plane,
  Play,
  Plus,
  RotateCcw,
  ScanLine,
  Search,
  Settings2,
  Snowflake,
  Square,
  UserRound,
  Volume2,
  VolumeX,
  X,
  type IconNode,
} from 'lucide'
import * as THREE from 'three'
import { Ambience } from '../audio/ambience'
import { buildings, pending, places, siteOf, south, startPlace, type Place } from '../data/campus'
import { exterior, anglesOf } from '../data/exteriors'
import { weather } from '../data/scenery'
import { contains } from '../data/geometry'
import { Guide, modeName, type Mode } from '../engine/guide'
import { isLow, type Quality } from '../engine/renderer'
import { tourDuration } from '../engine/tour'
import { defaultOutfit, outfitPairs, outfits, type Outfit } from '../world/rider-avatar'
import { createMap } from './map'
import { bindVolume, volumeButton } from './volume'
import './hud.css'

const icon = (node: IconNode) => createElement(node, { 'stroke-width': 1.8, 'aria-hidden': 'true' }).outerHTML
const modeIcon = { first: Eye, third: PersonStanding, bird: Compass, fly: Plane }
const modes = Object.keys(modeName) as Mode[]
const pad = (n: number) => String(n).padStart(2, '0')
const btn = (id: string, label: string, node: IconNode, extra = '') =>
  `<button class="glass tool" id="${id}" aria-label="${label}" title="${label}" ${extra}>${icon(node)}</button>`

type Panel = 'search' | 'mode' | 'settings' | 'map' | 'detail'
interface Commands {
  extraControl?(): HTMLElement | undefined
  suspend(): void
  cancelLook(): void
  quality(q: Quality): void
  snow(n: number): void
  avatar(id: Outfit): void
  /** Get on the bicycle or off it. False if there is no room for it here. */
  ride(on: boolean): boolean
  readonly riding: boolean
}

export function createHud(root: HTMLElement, guide: Guide, commands: Commands) {
  const touch = matchMedia('(pointer:coarse)').matches
  root.innerHTML = `
    <div id="fade"></div>
    <header>
      <div class="brand"><h1>雪落安财</h1><span class="seal">冬<br>游</span>
        <small>安徽财经大学 · 龙湖东校区</small>
      </div>
      <div class="finder glass">${icon(Search)}
        <input id="query" type="search" aria-label="搜索校园地点" placeholder="搜索校园地点" autocomplete="off" spellcheck="false">
        <kbd>/</kbd><button id="find" title="搜索校园地点" aria-label="搜索校园地点">${icon(Search)}</button>
      </div>
      <nav aria-label="场景工具">
        <button class="glass" id="mode" aria-expanded="false" aria-label="切换视角" title="切换视角"></button>
        ${btn('open-map', '校园平面图 (M)', MapIcon)}
        ${btn('tour', '自动漫游', Play, 'aria-pressed="false"')}
        ${btn('options', '漫游设置', Settings2, 'aria-expanded="false"')}
        <div class="students glass" role="group" aria-label="漫游角色">
          <button data-student="male" aria-pressed="true" title="用男生角色漫游">男生</button>
          <button data-student="female" aria-pressed="false" title="用女生角色漫游">女生</button>
          <button id="ride" aria-pressed="false" title="骑青桔单车${touch ? '' : ' (B)'}">${icon(Bike)}骑车</button>
        </div>
      </nav>
    </header>
    <div class="labels"></div>
    <button class="minimap" aria-label="展开校园地图" title="展开校园地图 (M)">
      <canvas id="mini"></canvas><b>N</b><span>${icon(Expand)}</span>
    </button>
    <div class="right-tools">
      <div class="ambient-pair">
        ${volumeButton('ambient-volume')}
        ${btn('sound', commands.extraControl ? '开启环境音和猫声' : '开启环境音', VolumeX, 'aria-pressed="false"')}
      </div>
      ${btn('reset', '回到起点 (R)', RotateCcw)}
      ${btn('fullscreen', '全屏', Maximize)}
    </div>
    <div class="journey">
      <button class="glass" id="upright" title="原地回正视角 (F)" hidden>${icon(ScanLine)}回正视角${touch ? '' : '<kbd>F</kbd>'}</button>
      <div id="angles" class="glass" role="group" aria-label="切换建筑观察角度" hidden></div>
      <div class="switcher glass">
        <button id="prev" aria-label="上一个地标">${icon(ChevronLeft)}</button>
        <button id="destination" title="查看地点详情">${icon(MapPin)}<strong></strong><small></small></button>
        <button id="next" aria-label="下一个地标">${icon(ChevronRight)}</button>
        <i></i><button id="jump" class="primary">${icon(Navigation)}传送</button>
      </div>
      <div class="tour-card glass" hidden>${icon(Footprints)}<strong></strong><span>自动漫游</span><button id="stop-tour">${icon(Square)}结束</button><i></i></div>
    </div>
    <div class="hints"></div>
    <div class="zoom glass"><button id="closer" aria-label="放大">${icon(Plus)}</button><button id="farther" aria-label="缩小">${icon(Minus)}</button></div>
    <div class="lift glass">
      <button id="rise" aria-label="按住上升" title="按住上升 (空格 / E)">${icon(ChevronUp)}</button>
      <span id="altitude" aria-label="相对地面高度"></span>
      <button id="sink" aria-label="按住下降" title="按住下降 (Ctrl / Q)">${icon(ChevronDown)}</button>
    </div>
    <button id="leap" class="glass" title="跳跃">${icon(ChevronsUp)}跳跃</button>
    <div id="joystick" class="glass" role="group" aria-label="移动摇杆"><div></div></div>
    <footer><strong>ancai3D · 原创部分非商用</strong> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a><span> · 非官方示意导览</span></footer>
    <div id="veil" hidden></div>
    <section class="panel results" id="search-panel" hidden>
      <h2>校园地点<button class="close" aria-label="关闭搜索">${icon(X)}</button></h2>
      <div class="list"></div>
    </section>
    <section class="panel" id="mode-panel" hidden>
      <h2>漫游视角<button class="close" aria-label="关闭视角选项">${icon(X)}</button></h2>
      ${modes.map((id) => `<button class="choice" data-mode="${id}">${icon(modeIcon[id])}${modeName[id]}${id === 'fly' && !touch ? '<kbd>V</kbd>' : ''}${icon(Check)}</button>`).join('')}
      <button id="inspect-mode" class="choice">${icon(Orbit)}<span>环看外观</span>${touch ? '' : '<kbd>O</kbd>'}${icon(Check)}</button>
      <button id="level" class="choice">${icon(ScanLine)}原地回正视角${touch ? '' : '<kbd>F</kbd>'}</button>
      <div class="outfit"><label for="avatar">${icon(UserRound)}漫游角色</label><select id="avatar">
        ${Object.entries(outfits)
          .map(([key, label]) => `<option value="${key}">${label}</option>`)
          .join('')}
      </select></div>
    </section>
    <section class="panel" id="settings-panel" hidden>
      <h2>漫游设置<button class="close" aria-label="关闭设置">${icon(X)}</button></h2>
      <label>画质档位<output id="tier"></output></label>
      <div class="options"><button data-quality="auto">自动</button><button data-quality="high">高画质</button><button data-quality="low">流畅</button></div>
      <label for="amount">${icon(Snowflake)}雪量（0 无积雪）<output for="amount"></output></label>
      <input id="amount" type="range" min="0" max="100" value="${weather.snowPercent}">
      <label for="speed">${icon(Mouse)}视角灵敏度<output for="speed"></output></label>
      <input id="speed" type="range" min="10" max="200" step="5" value="${touch ? 100 : 50}">
      <label for="ambient-level">${icon(AudioLines)}环境音量<output for="ambient-level" data-ambient-value></output></label>
      <input id="ambient-level" type="range" min="0" max="100" step="1">
      <button class="choice small-sound">${icon(Volume2)}<span>${commands.extraControl?'开启环境音和猫声':'开启环境音'}</span></button>
      <button id="hide" class="choice">${icon(EyeOff)}隐藏界面<kbd>H</kbd></button>
      ${document.documentElement.hasAttribute('data-preview')
        ? '<form method="post" action="/logout"><button type="submit" class="choice">退出预览</button></form>'
        : ''}
      <details><summary>${icon(CircleHelp)}操作说明</summary><p>${
        touch
          ? '左下摇杆移动，推至外圈加速，右侧「跳跃」按一次跳一次。点「骑车」骑上青桔单车，摇杆向前蹬车，左右转向，向后刹车。滑动画面可上下左右连续转圈，拖到屏幕边缘停住可持续转动。点「回正视角」可原地恢复。自由飞行时向前推摇杆可朝视线方向飞，按住右侧上下箭头升降。重新选择原视角即可返回。鸟瞰时单指旋转，双指缩放和平移。'
          : 'WASD 或方向键移动，按住 Shift 加速，空格跳跃。按 B 骑上或离开青桔单车，W 蹬车，A 和 D 转向，S 刹车，松开滑行。单击场景或按 L 锁定鼠标，上下左右均可连续转圈，Esc 释放。也可按住左键拖到屏幕边缘持续转动。F 原地回正，Tab 切换人称，M 打开地图。O 环看选中地点，再按可重新取景。V 开启或退出自由飞行，W 沿视线前飞，空格或 E 上升，Ctrl 或 Q 下降。鸟瞰时拖动旋转，右键平移，滚轮缩放。'
      }
        点底部地名，选「环看外观」可绕楼旋转，用左右箭头换地点，点「传送」到地面。拖动或使用移动键即可退出自动漫游。</p></details>
    </section>
    <section class="panel" id="map-panel" hidden>
      <h2>${icon(MapIcon)}校园平面图<button class="close" aria-label="关闭地图">${icon(X)}</button></h2>
      <div class="map-grid">
        <div class="plan"><div class="paper"><canvas id="campus-map"></canvas></div><span>↑ N</span></div>
        <div class="directory">
          <label class="box">${icon(Search)}<input type="search" id="filter" aria-label="在地图中搜索" placeholder="搜索地点或别名"></label>
          <div class="list"></div>
          <button class="primary" id="visit"></button>
        </div>
      </div>
      <p>ancai3D · 原创部分非商用 · 非官方示意导览，不用于实际导航。 <span>© OpenStreetMap contributors</span></p>
    </section>
    <section class="panel" id="detail-panel" hidden>
      <h2><span></span><button class="close" aria-label="关闭地点详情">${icon(X)}</button></h2>
      <div class="meta"></div><p></p>
      <div class="actions"><button id="show-on-map">${icon(MapIcon)}平面图</button><button id="inspect">${icon(Orbit)}环看外观</button><button class="primary" id="visit-here">${icon(Navigation)}前往这里</button></div>
    </section>
    ${btn('restore', '显示界面', Eye)}
    <div role="status" class="notice glass" hidden></div>
  `
  const $ = <T extends HTMLElement = HTMLElement>(q: string) => root.querySelector<T>(q)!
  const all = (q: string) => Array.from(root.querySelectorAll<HTMLElement>(q))
  const events = new AbortController()
  const { signal } = events
  const audio = new Ambience()
  const volume = bindVolume(audio, $('#sound'), signal, !!commands.extraControl)
  const query = $<HTMLInputElement>('#query'),
    filter = $<HTMLInputElement>('#filter')
  const avatar = $<HTMLSelectElement>('#avatar')
  avatar.value = defaultOutfit
  const notice = $('.notice')
  const veil = $('#veil')
  let timeout = 0,
    panel: Panel | undefined
  let quality: Quality = 'auto',
    selected = startPlace,
    chosen = startPlace,
    lastPlace = startPlace
  let locked = false,
    detached = false,
    enabled = false,
    lastMode = '',
    lastTour = false
  let resetNotice = false
  function clearResetNotice() {
    if (!resetNotice) return
    clearTimeout(timeout)
    notice.hidden = true
    notice.textContent = ''
    resetNotice = false
  }
  function notify(text: string, reset = false, time = 1900) {
    resetNotice = reset
    notice.textContent = text
    notice.hidden = false
    clearTimeout(timeout)
    timeout = window.setTimeout(() => (notice.hidden = true), time)
  }
  let slow = 0
  // Only say so when it takes a while.
  function loading(what?: string) {
    clearTimeout(slow)
    if (what) slow = window.setTimeout(() => notify('正在载入' + what + '…', false, 60000), 400)
    else if (notice.textContent?.startsWith('正在载入')) notice.hidden = true
  }
  const map = createMap($('#mini'), $('#campus-map'), (p) => {
    if (filter.value) {
      filter.value = ''
      renderList(true)
    }
    selectMap(p, true)
  })
  function selectMap(p: Place, scroll = false) {
    chosen = p
    map.select(p)
    $('#visit').innerHTML = icon(Navigation) + '前往' + p.title
    for (const b of all('#map-panel .row')) {
      b.setAttribute('aria-pressed', String(b.dataset.id === p.id))
      if (scroll && b.dataset.id === p.id) {
        const list = b.parentElement!
        list.scrollTop =
          p === south ? 0 : b.offsetTop - list.offsetTop - (list.clientHeight - b.offsetHeight) / 2
      }
    }
  }
  function select(p: Place) {
    clearResetNotice()
    selected = p
    $('#destination strong').textContent = p.title
    $('#destination small').textContent = pad(places.indexOf(p) + 1) + ' / ' + places.length
    $('#destination').setAttribute('aria-label', p.name + ' 地点详情')
  }
  function close() {
    if (!panel) return
    $('#' + panel + '-panel').hidden = true
    panel = undefined
    root.removeAttribute('data-panel')
    veil.hidden = true
    $('#mode').setAttribute('aria-expanded', 'false')
    $('#options').setAttribute('aria-expanded', 'false')
    query.blur()
    query.value = ''
    filter.value = ''
    if (document.activeElement instanceof HTMLElement && root.contains(document.activeElement))
      document.activeElement.blur()
  }
  function show(id: Panel) {
    volume.close()
    if (panel === id) return
    close()
    commands.suspend()
    guide.stopTour()
    panel = id
    veil.hidden = false
    root.dataset.panel = id
    $('#' + id + '-panel').hidden = false
    if (id === 'search') {
      renderList(false)
      query.focus({ preventScroll: true })
    }
    if (id === 'map') {
      selectMap(selected)
      renderList(true)
      selectMap(selected, true)
    }
    if (id === 'mode') $('#mode').setAttribute('aria-expanded', 'true')
    if (id === 'settings') $('#options').setAttribute('aria-expanded', 'true')
    if (id === 'detail') {
      $('#detail-panel h2 span').textContent = selected.name
      const location = selected.id === 'hospital' ? '2号行政楼' : ''
      const detail = import.meta.env.DEV
        ? location ? location + ' · 入口待核'
          : selected.source.includes('osm_polygon') || selected.source === 'osm' ? 'OSM 轮廓' : '示意位置'
        : location
      $('#detail-panel .meta').textContent = [selected.category, detail].filter(Boolean).join('　·　')
      const alias = selected.aliases.filter((a) => !selected.name.includes(a))
      $('#detail-panel p').textContent =
        exterior(selected).note + (alias.length ? '\n也可搜索“' + alias.join('”“') + '”。' : '')
    }
  }
  function toggle(id: Panel) {
    if (panel === id) close()
    else show(id)
  }
  function go(p: Place) {
    close()
    commands.suspend()
    select(p)
    guide.go(p)
  }
  function renderList(expanded: boolean) {
    const list = $(expanded ? '#map-panel .list' : '#search-panel .list')
    const term = (expanded ? filter : query).value.trim().toLowerCase().replace(/\s/g, '')
    const matches = (s: string) => s.replace(/\s/g, '').toLowerCase().includes(term)
    const fragment = document.createDocumentFragment()
    const addTitle = (s: string) => {
      const t = document.createElement('div')
      t.className = 'subhead'
      t.textContent = s
      fragment.append(t)
    }
    const results = places.filter((p) => [p.name, p.category, ...p.aliases].some(matches))
    if (results.length) addTitle('已定位 · ' + results.length)
    for (const p of results) {
      const b = document.createElement('button')
      b.dataset.id = p.id
      b.className = 'row'
      const detail = p.id === 'hospital' ? (import.meta.env.DEV ? '2号行政楼 · 入口待核' : '2号行政楼') : p.category
      b.innerHTML = `<span>${pad(places.indexOf(p) + 1)}</span><div>${p.title}<small>${detail}</small></div>${icon(expanded ? MapPin : ArrowUpRight)}`
      b.title = expanded ? p.name : '传送到' + p.name
      b.setAttribute('aria-pressed', String(expanded && p === chosen))
      b.onclick = () => (expanded ? selectMap(p) : go(p))
      fragment.append(b)
    }
    let emptyLabel = '请选择地点'
    if (import.meta.env.DEV) {
      const waiting = pending.filter((p) => matches(p.name) || matches(p.category))
      if (waiting.length) {
        addTitle('待补位 · ' + waiting.length)
        emptyLabel = '待补位，暂不能传送'
      }
      for (const p of waiting) {
        const b = document.createElement('button')
        b.className = 'row pending'
        b.disabled = true
        b.innerHTML = icon(MapPin) + '<div>' + p.name + ' · 待补位<small>' + p.reason + '</small></div>'
        fragment.append(b)
      }
    }
    if (!fragment.childElementCount) addTitle('没有匹配的地点，请尝试简称或别名')
    list.replaceChildren(fragment)
    list.scrollTop = 0
    if (expanded) {
      const visit = $<HTMLButtonElement>('#visit')
      visit.disabled = !results.length
      if (results.length) selectMap(results.includes(chosen) ? chosen : results[0])
      else {
        map.select(null)
        visit.textContent = emptyLabel
      }
    }
  }
  query.onfocus = () => show('search')
  query.oninput = () => renderList(false)
  filter.oninput = () => renderList(true)
  onTap($('#find'), () => show('search'))
  for (const b of all('.close')) b.onclick = close
  veil.onclick = close
  for (const b of all('#open-map,.minimap')) onTap(b, () => toggle('map'))
  $('#show-on-map').onclick = () => show('map')
  $('#visit').onclick = () => go(chosen)
  function inspect() {
    close()
    commands.suspend()
    guide.inspect(selected)
    notify(touch ? '单指旋转 · 双指缩放 · 箭头换地点' : '拖动旋转 · 滚轮缩放 · 底部箭头换地点')
  }
  onTap($('#inspect'), inspect)
  onTap($('#inspect-mode'), inspect)
  $('#visit-here').onclick = () => go(selected)
  onTap($('#jump'), () => go(selected))
  onTap($('#destination'), () => toggle('detail'))
  for (const [selector, step] of [
    ['#prev', -1],
    ['#next', 1],
  ] as const) {
    onTap($(selector), () => {
      const p = places[(places.indexOf(selected) + step + places.length) % places.length]
      select(p)
      if (guide.bird) guide.focus(p)
    })
  }
  function changeMode(mode: Mode) {
    close()
    if (guide.bird || mode === 'bird') commands.suspend()
    guide.setMode(mode)
    // V can follow a click on Reset. Return focus to the scene on entry,
    // so Space does not click the old button. Later deliberate focus stays put.
    if (mode === 'fly' && root.contains(document.activeElement))
      document.getElementById('view')?.focus({ preventScroll: true })
  }
  function level() {
    close()
    // A quick tap can precede the final smoothed frames of a swipe.
    // Drop only the outstanding turn, leaving walking and flight keys held.
    commands.cancelLook()
    guide.level()
  }
  onTap($('#upright'), level)
  onTap($('#level'), level)
  onTap($('#mode'), () => toggle('mode'))
  for (const b of all('[data-mode]')) b.onclick = () => changeMode(b.dataset.mode as Mode)
  const students = all('[data-student]')
  function selectStudent(id: Outfit) {
    avatar.value = id
    for (const button of students)
      button.setAttribute('aria-pressed', String(id.startsWith(button.dataset.student + '-')))
    commands.avatar(id)
    changeMode('third')
  }
  avatar.onchange = () => selectStudent(avatar.value as Outfit)
  for (const button of students)
    onTap(button, () => {
      const pair = outfitPairs.find((p) => p.includes(avatar.value as Outfit)) ?? outfitPairs[0]
      selectStudent(pair[button.dataset.student === 'male' ? 0 : 1])
    })
  function ride() {
    const on = !commands.riding
    // The bicycle belongs to the person on the ground.
    if (on || guide.bird || guide.flying) changeMode('third')
    else close()
    if (!commands.ride(on)) notify('这里太窄，请到开阔的地方再骑车')
  }
  onTap($('#ride'), ride)
  onTap($('#closer'), () => guide.zoom(1.38))
  onTap($('#farther'), () => guide.zoom(1 / 1.38))
  function startTour() {
    commands.suspend()
    commands.ride(false)
    if (guide.touring) guide.stopTour()
    else if (!guide.moving) guide.go(south, true)
  }
  for (const b of all('#stop-tour,#tour')) onTap(b, startTour)
  onTap($('#options'), () => toggle('settings'))
  function tier() {
    $('#tier').textContent = (isLow(quality) ? '流畅' : '高画质') + (quality === 'auto' ? ' · 自动' : '')
    for (const b of all('[data-quality]'))
      b.setAttribute('aria-pressed', String(quality === b.dataset.quality))
  }
  for (const b of all('[data-quality]'))
    b.onclick = () => {
      quality = b.dataset.quality as Quality
      commands.quality(quality)
      tier()
    }
  tier()
  window.addEventListener('resize', tier, { signal })
  for (const name of ['amount', 'speed']) {
    const slider = $<HTMLInputElement>('#' + name)
    slider.oninput = () => {
      $('output[for=' + name + ']').textContent = slider.value + '%'
      if (name === 'amount') commands.snow(slider.valueAsNumber)
      else guide.walker.sensitivity = slider.valueAsNumber / (touch ? 100 : 50)
    }
    slider.dispatchEvent(new Event('input'))
  }
  function reset() {
    close()
    commands.suspend()
    guide.reset()
    lastPlace = startPlace
    select(startPlace)
    notify(guide.bird ? '已重置鸟瞰视角' : '已回到西门', true)
  }
  onTap($('#reset'), reset)
  // Chrome can suppress the synthetic click just after a swipe or a two-finger gesture.
  // Accept touches ending on their original button, keeping keyboard and mouse clicks intact.
  function onTap(button: HTMLElement, action: () => void) {
    button.onclick = action
    button.addEventListener(
      'touchend',
      (e) => {
        if (e.changedTouches.length !== 1) return
        const { clientX, clientY } = e.changedTouches[0]
        if (!button.contains(document.elementFromPoint(clientX, clientY))) return
        e.preventDefault()
        action()
      },
      { signal, passive: false },
    )
  }
  const fullscreen = $('#fullscreen')
  fullscreen.hidden = !document.fullscreenEnabled
  fullscreen.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      notify('当前浏览器不支持全屏')
    }
  }
  function setIcon(b: HTMLElement, name: string, node: IconNode) {
    b.title = name
    b.setAttribute('aria-label', name)
    b.innerHTML = icon(node)
  }
  document.addEventListener(
    'fullscreenchange',
    () =>
      setIcon(
        fullscreen,
        document.fullscreenElement ? '退出全屏' : '全屏',
        document.fullscreenElement ? Minimize : Maximize,
      ),
    { signal },
  )

  async function updateSound() {
    try {
      await audio.setEnabled(enabled && !document.hidden)
    } catch {
      enabled = false
      notify('无法播放环境音')
    }
    const label = (enabled ? '关闭' : '开启') + (commands.extraControl ? '环境音和猫声' : '环境音')
    setIcon($('#sound'), label, enabled ? Volume2 : VolumeX)
    $('#sound').setAttribute('aria-pressed', String(enabled))
    $('.small-sound span').textContent = label
    volume.sync()
  }
  $('.small-sound').onclick = $('#sound').onclick = () => {
    enabled = !enabled
    void updateSound()
  }
  document.addEventListener(
    'visibilitychange',
    () => {
      if (enabled) void updateSound()
    },
    { signal },
  )
  function immersive() {
    close()
    root.classList.toggle('immersive')
  }
  $('#hide').onclick = $('#restore').onclick = immersive

  const priority = [
    'library',
    'minghu',
    'south_gate',
    'west_stadium',
    'mingde',
    'east_stadium',
    'gym',
    'east_gate',
    'west_gate',
    'nanyuan_canteen',
    'beiyuan_dorm',
    'nanyuan_dorm',
  ]
  const labels = [...places]
    .sort((a, b) => (priority.indexOf(a.id) + 1 || 99) - (priority.indexOf(b.id) + 1 || 99))
    .map((p) => {
      const b = document.createElement('button')
      b.className = 'flag'
      b.textContent = p.title
      b.onclick = () => {
        select(p)
        show('detail')
      }
      $('.labels').append(b)
      return {
        p,
        b,
        height: Math.max(1, ...buildings.filter((v) => v.placeId === siteOf(p).id).map((v) => v.height)),
      }
    })
  const v = new THREE.Vector3()
  function drawLabels() {
    const used: number[][] = []
    const compact = innerWidth < 750 || innerHeight < 550
    const controls = all('.minimap,.zoom,.right-tools,.journey,#upright,.brand,nav button,.finder,footer,.hints')
    const extra = commands.extraControl?.()
    if (extra) controls.push(extra)
    const rects = controls
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0)
    const widths = labels.map(({ b }) => b.offsetWidth / 2 + 6)
    guide.camera.updateMatrixWorld()
    for (const [i, { p, b, height }] of labels.entries()) {
      const { x, y, z } = v.set(siteOf(p).x, height + 3, siteOf(p).z).project(guide.camera)
      const left = ((x + 1) * innerWidth) / 2,
        top = ((1 - y) * innerHeight) / 2
      const w = widths[i]
      const hide =
        used.length >= (compact ? 10 : 20) ||
        z > 1 ||
        z < 0 ||
        left < w + 12 ||
        left > innerWidth - w - 12 ||
        top < 56 ||
        top > innerHeight - 18 ||
        rects.some(
          (r) => left + w > r.left && left - w < r.right && top + 14 > r.top && top - 42 < r.bottom,
        ) ||
        used.some(([u, t, prev]) => Math.abs(u - left) < prev + w && Math.abs(t - top) < 44)
      b.style.visibility = hide ? 'hidden' : 'visible'
      if (hide) continue
      used.push([left, top, w])
      b.style.left = left + 'px'
      b.style.top = top + 'px'
    }
  }
  const ray = new THREE.Raycaster()
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  function pick(x: number, y: number) {
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), guide.camera)
    let p: Place | undefined,
      nearest = Infinity
    for (const b of buildings) {
      const plane = new THREE.Plane(ground.normal, -b.height)
      if (!ray.ray.intersectPlane(plane, v)) continue
      const d = guide.camera.position.distanceTo(v)
      if (d < nearest && contains(b.ring, v.x, v.z) && !(b.hole && contains(b.hole, v.x, v.z))) {
        nearest = d
        p = places.find((place) => place.id === b.placeId)
      }
    }
    if (!p && ray.ray.intersectPlane(ground, v))
      for (const place of places) {
        // Minghu and the bridge share the lake. Resolve the nearest point
        // so a click on the bridge doesn't always select the first label.
        const distance = Math.hypot(v.x - siteOf(place).x, v.z - siteOf(place).z)
        if (distance < 29 && distance < nearest) {
          p = place
          nearest = distance
        }
      }
    if (p) {
      select(p)
      show('detail')
    }
  }
  function showHints() {
    $('.hints').innerHTML = guide.inspecting
      ? '<span>拖动环看</span><span>滚轮缩放</span><span>右键平移</span><span><kbd>R</kbd> 全校鸟瞰</span>'
      : guide.bird
        ? '<span>拖动旋转</span><span>滚轮缩放</span><span>右键平移</span><span>点击地标查看</span>'
        : `<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> ${commands.riding && !guide.flying ? '骑行' : '移动'}</span>
      <span>${locked ? '<kbd>Esc</kbd> 释放鼠标' : icon(Mouse) + '点击自由环视'}</span>
      ${
        guide.flying
          ? '<span><kbd>空格/E</kbd> ↑ <kbd>Ctrl/Q</kbd> ↓</span><span><kbd>Shift</kbd> 加速</span><span><kbd>V</kbd> 返回</span>'
          : (commands.riding
              ? '<span><kbd>Shift</kbd> 加速</span><span><kbd>B</kbd> 下车</span>'
              : '<span><kbd>Shift</kbd> 奔跑</span><span><kbd>空格</kbd> 跳跃</span><span><kbd>B</kbd> 骑车</span>') +
            '<span><kbd>Tab</kbd> 切换视角</span>'
      }`
  }
  function lockChanged(next: boolean) {
    locked = next
    showHints()
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
      if (e.code === 'Escape') {
        close()
        guide.stopTour()
        root.classList.remove('immersive')
        return
      }
      if (panel) {
        if (e.key === 'Enter' && (e.target === query || e.target === filter)) {
          e.preventDefault()
          $<HTMLElement>('#' + panel + '-panel .row:not(:disabled)')?.click()
        }
        if (e.code === 'KeyM' && panel === 'map' && e.target !== filter) close()
        return
      }
      if (e.code === 'KeyH') {
        immersive()
        return
      }
      if (e.code === 'KeyR') reset()
      if (e.code === 'KeyF') level()
      if (e.code === 'KeyO') inspect()
      if (e.code === 'KeyB') ride()
      if (e.code === 'KeyV') changeMode(guide.flying ? guide.returnMode : 'fly')
      if (e.code === 'Tab') {
        e.preventDefault()
        changeMode(guide.mode === 'first' ? 'third' : 'first')
      }
      if (e.code === 'KeyM' || e.code === 'Slash') {
        e.preventDefault()
        root.classList.remove('immersive')
        show(e.code === 'KeyM' ? 'map' : 'search')
      }
    },
    { signal },
  )
  select(startPlace)
  const fade = $('#fade')
  const upright = $('#upright')
  const angles = $('#angles')
  const shots = Array.from({ length: 4 }, (_, i) => {
    const button = document.createElement('button')
    onTap(button, () => {
      if (!guide.inspecting) return
      close()
      commands.suspend()
      guide.inspect(guide.current, i)
    })
    angles.append(button)
    return button
  })
  let framed: Place | undefined,
    angleIndex = -1
  function updateAngles(p?: Place) {
    if (framed !== p) {
      framed = p
      angleIndex = -1
      const names = p ? anglesOf(p) : []
      angles.hidden = !names.length
      if (p)
        names.forEach((name, i) => {
          shots[i].textContent = name
          shots[i].title = exterior(p, i).note
        })
    }
    if (p && angleIndex !== guide.angleIndex) {
      angleIndex = guide.angleIndex
      for (const [i, el] of shots.entries()) el.setAttribute('aria-pressed', String(i === angleIndex))
    }
  }
  // Space belongs to the walker. A button that was clicked gives the focus back to the scene,
  // one that was pressed with the keyboard keeps it.
  root.addEventListener(
    'click',
    (e) => {
      if (e.detail && !panel) document.getElementById('view')?.focus({ preventScroll: true })
    },
    { signal },
  )
  const altitude = $('#altitude')
  const ridden = $('#ride')
  let lastRide = false
  return {
    joystick: $('#joystick'),
    rise: $('#rise'),
    sink: $('#sink'),
    leap: $('#leap'),
    lockChanged,
    notify,
    loading,
    clearResetNotice,
    pick,
    isOpen: () => !!panel,
    update() {
      const { mode, current, touring, walker } = guide
      if (current !== lastPlace || (guide.inspecting && !panel && selected !== current)) {
        lastPlace = current
        select(current)
      }
      updateAngles(guide.inspecting && !touring ? current : undefined)
      const view = guide.inspecting ? 'inspection' : mode
      if (lastMode !== view) {
        root.toggleAttribute('data-inspecting', guide.inspecting)
        $('#inspect-mode').setAttribute('aria-pressed', String(guide.inspecting))
        $('#inspect-mode span').textContent = guide.inspecting ? '重新取景' : '环看外观'
        root.dataset.view = mode
        $('#mode').innerHTML =
          icon(guide.inspecting ? Orbit : modeIcon[mode]) +
          '<span>' +
          (guide.inspecting ? '环看外观' : modeName[mode]) +
          '</span>' +
          icon(ChevronDown)
        for (const b of all('[data-mode]'))
          b.setAttribute('aria-pressed', String(!guide.inspecting && b.dataset.mode === mode))
        showHints()
        lastMode = view
      }
      const { riding } = commands
      if (lastRide !== riding) {
        root.toggleAttribute('data-riding', riding)
        ridden.setAttribute('aria-pressed', String(riding))
        showHints()
        lastRide = riding
      }
      if (touring !== lastTour) {
        $('.switcher').hidden = touring
        $('.tour-card').hidden = !touring
        $('.hints').hidden = touring
        setIcon($('#tour'), touring ? '结束自动漫游' : '自动漫游', touring ? Square : Play)
        $('#tour').setAttribute('aria-pressed', String(touring))
        lastTour = touring
      }
      if (touring) {
        $('.tour-card strong').textContent = current.title
        $('.tour-card i').style.width = (guide.tourTime / tourDuration) * 100 + '%'
      }
      const levelHidden = !guide.needsLevel || touring || guide.moving
      if (upright.hidden !== levelHidden) upright.hidden = levelHidden
      if (guide.bird && !guide.inspecting && !panel) drawLabels()
      if (guide.moving || detached) {
        fade.style.opacity = String(guide.fade)
        detached = guide.moving
      }
      const position = guide.flying ? guide.camera.position : walker.position
      if (guide.flying) {
        const meters = position.y < 10 ? position.y.toFixed(1) : Math.round(position.y)
        const label = position.y < 1000 ? meters + ' m' : (position.y / 1000).toFixed(1) + ' km'
        if (altitude.textContent !== label) altitude.textContent = label
      }
      const pin = guide.focusPoint
      map.update(pin.x, pin.z, guide.yaw, panel === 'map')
    },
    dispose() {
      events.abort()
      audio.dispose()
      clearTimeout(timeout)
      root.replaceChildren()
    },
  }
}
