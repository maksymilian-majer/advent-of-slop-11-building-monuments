import { english, onLanguageChange } from './language'
import { createTerrain, type TerrainState } from './terrain'
import { createWind } from './sound'

const canvas = document.querySelector('canvas')!
const story = document.querySelector('dialog')!
const sound = document.querySelector<HTMLButtonElement>('#sound')!
const play = document.querySelector<HTMLButtonElement>('#play')!
const range = document.querySelector<HTMLInputElement>('#uplift')!
const percent = document.querySelector('#percent')!
const zoomIn = document.querySelector<HTMLButtonElement>('#in')!
const zoomOut = document.querySelector<HTMLButtonElement>('#out')!
const status = document.querySelector('#status')!
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const state: TerrainState = { uplift: 1, yaw: 0, pitch: 0, zoom: 0, time: 0 }
let wind: ReturnType<typeof createWind> | undefined
let playing = false

function soundLabel() {
  const muted = sound.ariaPressed !== 'true'
  sound.ariaLabel = english ? 'Sound' : 'Dźwięk'
  sound.title = english
    ? (muted ? 'Enable sound' : 'Mute sound')
    : (muted ? 'Włącz dźwięk' : 'Wyłącz dźwięk')
}

function playLabel() {
  const raise = english ? 'Raise the Tatras' : 'Wypiętrz Tatry'
  const text = play.querySelector('span')!
  if (playing) {
    play.dataset.mode = 'pause'
    text.textContent = english ? 'Pause' : 'Wstrzymaj'
  } else if (state.uplift < 1) {
    play.dataset.mode = 'resume'
    text.textContent = reduce.matches ? raise : (english ? 'Resume' : 'Wznów')
  } else if (reduce.matches || !range.parentElement!.hidden) {
    play.dataset.mode = 'again'
    text.textContent = reduce.matches
      ? (english ? 'Flatten terrain' : 'Spłaszcz teren')
      : (english ? 'Replay' : 'Powtórz')
  } else {
    delete play.dataset.mode
    text.textContent = raise
  }
}

function showStatus() {
  const image = document.querySelector<HTMLImageElement>('#poster')
  if (image) {
    image.alt = english ? 'Skis and the Polish flag against the backdrop of Giewont' : 'Narty i biało-czerwona flaga na tle Giewontu'
    status.textContent = english ? 'Still image · 3D model unavailable' : 'Widok statyczny · model 3D jest niedostępny'
  } else if (sound.disabled) {
    status.textContent = english ? 'Sound is unavailable in this browser.' : 'Dźwięk jest niedostępny w tej przeglądarce.'
  }
}

onLanguageChange(() => {
  soundLabel()
  playLabel()
  showStatus()
})

document.querySelector('#story')!.addEventListener('click', () => {
  story.showModal()
  story.scrollTop = 0
  wind?.moving(false)
})
story.addEventListener('click', event => {
  if (event.clientX < story.getBoundingClientRect().left) story.close()
})
story.addEventListener('close', () => wind?.moving(playing))

sound.addEventListener('click', async () => {
  const on = sound.ariaPressed !== 'true'
  try {
    wind ??= createWind()
    await wind.enable(on)
    wind.moving(playing)
    sound.ariaPressed = String(on)
    soundLabel()
  } catch {
    sound.disabled = true
    showStatus()
  }
})

const limit = (value: number, min = 0) => Math.max(min, Math.min(1, value))

