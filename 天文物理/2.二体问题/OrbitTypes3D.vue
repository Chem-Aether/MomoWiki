<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

const host = ref(null)
const hovered = ref(null)
let renderer, scene, camera, controls, observer, THREE, raycaster, earth
let orbitLines = []
let highlightMesh = null
let highlightedKey = null
let OrbitControlsClass

const orbitInfo = {
  leo: { title: '近地轨道（LEO）', detail: '通常指地表以上约 2,000 km 以下的轨道。图中青绿色轨道是倾角约 51.6° 的示意轨道；近地轨道可以倾斜，也可以位于赤道面内。' },
  meo: { title: '中地球轨道（MEO）', detail: '位于近地轨道与同步轨道之间，常用于导航卫星。蓝色圆轨道为示意。' },
  gso: { title: '地球同步轨道（GSO）', detail: '轨道周期等于一个恒星日。图中倾斜示例仍是同步轨道，但卫星相对地面会南北移动，因此不是地球静止轨道。' },
  geo: { title: '地球静止轨道（GEO）', detail: '同步轨道的特殊情形：圆轨道位于赤道面内，并顺地球自转方向运行，卫星在地面看来近似固定于同一经度。' },
  polar: { title: '极地轨道', detail: '轨道倾角接近 90°，轨道面近似经过地球南北两极。紫色轨道为近地极轨示意。' },
  sun: { title: '太阳同步轨道', detail: '一种近极地、通常略为逆行的近地轨道。地球扁率造成的升交点进动，使地方太阳时近似保持不变。' },
  heo: { title: '高椭圆轨道（HEO）', detail: '近地点较低、远地点较高的椭圆轨道。卫星在远地点附近运行较慢，可在远端区域停留较久。' },
  gto: { title: '地球同步转移轨道（GTO）', detail: '将卫星从近地轨道送往同步轨道的椭圆转移轨道，通常在近地点和远地点分别实施变轨。' },
}

function addOrbit(points, key, color, dashed = false) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points)
  const material = dashed
    ? new THREE.LineDashedMaterial({ color, dashSize: 0.16, gapSize: 0.09, transparent: true, opacity: 0.95 })
    : new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 })
  const orbit = new THREE.Line(geometry, material)
  orbit.computeLineDistances()
  orbit.userData.orbitKey = key
  orbit.userData.baseColor = color
  orbit.userData.points = points
  orbitLines.push(orbit)
  scene.add(orbit)
}

function setHighlightedOrbit(key) {
  if (key === highlightedKey) return
  highlightedKey = key
  if (highlightMesh) {
    scene.remove(highlightMesh)
    highlightMesh.geometry.dispose()
    highlightMesh.material.dispose()
    highlightMesh = null
  }
  orbitLines.forEach((orbit) => {
    orbit.material.opacity = key ? 0.14 : 0.9
    orbit.scale.setScalar(1)
  })
  if (!key) return
  const active = orbitLines.find((orbit) => orbit.userData.orbitKey === key)
  if (!active) return
  active.material.opacity = 0.75
  const curve = new THREE.CatmullRomCurve3(active.userData.points.slice(0, -1), true)
  const geometry = new THREE.TubeGeometry(curve, 360, 0.045, 8, true)
  const material = new THREE.MeshBasicMaterial({ color: '#ff2020' })
  highlightMesh = new THREE.Mesh(geometry, material)
  highlightMesh.renderOrder = 10
  scene.add(highlightMesh)
}

function transformedPoint(x, z, inclination, node) {
  return new THREE.Vector3(x, 0, z)
    .applyAxisAngle(new THREE.Vector3(1, 0, 0), inclination)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), node)
}

function addCircle(radius, key, color, inclination = 0, node = 0, dashed = false) {
  const points = Array.from({ length: 361 }, (_, k) => {
    const t = k / 360 * Math.PI * 2
    return transformedPoint(radius * Math.cos(t), radius * Math.sin(t), inclination, node)
  })
  addOrbit(points, key, color, dashed)
}

function addEllipse(a, b, key, color, inclination, node, dashed = false) {
  const c = Math.sqrt(a * a - b * b)
  const points = Array.from({ length: 361 }, (_, k) => {
    const t = k / 360 * Math.PI * 2
    // Place Earth at one focus so the visual matches a central-body orbit.
    return transformedPoint(a * Math.cos(t) - c, b * Math.sin(t), inclination, node)
  })
  addOrbit(points, key, color, dashed)
}

