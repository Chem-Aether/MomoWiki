<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

const host = ref(null)
const loadError = ref(false)
const hoverInfo = ref(null)

let renderer
let scene
let camera
let controls
let resizeObserver
let raycaster
let pointer
let hoverTargets = []
let activeTarget

function addLine(THREE, group, points, color, dashed = false) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points)
  const material = dashed
    ? new THREE.LineDashedMaterial({ color, dashSize: 0.07, gapSize: 0.045 })
    : new THREE.LineBasicMaterial({ color })
  const line = new THREE.Line(geometry, material)
  if (dashed) line.computeLineDistances()
  group.add(line)
  return line
}

function registerHover(target, tooltip, priority, visual = target) {
  target.userData.tooltip = tooltip
  target.userData.priority = priority
  target.userData.visual = visual
  if (visual.material?.color) target.userData.baseColor = visual.material.color.clone()
  if (visual.material && visual.material.opacity !== undefined) {
    target.userData.baseOpacity = visual.material.opacity
  }
  hoverTargets.push(target)
  return target
}

function addHoverLine(THREE, group, points, color, tooltip, dashed = false, priority = 6) {
  const visual = addLine(THREE, group, points, color, dashed)
  const curve = new THREE.CatmullRomCurve3(points)
  const hitArea = new THREE.Mesh(
    new THREE.TubeGeometry(curve, Math.max(24, points.length * 2), 0.055, 7, false),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, colorWrite: false, depthWrite: false })
  )
  group.add(hitArea)
  return registerHover(hitArea, tooltip, priority, visual)
}

function addArc(THREE, group, points, color, tooltip, radius = 0.014) {
  const curve = new THREE.CatmullRomCurve3(points)
  const segments = Math.max(32, points.length * 2)
  const visual = new THREE.Mesh(
    new THREE.TubeGeometry(curve, segments, radius, 8, false),
    new THREE.MeshBasicMaterial({ color })
  )
  const hitArea = new THREE.Mesh(
    new THREE.TubeGeometry(curve, segments, 0.065, 8, false),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, colorWrite: false, depthWrite: false })
  )
  hitArea.userData.tooltip = tooltip
  hitArea.userData.visual = visual
  visual.userData.baseColor = visual.material.color.clone()
  group.add(visual, hitArea)
  registerHover(hitArea, tooltip, 10, visual)
  return visual
}

function clearActiveAngle() {
  if (activeTarget?.userData.visual) {
    const visual = activeTarget.userData.visual
    if (activeTarget.userData.baseColor && visual.material?.color) {
      visual.material.color.copy(activeTarget.userData.baseColor)
    }
    if (activeTarget.userData.baseOpacity !== undefined && visual.material) {
      visual.material.opacity = activeTarget.userData.baseOpacity
    }
  }
  activeTarget = null
}

function onCanvasPointerMove(event) {
  if (!renderer || !raycaster || !pointer || !camera || !host.value) return
  const rect = renderer.domElement.getBoundingClientRect()
  pointer.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1
  )
  raycaster.setFromCamera(pointer, camera)
  const target = raycaster.intersectObjects(hoverTargets, false)
    .sort((a, b) => b.object.userData.priority - a.object.userData.priority || a.distance - b.distance)[0]?.object ?? null

  if (target !== activeTarget) {
    clearActiveAngle()
    activeTarget = target
    if (activeTarget?.userData.visual) {
      const visual = activeTarget.userData.visual
      if (visual.material?.color) visual.material.color.set(0xff5a36)
      if (visual.material && visual.material.opacity !== undefined && visual.material.transparent) {
        visual.material.opacity = Math.min(0.42, (activeTarget.userData.baseOpacity ?? visual.material.opacity) + 0.18)
      }
    }
  }

  if (!target) {
    hoverInfo.value = null
    renderer.domElement.style.cursor = 'grab'
    return
  }

  const rectHost = host.value.getBoundingClientRect()
  hoverInfo.value = {
    text: target.userData.tooltip,
    left: Math.min(event.clientX - rectHost.left + 14, Math.max(8, rectHost.width - 270)),
    top: Math.min(event.clientY - rectHost.top + 14, Math.max(8, rectHost.height - 92)),
  }
  renderer.domElement.style.cursor = 'pointer'
}

function onCanvasPointerLeave() {
  clearActiveAngle()
  hoverInfo.value = null
  if (renderer) renderer.domElement.style.cursor = 'grab'
}