async function start() {
  const scene = await createTerrain(canvas)
  scene.resize()
  scene.render(state)
  play.disabled = false

  let dirty = false
  let progress = 1
  const duration = 7.5
  const view = { yaw: 0, pitch: 0, zoom: 0 }

  function move(yaw: number, pitch: number, zoom: number) {
    view.yaw = limit(yaw, -1)
    view.pitch = limit(pitch)
    view.zoom = limit(zoom)
    zoomIn.disabled = view.zoom === 1
    zoomOut.disabled = view.zoom === 0
    dirty = true
  }
  const reset = () => move(0, 0, 0)
  const zoomBy = (amount: number) => move(view.yaw, view.pitch, view.zoom + amount)
  reset()
  document.querySelector('#reset')!.addEventListener('click', reset)
  zoomIn.addEventListener('click', () => zoomBy(.25))
  zoomOut.addEventListener('click', () => zoomBy(-.25))

  const pointers = new Map<number, PointerEvent>()
  canvas.addEventListener('pointerdown', event => {
    canvas.setPointerCapture(event.pointerId)
    pointers.set(event.pointerId, event)
  })
  canvas.addEventListener('lostpointercapture', event => pointers.delete(event.pointerId))
  canvas.addEventListener('pointermove', event => {
    const prev = pointers.get(event.pointerId)
    if (!prev) return
    pointers.set(event.pointerId, event)
    const other = [...pointers.values()].find(p => p !== event)
    if (other) {
      const distance = (p: PointerEvent) => Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY)
      zoomBy((distance(event) - distance(prev)) / 230)
    } else {
      move(
        view.yaw + (event.clientX - prev.clientX) * 2.5 / canvas.clientWidth,
        view.pitch + (prev.clientY - event.clientY) * 2 / canvas.clientHeight,
        view.zoom,
      )
    }
  })
  canvas.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey) return
    event.preventDefault()
    zoomBy(-event.deltaY * (event.deltaMode ? .06 : .0018))
  }, { passive: false })

  canvas.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    switch (event.key) {
      case 'ArrowLeft': move(view.yaw - .1, view.pitch, view.zoom); break
      case 'ArrowRight': move(view.yaw + .1, view.pitch, view.zoom); break
      case 'ArrowUp': move(view.yaw, view.pitch + .1, view.zoom); break
      case 'ArrowDown': move(view.yaw, view.pitch - .1, view.zoom); break
      case '+': case '=': zoomBy(.25); break
      case '-': zoomBy(-.25); break
      case 'Home': reset(); break
      default: return
    }
    event.preventDefault()
  })

  function updateHeight(value: number) {
    state.uplift = value
    const text = Math.round(value * 100) + '%'
    range.valueAsNumber = Math.round(value * 100)
    range.style.setProperty('--value', text)
    range.setAttribute('aria-valuetext', text)
    percent.textContent = text
    dirty = true
  }
  function playback(run: boolean) {
    playing = run
    wind?.moving(run)
    playLabel()
  }
  playLabel()
  play.addEventListener('click', () => {
    document.querySelector('#hint')!.setAttribute('hidden', '')
    document.querySelector('#elevation')!.removeAttribute('hidden')
    if (reduce.matches) {
      progress = state.uplift === 1 ? 0 : 1
      updateHeight(progress)
      playback(false)
      return
    }
    if (state.uplift === 1 && !playing) {
      reset()
      progress = -1
    }
    playback(!playing)
  })
  range.addEventListener('input', () => {
    updateHeight(range.valueAsNumber / 100)
    progress = Math.acos(1 - 2 * state.uplift) / Math.PI
    playback(false)
  })
  reduce.addEventListener('change', () => playback(false))

  const observer = new ResizeObserver(() => {
    scene.resize()
    dirty = true
  })
  observer.observe(canvas)
  let last = performance.now()
  function frame(now: number) {
    if (!canvas.isConnected) return
    requestAnimationFrame(frame)
    if (story.open || document.hidden) { last = now; return }
    const dt = Math.min((now - last) / 1000, .25)
    if (!dirty && !playing && (reduce.matches || dt < .033)) return
    last = now
    if (!reduce.matches) state.time += dt
    if (playing) {
      // One second to descend, then a slow rise with a soft landing at the summit.
      progress = progress < 0 ? Math.min(0, progress + dt) : Math.min(1, progress + dt / duration)
      updateHeight((1 - Math.cos(progress * Math.PI)) / 2)
      if (progress === 1) playback(false)
    }
    const ease = reduce.matches ? 1 : 1 - Math.exp(-dt * 14)
    for (const axis of ['pitch', 'yaw', 'zoom'] as const) {
      state[axis] += (view[axis] - state[axis]) * ease
    }
    scene.render(state)
    dirty = false
  }
  requestAnimationFrame(frame)
}

function poster() {
  if (!canvas.isConnected) return
  const image = new Image()
  image.id = 'poster'
  const mobile = matchMedia('(orientation: portrait)')
  const load = () => { image.src = mobile.matches ? './pomnik-mobile.webp' : './pomnik.webp' }
  mobile.addEventListener('change', load)
  load()
  canvas.replaceWith(image)
  play.hidden = true
  wind?.moving(false)
  playing = false
  document.querySelector('.interaction')!.setAttribute('hidden', '')
  document.querySelector('.view')!.setAttribute('hidden', '')
  showStatus()
}
canvas.addEventListener('webglcontextlost', poster)
start().catch(poster)