function onPointerMove(event) {
  if (!renderer || !camera || !raycaster || !host.value) return
  const rect = renderer.domElement.getBoundingClientRect()
  const x = event.clientX - rect.left
  const y = event.clientY - rect.top
  raycaster.params.Line.threshold = 0.075
  raycaster.setFromCamera(new THREE.Vector2((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1), camera)
  const hit = raycaster.intersectObjects([earth, ...orbitLines], false)[0]?.object
  const info = hit?.userData.orbitKey ? orbitInfo[hit.userData.orbitKey] : null
  const activeKey = hit?.userData.orbitKey || null
  setHighlightedOrbit(activeKey)
  hovered.value = info
    ? { ...info, x: Math.max(8, Math.min(x + 14, rect.width - 270)), y: Math.max(8, Math.min(y + 14, rect.height - 110)) }
    : null
  renderer.domElement.style.cursor = info ? 'help' : 'grab'
}

function onPointerLeave() {
  hovered.value = null
  setHighlightedOrbit(null)
  if (renderer) renderer.domElement.style.cursor = 'grab'
}

function init() {
  if (!host.value) return
  const width = host.value.clientWidth || 800
  const height = host.value.clientHeight || 500
  scene = new THREE.Scene()
  scene.background = new THREE.Color('#f7fafc')
  camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100)
  camera.position.set(9, 7, 10)
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
  renderer.setSize(width, height)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.domElement.addEventListener('pointermove', onPointerMove)
  renderer.domElement.addEventListener('pointerleave', onPointerLeave)
  host.value.appendChild(renderer.domElement)
  raycaster = new THREE.Raycaster()

  scene.add(new THREE.HemisphereLight(0xffffff, 0x64748b, 2.1))
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.7)
  keyLight.position.set(6, 8, 7)
  scene.add(keyLight)

  earth = new THREE.Mesh(
    new THREE.SphereGeometry(1.35, 48, 32),
    new THREE.MeshStandardMaterial({ color: '#2877b8', roughness: 0.78 }),
  )
  scene.add(earth)

  // A faint disk shows the equatorial reference plane.
  const equatorialPlane = new THREE.Mesh(
    new THREE.CircleGeometry(3.45, 96),
    new THREE.MeshBasicMaterial({ color: '#7890a5', transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false }),
  )
  equatorialPlane.rotation.x = Math.PI / 2
  equatorialPlane.position.y = -0.025
  scene.add(equatorialPlane)
  const equatorPoints = Array.from({ length: 241 }, (_, k) => {
    const t = k / 240 * Math.PI * 2
    return new THREE.Vector3(3.45 * Math.cos(t), 0, 3.45 * Math.sin(t))
  })
  const equatorEdge = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(equatorPoints),
    new THREE.LineDashedMaterial({ color: '#718096', dashSize: 0.12, gapSize: 0.09, transparent: true, opacity: 0.65 }),
  )
  equatorEdge.computeLineDistances()
  scene.add(equatorEdge)

  const guideMaterial = new THREE.LineBasicMaterial({ color: '#c8e0ef', transparent: true, opacity: 0.62 })
  for (const latitude of [-0.72, -0.38, 0, 0.38, 0.72]) {
    const y = 1.35 * latitude
    const rr = Math.sqrt(1.35 ** 2 - y ** 2)
    const points = Array.from({ length: 97 }, (_, j) => {
      const t = j / 96 * Math.PI * 2
      return new THREE.Vector3(rr * Math.cos(t), y, rr * Math.sin(t))
    })
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), guideMaterial))
  }
  for (let longitude = 0; longitude < Math.PI; longitude += Math.PI / 4) {
    const points = Array.from({ length: 65 }, (_, j) => {
      const t = j / 64 * Math.PI * 2
      return new THREE.Vector3(1.355 * Math.cos(t) * Math.cos(longitude), 1.355 * Math.sin(t), 1.355 * Math.cos(t) * Math.sin(longitude))
    })
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), guideMaterial))
  }

  // Illustrative radii are compressed; colors and hover labels identify each orbit.
  addCircle(1.75, 'leo', '#119b84', 51.6 * Math.PI / 180, 0.12)
  addCircle(2.35, 'meo', '#3478e5', 0.04)
  addCircle(3.05, 'gso', '#b45309', 18 * Math.PI / 180, 0.35, true)
  addCircle(3.05, 'geo', '#e58a16')
  addCircle(2.05, 'polar', '#7c3aed', Math.PI / 2, 0.2)
  addCircle(1.9, 'sun', '#d94f79', 98 * Math.PI / 180, -0.55, true)
  addEllipse(3.15, 2.75, 'heo', '#126c91', 63.4 * Math.PI / 180, 0.55)
  addEllipse(2.8, 2.55, 'gto', '#ca4a9b', 18 * Math.PI / 180, -0.35, true)

  controls = new OrbitControlsClass(camera, renderer.domElement)
  controls.enableDamping = true
  controls.enablePan = false
  controls.minDistance = 7
  controls.maxDistance = 22
  controls.target.set(0, 0, 0)
  renderer.setAnimationLoop(() => {
    controls.update()
    renderer.render(scene, camera)
  })

  observer = new ResizeObserver(() => {
    if (!host.value || !renderer || !camera) return
    const w = host.value.clientWidth || 800
    const h = host.value.clientHeight || 500
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  })
  observer.observe(host.value)
}