function buildScene(THREE, OrbitControls) {
  scene = new THREE.Scene()
  scene.background = null
  hoverTargets = []
  const width = Math.max(host.value.clientWidth, 320)
  const height = Math.max(host.value.clientHeight, 320)

  camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100)
  camera.up.set(0, 0, 1)
  camera.position.set(4.0, -4.8, 3.7)
  camera.lookAt(0, 0, 0)

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(width, height)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  host.value.appendChild(renderer.domElement)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.target.set(0, 0, 0)
  controls.enableDamping = true
  controls.dampingFactor = 0.06
  controls.minDistance = 3.2
  controls.maxDistance = 10
  raycaster = new THREE.Raycaster()
  pointer = new THREE.Vector2()
  renderer.domElement.style.cursor = 'grab'
  renderer.domElement.addEventListener('pointermove', onCanvasPointerMove)
  renderer.domElement.addEventListener('pointerleave', onCanvasPointerLeave)

  scene.add(new THREE.HemisphereLight(0xffffff, 0x718096, 2.0))
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.2)
  keyLight.position.set(3, -2, 5)
  scene.add(keyLight)

  const Omega = THREE.MathUtils.degToRad(48)
  const inclination = THREE.MathUtils.degToRad(42)
  const omega = THREE.MathUtils.degToRad(38)
  const nu = THREE.MathUtils.degToRad(72)
  const a = 1.55
  const e = 0.38
  const p = a * (1 - e * e)
  const periapsis = a * (1 - e)
  const apoapsis = a * (1 + e)
  const rotation = new THREE.Matrix4()
    .makeRotationZ(Omega)
    .multiply(new THREE.Matrix4().makeRotationX(inclination))
    .multiply(new THREE.Matrix4().makeRotationZ(omega))
  const transform = (x, y, z = 0) => new THREE.Vector3(x, y, z).applyMatrix4(rotation)

  const referencePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 4.8),
    new THREE.MeshBasicMaterial({ color: 0x7fb3d5, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })
  )
  scene.add(referencePlane)
  registerHover(referencePlane, '参考平面：定义升交点、升交点赤经 Ω 和轨道倾角 i 的基准平面。通常取赤道面或黄道面。', 1)

  const orbitalPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 3.6),
    new THREE.MeshBasicMaterial({ color: 0xf1a340, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false })
  )
  orbitalPlane.applyMatrix4(rotation)
  scene.add(orbitalPlane)
  registerHover(orbitalPlane, '轨道平面：航天器在理想二体引力下运动所在的平面，垂直于轨道角动量方向。', 2)

  const grid = new THREE.GridHelper(4.8, 12, 0x8ba4b7, 0xb5c5d1)
  grid.rotation.x = Math.PI / 2
  grid.material.transparent = true
  grid.material.opacity = 0.3
  scene.add(grid)

  const centerBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 32, 24),
    new THREE.MeshStandardMaterial({ color: 0x2879a8, roughness: 0.68, metalness: 0.02 })
  )
  scene.add(centerBody)
  registerHover(centerBody, '中心天体：位于椭圆轨道的一个焦点。', 9)

  const axes = [
    [new THREE.Vector3(2.3, 0, 0), 0xc94c4c, 'X 轴：参考平面内的参考方向，Ω 从这里起算。'],
    [new THREE.Vector3(0, 2.3, 0), 0x41956a, 'Y 轴：参考平面内与 X 轴垂直的惯性坐标轴。'],
    [new THREE.Vector3(0, 0, 2.3), 0x58687a, 'Z 轴：参考平面的法线方向。'],
  ]
  axes.forEach(([end, color, tooltip]) => {
    scene.add(new THREE.ArrowHelper(end.clone().normalize(), new THREE.Vector3(), end.length(), color, 0.12, 0.07))
    addHoverLine(THREE, scene, [new THREE.Vector3(), end], color, tooltip, false, 7)
  })

  const orbitPoints = []
  for (let j = 0; j <= 320; j += 1) {
    const theta = (j / 320) * Math.PI * 2
    const radius = p / (1 + e * Math.cos(theta))
    orbitPoints.push(transform(radius * Math.cos(theta), radius * Math.sin(theta)))
  }
  addHoverLine(THREE, scene, orbitPoints, 0x165c91,
    '椭圆轨道：中心天体位于一个焦点；形状由半长轴 a 和偏心率 e 决定。', false, 8)

  const nodeDirection = new THREE.Vector3(Math.cos(Omega), Math.sin(Omega), 0)
  addHoverLine(THREE, scene, [new THREE.Vector3(), nodeDirection.clone().multiplyScalar(1.95)], 0x0f8b8d,
    '升交点方向：轨道从参考平面下方穿到上方的交点方向；Ω 从参考 X 轴量到这里。', false, 8)
  addHoverLine(THREE, scene, [transform(-apoapsis, 0), transform(periapsis, 0)], 0x6d7782,
    '长轴：连接椭圆的近地点和远地点。', true, 5)
  addHoverLine(THREE, scene, [transform(-a * e, 0), transform(periapsis, 0)], 0x7c3aed,
    '半长轴 a：从椭圆几何中心到长轴端点的距离。', false, 6)

  const periPoint = transform(periapsis, 0)
  const apoPoint = transform(-apoapsis, 0)
  const currentRadius = p / (1 + e * Math.cos(nu))
  const spacecraft = transform(currentRadius * Math.cos(nu), currentRadius * Math.sin(nu))
  addHoverLine(THREE, scene, [new THREE.Vector3(), spacecraft], 0xd4a017,
    '位置向量 r：从中心天体指向航天器；其长度是当前轨道半径，方向由真近点角 ν 确定。', false, 8)

  const markerGeometry = new THREE.SphereGeometry(0.055, 16, 12)
  const markerHitGeometry = new THREE.SphereGeometry(0.14, 12, 10)
  const markerHitMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    colorWrite: false,
    depthWrite: false,
  })
  const makeMarker = (position, color, tooltip, size = 1) => {
    const marker = new THREE.Mesh(markerGeometry, new THREE.MeshBasicMaterial({ color }))
    marker.position.copy(position)
    marker.scale.setScalar(size)
    scene.add(marker)
    const hitArea = new THREE.Mesh(markerHitGeometry, markerHitMaterial)
    hitArea.position.copy(position)
    scene.add(hitArea)
    registerHover(hitArea, tooltip, 9, marker)
  }
  makeMarker(periPoint, 0xe6a329, '近地点：椭圆轨道上距中心天体最近的位置。', 1.1)
  makeMarker(apoPoint, 0x6d7782, '远地点：椭圆轨道上距中心天体最远的位置。', 0.85)
  makeMarker(spacecraft, 0xc24132, '航天器当前位置；从近地点量到此处的角度是真近点角 ν。', 1.2)
  const ascendingNodeRadius = p / (1 + e * Math.cos(omega))
  const ascendingNode = transform(
    ascendingNodeRadius * Math.cos(-omega),
    ascendingNodeRadius * Math.sin(-omega)
  )
  const descendingNodeRadius = p / (1 - e * Math.cos(omega))
  const descendingNode = transform(
    descendingNodeRadius * Math.cos(Math.PI - omega),
    descendingNodeRadius * Math.sin(Math.PI - omega)
  )
  makeMarker(ascendingNode, 0x0f8b8d, '升交点：航天器从参考平面下方穿到上方的位置。', 0.9)
  makeMarker(descendingNode, 0x687785, '降交点：航天器从参考平面上方穿到下方的位置。', 0.9)

  const nodeArc = []
  for (let j = 0; j <= 40; j += 1) {
    const t = (Omega * j) / 40
    nodeArc.push(new THREE.Vector3(0.42 * Math.cos(t), 0.42 * Math.sin(t), 0))
  }
  addArc(THREE, scene, nodeArc, 0x0f8b8d,
    '升交点赤经 Ω：在参考平面内，从参考方向 X 轴沿正方向量到升交点的角度。')

  const omegaArc = []
  for (let j = 0; j <= 32; j += 1) {
    const t = -omega + (omega * j) / 32
    omegaArc.push(transform(0.54 * Math.cos(t), 0.54 * Math.sin(t)))
  }
  addArc(THREE, scene, omegaArc, 0x7c3aed,
    '近地点幅角 ω：在轨道平面内，从升交点方向沿运动方向量到近地点的角度。')

  const nuArc = []
  for (let j = 0; j <= 42; j += 1) {
    const t = (nu * j) / 42
    nuArc.push(transform(0.72 * Math.cos(t), 0.72 * Math.sin(t)))
  }
  addArc(THREE, scene, nuArc, 0xd4a017,
    '真近点角 ν：在轨道平面内，从近地点方向沿运动方向量到航天器位置的角度。')

  // Show i at the ascending node: compare directions perpendicular to the node
  // line, one in each plane, rather than drawing a detached arc between normals.
  const inclinationAxis = nodeDirection.clone().normalize()
  const nodePoint = nodeDirection.clone().multiplyScalar(0.68)
  const referenceTangent = new THREE.Vector3(0, 0, 1).cross(nodeDirection).normalize()
  const inclinationArc = []
  for (let j = 0; j <= 32; j += 1) {
    const t = (inclination * j) / 32
    const offset = referenceTangent.clone()
      .applyAxisAngle(inclinationAxis, t)
      .multiplyScalar(0.2)
    inclinationArc.push(nodePoint.clone().add(offset))
  }
  addArc(THREE, scene, inclinationArc, 0xd15b7a,
    '轨道倾角 i：轨道平面相对于参考平面的夹角；这里在升交点处比较两平面内垂直升交线的方向。')

  renderer.setAnimationLoop(() => {
    controls.update()
    renderer.render(scene, camera)
  })

}

