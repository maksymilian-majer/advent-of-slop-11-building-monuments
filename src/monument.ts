import * as T from 'three'
import type { TerrainState } from './terrain'

const { sin, cos, pow, max, abs } = Math
const { smoothstep, lerp } = T.MathUtils

// Reproducible grain, fractures and snow for the still and animated views.
function noise(x: number, y: number) {
  function hash(x: number, y: number) {
    const n = Math.imul(x, 374761393) + Math.imul(y, 668265263)
    return (Math.imul(n ^ (n >>> 13), 1274126177) >>> 0) / 2147483648 - 1
  }
  const i = Math.floor(x),
    j = Math.floor(y)
  const u = smoothstep(x - i, 0, 1),
    v = smoothstep(y - j, 0, 1)
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v)
}

function surface(width: number, height: number, sample: (x: number, y: number) => number) {
  const data = new Uint8Array(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    const value = T.MathUtils.clamp(255 * sample(i % width, Math.floor(i / width)), 0, 255)
    data.fill(value, i * 4, i * 4 + 3)
    data[i * 4 + 3] = 255
  }
  const texture = new T.DataTexture(data, width, height, T.RGBAFormat)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = texture.needsUpdate = true
  return texture
}

function ski() {
  const group = new T.Group()
  const grain = surface(128, 512, (x, y) => {
    const u = x + noise(x / 30, y / 120) * 5
    return 0.58 + noise(u / 8, y / 100) * 0.18 + noise(u / 1.8, y / 26) * 0.23 + noise(x, y) * 0.07
  })
  const wood = new T.MeshStandardMaterial({
    color: 0xca7130,
    map: grain,
    bumpMap: grain,
    bumpScale: 0.14,
    roughness: 0.5,
  })
  const steel = new T.MeshStandardMaterial({ color: 0xaa9e91, metalness: 0.34, roughness: 0.38 })
  const leather = new T.MeshStandardMaterial({ color: 0x5c2d18, roughness: 0.86 })
  const brass = new T.MeshStandardMaterial({ color: 0xbd8848, metalness: 0.35, roughness: 0.4 })
  const dark = new T.MeshStandardMaterial({ color: 0x261815 })
  const vertices: number[] = [],
    indices: number[] = [],
    uvs: number[] = []
  // Cross section from the running surface up to the cambered ash face.
  const profile = [
    [-1, -1],
    [1, -1],
    [1, 0.68],
    [0.86, 1],
    [0, 1.12],
    [-0.86, 1],
    [-1, 0.68],
  ] as const
  for (let i = 0; i <= 112; i++) {
    const y = i * 2 - 24
    const tip = max(0, (y - 164) / 36)
    const w = (5.3 + 0.95 * pow((y - 86) / 100, 2) + 0.55 * tip) * (0.99 - 0.92 * pow(tip, 6))
    const z = tip * tip * 18 - sin((y / 168) * Math.PI) * 2.1
    const thickness = 1.1 + 0.83 * Math.exp(-pow((y - 86) / 40, 2)) - 0.56 * tip
    for (const [j, [side, h]] of profile.entries()) {
      vertices.push(side * w, y - h * tip * thickness, z + h * thickness)
      uvs.push((side + 1) * 0.49 + 0.01, i / 112)
      if (i === 112) continue
      const a = i * profile.length + j,
        b = i * profile.length + ((j + 1) % profile.length)
      indices.push(a, a + profile.length, b, b, a + profile.length, b + profile.length)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  group.add(new T.Mesh(geometry, wood))

  function block(mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const piece = new T.Mesh(new T.BoxGeometry(w, h, d), mat)
    piece.position.set(x, y, z)
    group.add(piece)
    return piece
  }
  function loop(mat: T.Material, points: number[][], radius: number) {
    const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
    group.add(new T.Mesh(new T.TubeGeometry(path, 28, radius, 7), mat))
  }
  for (const y of [65, 96]) block(dark, 0, y, 0.5, 9, 10, 1.6)
  block(steel, 0, 96, 1.5, 12, 8, 0.8)
  for (const sign of [-1, 1]) {
    const x = sign * 5.7
    block(steel, x, 96, 4, 1, 7, 6).rotation.y = sign * 0.11
    block(brass, x, 96, 6.8, 1.6, 6, 0.9)
    loop(
      steel,
      [
        [x, 96, 5],
        [x * 1.35, 86, 4],
        [x * 1.1, 69, 2.4],
        [x * 0.65, 57, 4],
        [0, 56, 4.5],
      ],
      0.44,
    )
    for (const y of [64, 95, 98]) {
      const pin = new T.Mesh(new T.SphereGeometry(0.7, 8, 6), brass)
      pin.position.set(sign * 3, y, y === 64 ? 1.32 : 1.9)
      group.add(pin)
    }
  }
  block(leather, 0, 57, 4.3, 7, 4, 1.5)
  for (let i = 0; i < 5; i++) {
    loop(
      leather,
      [
        [-6.3, 94 + i, 6],
        [-4.8, 91 + i, 11],
        [2, 90 + i, 12],
        [6.3, 94 + i, 6],
      ],
      0.64,
    )
  }
  block(brass, 2, 92, 12, 3, 6, 1)
  for (const y of [147, 149, 151]) block(leather, 0, y, -0.55, 12.4, 1.94, 3.8)
  block(brass, 1, 150, 1.55, 2.9, 4.3, 0.6)
  return group
}

function flag() {
  const cols = 68,
    rows = 32
  const geometry = new T.PlaneGeometry(1, 1, cols, rows)
  const cloth = surface(256, 128, (x, y) => 0.5 + noise(x, y) * 0.24 + ((x + y) % 2) * 0.13)
  const materials = [0xfff6df, 0xe20723].map(
    (color) =>
      new T.MeshStandardMaterial({
        color,
        vertexColors: true,
        side: T.DoubleSide,
        roughness: 0.95,
        bumpMap: cloth,
        bumpScale: 0.14,
        emissive: color,
        emissiveIntensity: 0.23,
      }),
  )
  const colors = new T.BufferAttribute(new Float32Array((cols + 1) * (rows + 1) * 3), 3)
  for (let i = 0; i < colors.count; i++) {
    const x = i % (cols + 1),
      y = Math.floor(i / (cols + 1))
    const edge = x === 1 || x === cols - 1 || y === 1 || y === rows - 1
    const dye = 0.94 + 0.055 * noise(x, y) + 0.055 * noise(x / 7, y / 4) - (edge ? 0.13 : 0)
    colors.setXYZ(i, dye, dye, dye)
  }
  geometry.setAttribute('color', colors)
  const half = cols * rows * 3
  geometry.addGroup(0, half, 0)
  geometry.addGroup(half, half, 1)
  const mesh = new T.Mesh(geometry, materials)
  const pos = geometry.getAttribute('position')
  function blow(time: number) {
    const t = time * 2.7
    for (let i = 0; i < pos.count; i++) {
      const u = (i % (cols + 1)) / cols,
        v = Math.floor(i / (cols + 1)) / rows
      const phase = 12 * u - t + 0.7 * sin(5 * u - t * 0.6) + v * 0.85
      const folds = sin(phase) * 7 + sin(phase * 1.89 + v * 3) * 2.45 + sin(phase * 3.1 - v * 4) * 0.69
      const sag = 7 * sin(u * Math.PI) + u * (2 + 3 * sin(t * 0.4))
      pos.setXYZ(
        i,
        98 * u + u * 2 * sin(phase + v * 2) - v * 4.2,
        -62 * v - sag + u * (4 * sin(phase * 0.75) + 1.2 * sin(phase * 1.7 + v)),
        (1.3 + folds) * Math.sqrt(u) +
          u * 4 * sin(t * 0.6 + v * 2) +
          2 * sin(11 * v + 2 * u) * Math.exp(-u * 3) +
          v * 2,
      )
    }
    pos.needsUpdate = true
    geometry.computeVertexNormals()
  }
  return { mesh, blow }
}

function ridge() {
  const geo = new T.PlaneGeometry(1, 1, 310, 118)
  const pos = geo.getAttribute('position')
  const color = new T.BufferAttribute(new Float32Array(pos.count * 3), 3)
  const uv = geo.getAttribute('uv')
  const stone = surface(
    256,
    256,
    (x, y) => 0.5 + 0.25 * noise(x, y) + 0.18 * noise(x / 4, y / 3) + 0.12 * noise(x / 20, y / 8),
  )
  for (let i = 0; i < pos.count; i++) {
    const lateral = pos.getX(i) * 650
    const x = lateral + Math.sign(lateral) * max(0, abs(lateral) - 250) * 5
    const depth = 42 - pos.getY(i) * 242
    const z = depth + max(0, depth - 110) * 5
    const a = x - z * 0.37,
      b = z + x * 0.14
    const granite =
      31 * noise(a / 61, b / 40) +
      15 * noise(a / 25, b / 23) +
      6 * noise(a / 12, b / 9) +
      3 * noise(a / 5, b / 4) +
      1.4 * noise(a / 2, b / 2)
    const cap = smoothstep(Math.hypot(x, z), 8, 71)
    const y =
      -3 +
      cap * (granite - abs(x) * 0.37 - abs(z) * 0.52) -
      max(abs(x) - 320, 0) * 1.8 -
      max(z - 36, 0) * 1.8 +
      noise(x / 15, z / 13) * 3
    pos.setXYZ(i, x, y, z)
    uv.setXY(i, x / 80, (y * 0.6 - z) / 80)
  }
  geo.computeVertexNormals()
  const normals = geo.getAttribute('normal')
  const rock = new T.Color(0x474852),
    snow = new T.Color(0xb9ccdd),
    c = new T.Color()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const drift = noise(x / 20, z / 14) * 0.23 + noise(x / 3, z / 4) * 0.11
    const cover = smoothstep(normals.getY(i) + drift + 0.0025 * y, 0.45, 0.73)
    const ao = 1 - 0.78 * smoothstep(-y, 13, 91) - 0.32 * Math.exp(-((x * x + z * z) / 480))
    c.copy(rock)
      .lerp(snow, cover)
      .multiplyScalar(ao * (0.8 + noise(x / 9, z / 10) * 0.21))
    color.setXYZ(i, c.r, c.g, c.b)
  }
  geo.setAttribute('color', color)
  return new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, bumpMap: stone, bumpScale: 0.87, roughness: 0.95 }),
  )
}

