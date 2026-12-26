import { createElement, Minus, Plus, Wind, X, type IconNode } from 'lucide'
import type { Ambience } from '../audio/ambience'
import './volume.css'

const icon = (node: IconNode) => createElement(node, { 'stroke-width': 1.8, 'aria-hidden': 'true' }).outerHTML
export const volumeButton = (id: string) =>
  `<button id="${id}" class="glass ambient-button" aria-label="调节环境音量" title="调节环境音量" aria-expanded="false" aria-controls="ambient-menu">${icon(Wind)}<span data-ambient-value></span></button>`

// One control shared between the tour, the settings sheet and the close-up.
// The popover lives outside both HUDs so a change of view can't duplicate it.
export function bindVolume(audio: Ambience, master: HTMLElement, signal: AbortSignal, hasCats: boolean) {
  const menu = document.createElement('section')
  menu.id = 'ambient-menu'
  menu.setAttribute('aria-label','环境音量')
  menu.hidden = true
  menu.innerHTML = `
    <div class="vol-heading"><label for="ambient-dial">${icon(Wind)}环境音量</label>
      <output for="ambient-dial" data-ambient-value></output>
      <button id="ambient-close" aria-label="关闭音量调节">${icon(X)}</button>
    </div>
    <div class="vol-controls">
      <button id="ambient-down" aria-label="调低环境音量">${icon(Minus)}</button>
      <input id="ambient-dial" aria-label="环境音量" type="range" min="0" max="100" step="1">
      <button id="ambient-up" aria-label="调高环境音量">${icon(Plus)}</button>
    </div>
    <div class="vol-note"><span>${hasCats?'只调风声和钟声':'风声和钟声'}</span>
      <button id="ambient-on" hidden>开启声音</button>
    </div>`
  document.body.appendChild(menu)
  const dial = menu.querySelector<HTMLInputElement>('#ambient-dial')!
  const setting = document.querySelector<HTMLInputElement>('#ambient-level')!
  const start = menu.querySelector<HTMLButtonElement>('#ambient-on')!
  const down = menu.querySelector<HTMLButtonElement>('#ambient-down')!
  const up = menu.querySelector<HTMLButtonElement>('#ambient-up')!
  let anchor: HTMLElement | undefined

  const sync = () => {
    const pct = audio.level + '%'
    setting.value = dial.value = String(audio.level)
    for (const target of [setting, dial]) target.setAttribute('aria-valuetext', pct)
    document.querySelectorAll('[data-ambient-value]').forEach(n => { n.textContent = pct })
    document.querySelectorAll('.ambient-button').forEach(b => {
      b.setAttribute('title', '调节环境音量 · ' + pct)
      b.setAttribute('aria-label', '调节环境音量，当前' + pct)
    })
    down.disabled = audio.level === 0
    up.disabled = audio.level === 100
    start.hidden = master.getAttribute('aria-pressed') === 'true'
  }
  const set = (value:number) => { audio.setLevel(value); sync() }
  dial.oninput = setting.oninput = e => set((e.target as HTMLInputElement).valueAsNumber)
  down.onclick = () => set(audio.level - 5)
  up.onclick = () => set(audio.level + 5)
  start.onclick = () => master.click()
  const close = (focus = false) => {
    if (!anchor) return
    menu.hidden = true
    anchor.setAttribute('aria-expanded','false')
    if (focus) anchor.focus({ preventScroll:true })
    anchor = undefined
  }
  menu.querySelector<HTMLButtonElement>('#ambient-close')!.onclick = () => close(true)
  document.addEventListener('click', e => {
    const trigger = (e.target as Element).closest<HTMLElement>('.ambient-button')
    if (!trigger) return
    if (anchor === trigger) { close(true); return }
    close()
    anchor = trigger
    sync()
    trigger.setAttribute('aria-expanded','true')
    menu.hidden = false
    const r = trigger.getBoundingClientRect()
    const margin = 10
    const w = menu.offsetWidth, h = menu.offsetHeight
    const x = Math.min(innerWidth-w-margin,r.right-w+48)
    const y = r.top>h+margin*2 ? r.top-h-margin : Math.min(innerHeight-h-margin,r.bottom+margin)
    menu.style.left = Math.max(margin,x) + 'px'
    menu.style.top = Math.max(margin,y) + 'px'
    if (e.detail === 0) dial.focus({ preventScroll:true })
  },{signal})
  document.addEventListener('pointerdown', e => {
    if (anchor && !menu.contains(e.target as Node) && !anchor.contains(e.target as Node)) close()
  },{capture:true,signal})
  window.addEventListener('keydown',e=>{
    if (!anchor) return
    if (e.key==='Escape') {
      e.preventDefault()
      e.stopImmediatePropagation()
      close(true)
    } else if (menu.contains(e.target as Node)) {
      e.stopImmediatePropagation()
    } else if (!['Tab','Shift'].includes(e.key)) close()
  },{capture:true,signal})
  for(const event of ['resize','hashchange','blur']) window.addEventListener(event,()=>close(),{signal})
  document.addEventListener('visibilitychange',()=>close(),{signal})
  signal.addEventListener('abort',()=>menu.remove(),{once:true})
  // The cat controls mount immediately after the main HUD in the same task.
  queueMicrotask(sync)
  return {sync,close}
}