onMounted(async () => {
  try {
    const THREE = await import('three')
    const { OrbitControls } = await import('three/addons/controls/OrbitControls.js')
    buildScene(THREE, OrbitControls)
    resizeObserver = new ResizeObserver(() => {
      if (!host.value || !renderer || !camera) return
      const width = Math.max(host.value.clientWidth, 320)
      const height = Math.max(host.value.clientHeight, 320)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    })
    resizeObserver.observe(host.value)
  } catch (error) {
    loadError.value = true
    console.error(error)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  renderer?.domElement.removeEventListener('pointermove', onCanvasPointerMove)
  renderer?.domElement.removeEventListener('pointerleave', onCanvasPointerLeave)
  if (renderer) renderer.setAnimationLoop(null)
  controls?.dispose()
  scene?.traverse((object) => {
    object.geometry?.dispose?.()
    if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose())
    else object.material?.dispose?.()
  })
  renderer?.dispose()
  renderer?.domElement.remove()
})
</script>

<template>
  <section class="orbit-elements-demo">
    <div class="scene-hint">拖动旋转视角 · 滚轮缩放 · 悬停角弧查看定义</div>
    <div ref="host" class="scene" aria-label="三维经典轨道根数示意图">
      <div
        v-if="hoverInfo"
        class="angle-tooltip"
        role="tooltip"
        :style="{ left: `${hoverInfo.left}px`, top: `${hoverInfo.top}px` }"
      >{{ hoverInfo.text }}</div>
    </div>
    <p v-if="loadError" class="error" role="alert">三维图加载失败，请检查 Three.js 与浏览器 WebGL 支持。</p>
    <div class="legend">
      <span><i class="reference" />参考平面</span>
      <span><i class="orbit-plane" />轨道平面</span>
      <span><i class="orbit-line" />轨道</span>
    </div>
  </section>
