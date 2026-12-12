import * as THREE from 'three'
import { createMonument } from './monument'
import { atmosphere, mountain } from './terrain/light'

export type TerrainState = { uplift: number; yaw: number; pitch: number; zoom: number; time: number }
export type Terrain = { resize(): void; render(state: TerrainState): void }

// Coordinates in metres relative to Wielki Giewont. Looking south, west is on the right.
// The cubic spacing preserves the most detail along the central ridge.
function relief(samples: Uint16Array, stride = 1) {
  const width = 433, height = 313
  if (samples.length !== width * height) throw new Error('Niepełne dane wysokościowe Giewontu')
  const mesh = new THREE.PlaneGeometry(2, 2, (width - 1)/stride, (height - 1)/stride)
  const points = mesh.getAttribute('position')
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getY(i)
    const index = Math.round((1-z)*(height-1)/2)*width + Math.round((1+x)*(width-1)/2)
    points.setXYZ(i, -900*x - 2280*x**3, samples[index]! / 20, 520*z + 1800*z**3)
  }
  mesh.computeVertexNormals()
  return mesh
}

function summitCross() {
  const cross = new THREE.Group()
  const iron = new THREE.MeshBasicMaterial({ color: 0x18202c, toneMapped: false })
  function beam(x: number, y: number, w: number, h: number, angle = 0) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w,h,2), iron)
    bar.position.set(x,y,0)
    bar.rotation.z = angle
    cross.add(bar)
  }
  for (const sign of [-1,1]) {
    beam(sign*1.35, 12, 1, 44)
    beam(0, 21+sign*1.35, 19, 1)
  }
  for (let i=0; i<10; i++) beam(0,i*3.5,0.78,4.4,i%2 === 0 ? 0.66 : -0.66)
  return cross
}

export async function createTerrain(canvas: HTMLCanvasElement): Promise<Terrain> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  renderer.outputColorSpace = THREE.SRGBColorSpace
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(26, 1, 8, 12000)
  const loader = new THREE.TextureLoader()
  const [data, chart, wind, stone] = await Promise.all([
    fetch('./terrain/giewont.bin').then(r=>r.arrayBuffer()),
    loader.loadAsync('./terrain/swit.webp'),
    loader.loadAsync('./terrain/wiatr.webp'),
    loader.loadAsync('./terrain/skala.webp'),
  ])
  stone.wrapS = stone.wrapT = wind.wrapS = wind.wrapT = THREE.RepeatWrapping
  chart.anisotropy = 4
  const uniforms = {
    wind: { value: wind }, chart: { value: chart }, stone: { value: stone },
    viewport: { value: new THREE.Vector2() }, time: { value: 0 },
    progress: { value: 1 }, yaw: { value: 0 }, aerial: { value: 0 },
  }
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    uniforms, ...atmosphere, depthWrite: false,
  }))
  sky.frustumCulled = false
  sky.renderOrder = 1
  const samples = new Uint16Array(data)
  const detail = relief(samples)
  let preview: THREE.PlaneGeometry | undefined
  const ridges = new THREE.Mesh(detail, new THREE.ShaderMaterial({ uniforms, ...mountain }))
  const cross = summitCross()
  scene.add(sky, ridges, cross)
  const monument = createMonument()
  // Keep the full-resolution summit at rest, even with a software WebGL driver.
  let previous: TerrainState | undefined
  let slowFrames = 0
  // Once a slow device settles, reuse the landscape and animate only the flag.
  const still = new THREE.Mesh(sky.geometry, new THREE.ShaderMaterial({
    uniforms: { frame: { value: null } },
    vertexShader: `void main(){ gl_Position = vec4(position.xy,0.,1.); }`,
    fragmentShader: `uniform sampler2D frame;
      void main(){ gl_FragColor = texelFetch(frame,ivec2(gl_FragCoord.xy),0); }`,
  }))
  still.frustumCulled = false
  let cached: THREE.FramebufferTexture | undefined
  function resize(moving: boolean) {
    cached?.dispose()
    cached = undefined
    ridges.geometry = moving ? (preview ??= relief(samples, 2)) : detail
    const w = canvas.clientWidth, h = canvas.clientHeight
    const budget = moving ? 420000 : 3200000
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, Math.sqrt(budget/(w*h))))
    renderer.setSize(w,h,false)
    renderer.getDrawingBufferSize(uniforms.viewport.value)
    camera.aspect = w/h
  }
  return {
    resize: () => resize(false),
    render(state) {
      const {time, yaw, pitch, uplift, zoom} = state
      let changed = true
      if (previous) {
        const elapsed = time - previous.time
        if (slowFrames < 3) slowFrames = elapsed > .07 ? slowFrames + 1 : 0
        const delta = Math.abs(yaw-previous.yaw) + Math.abs(pitch-previous.pitch) +
          Math.abs(zoom-previous.zoom) + Math.abs(uplift-previous.uplift)
        changed = delta > .00001
        const moving = slowFrames >= 3 && elapsed > 0 && delta > .0005
        if (moving !== (ridges.geometry === preview)) resize(moving)
      }
      previous = { ...state }
      if (!changed && cached) {
        renderer.render(still, camera)
        monument.render(renderer, state)
        return
      }
      const portrait = 1 - THREE.MathUtils.smoothstep(camera.aspect,.55,1.42)
      const explore = Math.max(pitch,zoom)
      uniforms.progress.value = uplift
      if (slowFrames < 3) uniforms.time.value = time
      uniforms.yaw.value = yaw
      uniforms.aerial.value = pitch
      const azimuth = .23 - yaw*.54
      const angle = -.168 + pitch*1.10
      const distance = (2480+portrait*680+pitch*750) * (1 - .51*zoom)
      const origin = 1170 + 724*uplift - pitch*240 - (1-uplift)*30
      camera.position.set(
        distance * Math.cos(angle) * Math.sin(azimuth),
        origin + distance * Math.sin(angle + (1-uplift)*.272),
        distance * Math.cos(angle) * Math.cos(azimuth),
      )
      camera.lookAt(0,origin,0)
      camera.fov = 26 + portrait*6
      camera.updateProjectionMatrix()
      camera.projectionMatrix.elements[8] = -(.34 - .20*portrait)*(1-explore)
      camera.projectionMatrix.elements[9] = (.53 - (.97+.08*portrait)*uplift)*(1-pitch) + .30*pitch
      cross.scale.setScalar(THREE.MathUtils.smoothstep(uplift,.93,1))
      cross.visible = uplift>.93
      cross.position.y = 1170 + uplift*724
      renderer.render(scene, camera)
      if (slowFrames >= 3 && ridges.geometry === detail) {
        cached ??= new THREE.FramebufferTexture(canvas.width, canvas.height)
        renderer.copyFramebufferToTexture(cached)
        still.material.uniforms.frame!.value = cached
      }
      monument.render(renderer,state)
    },
  }
}