export function createMonument() {
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 2200)
  camera.position.set(0, 0, 1200)
  const sun = new T.DirectionalLight(0xffbf78, 4.35)
  sun.position.set(8, 3, 2)
  const rim = new T.DirectionalLight(0xffcf96, 4.6)
  rim.position.set(4, 4, -7)
  const monument = new T.Group()
  scene.add(monument, sun, rim, new T.HemisphereLight(0xb2cfff, 0x596a97, 1.83))
  const left = ski(),
    right = left.clone()
  left.position.set(-12, 0, 2)
  left.rotation.set(-0.03, -0.57, 0.141, 'ZXY')
  right.position.set(9, -6, -2)
  right.rotation.set(0.008, 0.2, -0.067, 'ZXY')
  const banner = flag()
  banner.mesh.position.set(23, 151, -4)
  monument.add(left, right, banner.mesh, ridge())

  return {
    render(renderer: T.WebGLRenderer, { uplift, yaw, pitch, zoom, time }: TerrainState) {
      const reveal =
        smoothstep(uplift, 0.65, 0.99) * (1 - smoothstep(pitch, 0, 0.54)) * (1 - smoothstep(zoom, 0, 0.73))
      if (reveal === 0) return
      const { width, height } = renderer.domElement
      const aspect = width / height
      const wide = smoothstep(aspect, 0.54, 1.32)
      const scale = Math.min(lerp(0.285, 0.415, wide), aspect * 0.472)
      const halfHeight = 100 / scale,
        halfWidth = halfHeight * aspect
      camera.left = -halfWidth
      camera.right = halfWidth
      camera.top = halfHeight
      camera.bottom = -halfHeight
      camera.updateProjectionMatrix()
      const center = (lerp(0.36, 0.587, wide) + yaw * 0.32) * halfWidth
      // Keep the free edge of the flag in frame as the camera turns.
      monument.position.set(
        Math.min(center, halfWidth - 132),
        (lerp(-0.19, -0.67, wide) - (1 - reveal) * 1.65) * halfHeight,
        0,
      )
      monument.rotation.set(0.185 + pitch * 0.45, yaw * 0.49, 0, 'YXZ')
      banner.blow(time)
      const autoClear = renderer.autoClear
      renderer.autoClear = false
      renderer.clearDepth()
      renderer.render(scene, camera)
      renderer.autoClear = autoClear
    },
  }
}