onMounted(async () => {
  THREE = await import('three')
  ;({ OrbitControls: OrbitControlsClass } = await import('three/addons/controls/OrbitControls.js'))
  init()
})

onBeforeUnmount(() => {
  observer?.disconnect()
  if (renderer) {
    renderer.domElement.removeEventListener('pointermove', onPointerMove)
    renderer.domElement.removeEventListener('pointerleave', onPointerLeave)
    renderer.setAnimationLoop(null)
  }
  controls?.dispose()
  scene?.traverse((object) => {
    object.geometry?.dispose()
    if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose())
    else object.material?.dispose()
  })
  renderer?.dispose()
  renderer?.domElement.remove()
})
</script>

<template>
  <figure class="orbit-type-figure">
    <div ref="host" class="orbit-type-scene" aria-label="地球周围多种轨道三维示意图，可悬停查看轨道说明">
      <div v-if="hovered" class="orbit-tooltip" :style="{ left: `${hovered.x}px`, top: `${hovered.y}px` }">
        <strong>{{ hovered.title }}</strong>
        <span>{{ hovered.detail }}</span>
      </div>
    </div>
    <figcaption class="orbit-caption">
      <div class="orbit-legend" aria-label="轨道颜色图例">
        <span><i class="leo" />近地 LEO（倾斜）</span>
        <span><i class="meo" />中地 MEO</span>
        <span><i class="gso" />同步 GSO（倾斜）</span>
        <span><i class="geo" />静止 GEO（赤道面）</span>
        <span><i class="polar" />极地轨道</span>
        <span><i class="sun" />太阳同步</span>
        <span><i class="heo" />高椭圆 HEO</span>
        <span><i class="gto" />转移 GTO</span>
        <span><i class="equatorial" />赤道参考面</span>
      </div>
      <small class="orbit-hint">拖动旋转视角 · 悬停轨道查看说明 · 轨道尺寸为示意</small>
    </figcaption>
  </figure>
</template>

<style scoped>
.orbit-type-figure { margin: 1.5rem 0; overflow: hidden; border: 1px solid #dbe3ea; border-radius: 14px; background: #f7fafc; }
.orbit-type-scene { position: relative; width: 100%; height: 500px; overflow: hidden; }
.orbit-type-scene :deep(canvas) { display: block; width: 100%; height: 100%; }
.orbit-caption { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .55rem 1rem; padding: .75rem .9rem; border-top: 1px solid #dce5ed; background: #fff; }
.orbit-legend { display: flex; flex: 1 1 580px; flex-wrap: wrap; gap: .55rem 1rem; color: #334155; font-size: .82rem; }
.orbit-legend span { display: inline-flex; align-items: center; gap: .42rem; white-space: nowrap; }
.orbit-legend i { display: inline-block; width: 1.05rem; height: 3px; border-radius: 3px; }
.leo { background: #119b84; } .meo { background: #3478e5; } .gso { background: #b45309; } .geo { background: #e58a16; } .polar { background: #7c3aed; } .sun { background: #d94f79; } .heo { background: #126c91; } .gto { background: #ca4a9b; }
.equatorial { height: 8px !important; background: rgb(113 128 150 / 24%); border: 1px dashed #718096; }
.orbit-tooltip { position: absolute; z-index: 3; display: flex; width: 250px; flex-direction: column; gap: .35rem; padding: .65rem .75rem; border: 1px solid #cbd5e1; border-radius: 9px; background: rgb(255 255 255 / 96%); box-shadow: 0 5px 18px rgb(15 23 42 / 16%); color: #334155; font-size: .84rem; pointer-events: none; }
.orbit-tooltip strong { color: #0f172a; }
.orbit-hint { color: #64748b; font-size: .76rem; }
@media (max-width: 640px) {
  .orbit-type-scene { height: 440px; }
  .orbit-caption { align-items: flex-start; padding: .65rem .7rem; }
  .orbit-legend { flex-basis: 100%; gap: .4rem .7rem; font-size: .74rem; }
  .orbit-tooltip { width: min(240px, calc(100% - 1rem)); }
  .orbit-hint { font-size: .68rem; }
}
</style>