</template>

<style scoped>
.orbit-elements-demo {
  margin: 1.25rem 0;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  overflow: hidden;
  background: var(--vp-c-bg-soft);
}

.scene-hint {
  padding: 0.65rem 1rem 0;
  color: var(--vp-c-text-2);
  font-size: 0.85rem;
}

.scene {
  position: relative;
  width: 100%;
  height: clamp(340px, 62vw, 560px);
  touch-action: none;
}

.angle-tooltip {
  position: absolute;
  z-index: 2;
  max-width: min(260px, 78vw);
  padding: 0.55rem 0.7rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 7px;
  background: var(--vp-c-bg);
  box-shadow: 0 3px 12px #0002;
  color: var(--vp-c-text-1);
  font-size: 0.82rem;
  line-height: 1.5;
  pointer-events: none;
}

.scene :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem 1rem;
  padding: 0.8rem 1rem 1rem;
  border-top: 1px solid var(--vp-c-divider);
  font-size: 0.85rem;
}

.legend span { display: inline-flex; align-items: center; gap: 0.45rem; }
.legend i { width: 1rem; height: 0.2rem; border-radius: 2px; background: #777; }
.reference { background: #7fb3d5 !important; }
.orbit-plane { background: #f1a340 !important; }
.orbit-line { background: #165c91 !important; }
.error { margin: 0.7rem 1rem; color: var(--vp-c-danger-1); }
</style>
