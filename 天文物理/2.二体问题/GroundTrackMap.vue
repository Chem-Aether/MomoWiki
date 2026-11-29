<script setup>
import { computed, onBeforeUnmount, onMounted, reactive } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const mu = 398600.4418
const earthA = 6378.137
const flattening = 1 / 298.257223563
const earthE2 = flattening * (2 - flattening)
const siderealDay = 86164.0905
const omegaEarth = 2 * Math.PI / siderealDay
const syncA = Math.cbrt(mu / omegaEarth ** 2)
const cases = [
  { key: 'gso', label: '同步但非静止 GSO', title: '偏心倾斜地球同步轨道', a: syncA, e: .1, inclination: 10, raan: 105, argPerigee: 0, period: siderealDay, color: '#c2410c', scale: 2.25, description: '周期等于恒星日，偏心率和倾角不为零。卫星每天重复运行，星下点形成往复摆动的闭合曲线。' },
  { key: 'geo', label: '地球静止 GEO', title: '地球静止轨道', a: syncA, e: 0, inclination: 0, raan: 0, argPerigee: 0, meanAnomaly0: 105, period: siderealDay, color: '#d97706', scale: 4.5, description: '圆形、赤道面内、顺行且周期等于恒星日。卫星绕地球运行，星下点固定在同一经纬度。' },
  { key: 'leo', label: '倾斜近地 LEO', title: '倾斜近地圆轨道', a: earthA + 400, e: 0, inclination: 51.6, raan: 105, argPerigee: 0, period: 2 * Math.PI * Math.sqrt((earthA + 400) ** 3 / mu), color: '#087f8c', scale: 1.7, description: '高度约 400 km、倾角 51.6°。卫星每圈回到同一惯性升交点时，地球已自转，地面轨迹逐圈向西漂移。' },
]
const props = defineProps({ caseKey: { type: String, default: '' } })
const visibleCases = computed(() => props.caseKey ? cases.filter(orbit => orbit.key === props.caseKey) : cases)
const plot = { left: 30, top: 24, width: 440, height: 190 }
const states = reactive(Object.fromEntries(cases.map(({ key }) => [key, { progress: 0, playing: false, speed: 1 }])) )
const canvases = new Map()
const renderers = new Map()
const animationIds = new Map()
const previousTimes = new Map()

function wrapLongitude(degrees) { return ((degrees + 180) % 360 + 360) % 360 - 180 }
function orbitalState(orbit, fraction) {
  const M = (orbit.meanAnomaly0 || 0) * Math.PI / 180 + 2 * Math.PI * fraction
  let E = M
  for (let k = 0; k < 12; k++) E -= (E - orbit.e * Math.sin(E) - M) / (1 - orbit.e * Math.cos(E))
  const xp = orbit.a * (Math.cos(E) - orbit.e)
  const yp = orbit.a * Math.sqrt(1 - orbit.e ** 2) * Math.sin(E)
  const i = orbit.inclination * Math.PI / 180, O = orbit.raan * Math.PI / 180, w = orbit.argPerigee * Math.PI / 180
  const cO = Math.cos(O), sO = Math.sin(O), ci = Math.cos(i), si = Math.sin(i), cw = Math.cos(w), sw = Math.sin(w)
  const x = (cO * cw - sO * sw * ci) * xp + (-cO * sw - sO * cw * ci) * yp
  const y = (sO * cw + cO * sw * ci) * xp + (-sO * sw + cO * cw * ci) * yp
  const z = sw * si * xp + cw * si * yp
  const theta = omegaEarth * orbit.period * fraction
  const xf = Math.cos(theta) * x + Math.sin(theta) * y
  const yf = -Math.sin(theta) * x + Math.cos(theta) * y
  const p = Math.hypot(xf, yf)
  let latitude = Math.atan2(z, p * (1 - earthE2))
  for (let k = 0; k < 8; k++) {
    const N = earthA / Math.sqrt(1 - earthE2 * Math.sin(latitude) ** 2)
    latitude = Math.atan2(z + earthE2 * N * Math.sin(latitude), p)
  }
  return { x, y, z, E, latitude: latitude * 180 / Math.PI, longitude: wrapLongitude(Math.atan2(yf, xf) * 180 / Math.PI) }
}
function splitAtDateLine(points) {
  const segments = []; let current = [points[0]]
  for (let k = 1; k < points.length; k++) {
    const prev = points[k - 1], next = points[k], jump = next.longitude - prev.longitude
    if (Math.abs(jump) > 180) {
      const adj = next.longitude + (jump < 0 ? 360 : -360), edge = jump < 0 ? 180 : -180
      const f = (edge - prev.longitude) / (adj - prev.longitude)
      const cross = { longitude: edge, latitude: prev.latitude + f * (next.latitude - prev.latitude) }
      current.push(cross); segments.push(current); current = [{ ...cross, longitude: -edge }, next]
    } else current.push(next)
  }
  segments.push(current); return segments
}
function mapBounds(orbit) {
  if (orbit.key === 'gso') return { lonMin: 60, lonMax: 150, latMin: -20, latMax: 20, lonTicks: [60, 75, 90, 105, 120, 135, 150], latTicks: [-20, -10, 0, 10, 20] }
  if (orbit.key === 'geo') return { lonMin: 95, lonMax: 115, latMin: -5, latMax: 5, lonTicks: [95, 100, 105, 110, 115], latTicks: [-5, 0, 5] }
  return { lonMin: -180, lonMax: 180, latMin: -90, latMax: 90, lonTicks: [-180, -120, -60, 0, 60, 120, 180], latTicks: [-60, -30, 0, 30, 60] }
}
function mapX(lon, orbit) { const b = mapBounds(orbit); return plot.left + (lon - b.lonMin) / (b.lonMax - b.lonMin) * plot.width }
function mapY(lat, orbit) { const b = mapBounds(orbit); return plot.top + (b.latMax - lat) / (b.latMax - b.latMin) * plot.height }
function trackSegments(orbit) {
  const points = Array.from({ length: 721 }, (_, k) => orbitalState(orbit, k / 720))
  return splitAtDateLine(points).map(segment => segment.map(p => `${mapX(p.longitude, orbit).toFixed(2)},${mapY(p.latitude, orbit).toFixed(2)}`).join(' '))
}
function marker(orbit) {
  const p = orbitalState(orbit, states[orbit.key].progress)
  // Keep the projected SVG coordinates after spreading orbitalState's inertial x/y.
  return { ...p, x: mapX(p.longitude, orbit), y: mapY(p.latitude, orbit) }
}
function currentTime(orbit) {
  const seconds = Math.floor(orbit.period * states[orbit.key].progress)
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds % 3600 / 60), s = seconds % 60
  return h ? `${h} h ${m} min ${s} s` : `${m} min ${s} s`
}
function latitudeLabel(value) { return `${Math.abs(value).toFixed(3)}°${value >= 0 ? 'N' : 'S'}` }
function longitudeLabel(value) { return `${Math.abs(value).toFixed(3)}°${value >= 0 ? 'E' : 'W'}` }

function makeOrbitScene(orbit, canvas) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#f4f8fc')
  const camera = new THREE.PerspectiveCamera(38, 1, .1, 100)
  // Three cases all begin near 105°E; aim the initial camera at that visible ground track.
  camera.position.set(-8, 6, -11); camera.lookAt(0, 0, 0)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = .08
  controls.minDistance = 3.2
  controls.maxDistance = 24
  controls.target.set(0, 0, 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  scene.add(new THREE.AmbientLight(0xffffff, 2.1))
  const sun = new THREE.DirectionalLight(0xffffff, 2.5); sun.position.set(5, 7, 6); scene.add(sun)
  const earth = new THREE.Group(); scene.add(earth)
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ color: '#277bb2', roughness: .8, metalness: 0 }))
  earth.add(globe)
  const gridMaterial = new THREE.LineBasicMaterial({ color: '#a6d6ee', transparent: true, opacity: .62 })
  for (const latitude of [-60, -30, 0, 30, 60]) {
    const phi = latitude * Math.PI / 180, points = []
    for (let j = 0; j <= 96; j++) { const lon = j / 96 * 2 * Math.PI; points.push(new THREE.Vector3(Math.cos(phi) * Math.cos(lon) * 1.003, Math.sin(phi) * 1.003, Math.cos(phi) * Math.sin(lon) * 1.003)) }
    earth.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), gridMaterial))
  }
  for (let lon = 0; lon < 180; lon += 30) {
    const L = lon * Math.PI / 180, points = []
    for (let j = 0; j <= 64; j++) { const lat = -Math.PI / 2 + j / 64 * Math.PI; points.push(new THREE.Vector3(Math.cos(lat) * Math.cos(L) * 1.004, Math.sin(lat) * 1.004, Math.cos(lat) * Math.sin(L) * 1.004)) }
    earth.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), gridMaterial))
  }
  const orbitPoints = Array.from({ length: 361 }, (_, k) => { const p = orbitalState(orbit, k / 360); return new THREE.Vector3(p.x / orbit.a * orbit.scale, p.z / orbit.a * orbit.scale, -p.y / orbit.a * orbit.scale) })
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(orbitPoints), new THREE.LineBasicMaterial({ color: orbit.color, linewidth: 2 })))
  const satellite = new THREE.Mesh(new THREE.SphereGeometry(.085, 20, 16), new THREE.MeshStandardMaterial({ color: '#ef3340', emissive: '#7f1018', emissiveIntensity: .25 }))
  scene.add(satellite)
  const groundMarker = new THREE.Mesh(new THREE.SphereGeometry(.045, 16, 12), new THREE.MeshBasicMaterial({ color: '#facc15' }))
  earth.add(groundMarker)
  const groundTrackPositions = new Float32Array(361 * 3)
  for (let k = 0; k <= 360; k++) {
    const fraction = k / 360, p = orbitalState(orbit, fraction)
    const local = new THREE.Vector3(p.x, p.z, -p.y).applyAxisAngle(new THREE.Vector3(0, 1, 0), -omegaEarth * orbit.period * fraction).normalize().multiplyScalar(1.008)
    groundTrackPositions.set([local.x, local.y, local.z], k * 3)
  }
  const groundTrackGeometry = new THREE.BufferGeometry()
  groundTrackGeometry.setAttribute('position', new THREE.BufferAttribute(groundTrackPositions, 3))
  const fullGroundTrackGeometry = new THREE.BufferGeometry()
  fullGroundTrackGeometry.setAttribute('position', new THREE.BufferAttribute(groundTrackPositions.slice(), 3))
  const fullGroundTrack = new THREE.Line(fullGroundTrackGeometry, new THREE.LineBasicMaterial({ color: '#facc15', transparent: true, opacity: .42 }))
  fullGroundTrack.renderOrder = 2
  earth.add(fullGroundTrack)
  groundTrackGeometry.setDrawRange(0, 1)
  const groundTrack = new THREE.Line(groundTrackGeometry, new THREE.LineBasicMaterial({ color: '#fde047', linewidth: 2.5 }))
  groundTrack.renderOrder = 3
  earth.add(groundTrack)
  const nadirGeometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()])
  const nadirLine = new THREE.Line(nadirGeometry, new THREE.LineBasicMaterial({ color: '#ef3340', transparent: true, opacity: .88 }))
  scene.add(nadirLine)
  const axisPoints = [new THREE.Vector3(0, -1.55, 0), new THREE.Vector3(0, 1.55, 0)]
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(axisPoints), new THREE.LineBasicMaterial({ color: '#64748b', transparent: true, opacity: .7 })))
  function resize() {
    const width = Math.max(canvas.clientWidth, 220), height = Math.max(canvas.clientHeight, 190)
    renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize); observer.observe(canvas); resize()
  function draw() {
    const fraction = states[orbit.key].progress
    const p = orbitalState(orbit, fraction)
    const satPosition = new THREE.Vector3(p.x / orbit.a * orbit.scale, p.z / orbit.a * orbit.scale, -p.y / orbit.a * orbit.scale)
    satellite.position.copy(satPosition)
    const theta = omegaEarth * orbit.period * fraction
    earth.rotation.y = theta
    const localGround = new THREE.Vector3(p.x, p.z, -p.y).applyAxisAngle(new THREE.Vector3(0, 1, 0), -theta).normalize().multiplyScalar(1.008)
    groundMarker.position.copy(localGround)
    const inertialGround = localGround.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), theta)
    nadirGeometry.setFromPoints([satPosition, inertialGround])
    const drawnVertices = Math.min(360, Math.floor(fraction * 360)) + 1
    groundTrack.geometry.setDrawRange(0, drawnVertices)
    groundTrack.geometry.attributes.position.needsUpdate = true
    controls.update()
    renderer.render(scene, camera)
  }
  controls.addEventListener('change', () => renderer.render(scene, camera))
  draw()
  return { draw, dispose() { observer.disconnect(); controls.dispose(); renderer.dispose(); scene.traverse(object => { object.geometry?.dispose(); if (Array.isArray(object.material)) object.material.forEach(m => m.dispose()); else object.material?.dispose() }) } }
}
function setCanvas(key, element) { if (element) canvases.set(key, element) }
function animate(timestamp, orbit) {
  const prior = previousTimes.get(orbit.key) ?? timestamp
  const state = states[orbit.key]
  state.progress = (state.progress + (timestamp - prior) * state.speed / 18000) % 1
  previousTimes.set(orbit.key, timestamp)
  renderers.get(orbit.key)?.draw()
  if (state.playing) animationIds.set(orbit.key, requestAnimationFrame(t => animate(t, orbit)))
}
function toggle(orbit) {
  const state = states[orbit.key]; state.playing = !state.playing
  if (state.playing) { previousTimes.delete(orbit.key); animationIds.set(orbit.key, requestAnimationFrame(t => animate(t, orbit))) }
  else { cancelAnimationFrame(animationIds.get(orbit.key)); previousTimes.delete(orbit.key) }
}
function reset(orbit) { states[orbit.key].progress = 0; renderers.get(orbit.key)?.draw() }
function seek(orbit, event) { states[orbit.key].progress = Number(event.target.value); renderers.get(orbit.key)?.draw() }
onMounted(() => { for (const orbit of visibleCases.value) { const canvas = canvases.get(orbit.key); if (canvas) renderers.set(orbit.key, makeOrbitScene(orbit, canvas)) } })
onBeforeUnmount(() => { for (const id of animationIds.values()) cancelAnimationFrame(id); for (const renderer of renderers.values()) renderer.dispose() })

const maps = computed(() => Object.fromEntries(cases.map(orbit => [orbit.key, trackSegments(orbit)])))
</script>

<template>
  <div class="case-gallery" aria-label="轨道三维运动和星下点轨迹演示">
    <section v-for="orbit in visibleCases" :key="orbit.key" class="case-card">
      <header class="case-heading"><div><h3>{{ orbit.title }}</h3><p>{{ orbit.description }}</p></div><span class="case-tag">{{ orbit.label }}</span></header>
      <div class="visual-grid">
        <div class="visual-panel"><h4>三维轨道运动</h4><canvas :ref="el => setCanvas(orbit.key, el)" class="orbit-canvas" :aria-label="`${orbit.title}三维轨道动画`" /><p class="caption">蓝色球体为地球，彩线为轨道，红点为卫星；红线连接卫星与星下点。浅黄色显示完整星下点轨迹，亮黄色显示本圈已走过部分。拖动可旋转，滚轮可缩放。</p></div>
        <div class="visual-panel"><h4>星下点地面轨迹</h4><svg class="ground-map" viewBox="0 0 500 250" role="img" :aria-label="`${orbit.title}星下点轨迹动画`">
          <rect width="500" height="250" rx="8" fill="#f8fafc" />
          <g class="grid-lines"><line v-for="lon in mapBounds(orbit).lonTicks" :key="`x${lon}`" :x1="mapX(lon, orbit)" :x2="mapX(lon, orbit)" :y1="plot.top" :y2="plot.top + plot.height" /><line v-for="lat in mapBounds(orbit).latTicks" :key="`y${lat}`" :x1="plot.left" :x2="plot.left + plot.width" :y1="mapY(lat, orbit)" :y2="mapY(lat, orbit)" /></g>
          <rect :x="plot.left" :y="plot.top" :width="plot.width" :height="plot.height" class="map-border" />
          <polyline v-for="(segment, index) in maps[orbit.key]" :key="index" :points="segment" class="track-line" :style="{ stroke: orbit.color }" />
          <polyline :points="`${marker(orbit).x - 1},${marker(orbit).y} ${marker(orbit).x + 1},${marker(orbit).y}`" class="moving-point-halo" />
          <polyline :points="`${marker(orbit).x - 1},${marker(orbit).y} ${marker(orbit).x + 1},${marker(orbit).y}`" class="moving-point"><title>当前星下点：{{ latitudeLabel(marker(orbit).latitude) }}，{{ longitudeLabel(marker(orbit).longitude) }}</title></polyline>
          <text v-for="lon in mapBounds(orbit).lonTicks" :key="`tx${lon}`" :x="mapX(lon, orbit)" y="232" text-anchor="middle" class="tick-label">{{ lon }}°</text>
          <text v-for="lat in mapBounds(orbit).latTicks" :key="`ty${lat}`" x="26" :y="mapY(lat, orbit) + 3" text-anchor="end" class="tick-label">{{ lat }}°</text>
          <text x="250" y="247" text-anchor="middle" class="axis-label">地固经度 λ</text>
        </svg><div class="readout"><span>模型时间：{{ currentTime(orbit) }}</span><span class="point-readout">星下点坐标： {{ latitudeLabel(marker(orbit).latitude) }}，{{ longitudeLabel(marker(orbit).longitude) }}</span></div></div>
      </div>
      <div class="controls"><button type="button" class="play-button" @click="toggle(orbit)">{{ states[orbit.key].playing ? '暂停' : '播放' }}</button><button type="button" class="reset-button" @click="reset(orbit)">回到历元</button><label>轨道相位 <input type="range" min="0" max="1" step="0.001" :value="states[orbit.key].progress" @input="seek(orbit, $event)" /></label><label>演示速率 <select v-model.number="states[orbit.key].speed"><option :value="1">1×</option><option :value="2">2×</option><option :value="4">4×</option></select></label><small>周期 {{ orbit.key === 'leo' ? `${(orbit.period / 60).toFixed(2)} min` : '86164.09 s（恒星日）' }}；地图经纬度按 WGS 84 椭球反算，轨道尺寸示意。</small></div>
    </section>
  </div>
</template>

<style scoped>
.case-gallery { display: grid; gap: 1.25rem; margin: 1.5rem 0; color: #334155; }
.case-card { overflow: hidden; border: 1px solid #d5dee8; border-radius: 14px; background: #fff; box-shadow: 0 2px 8px #0f172a0a; }
.case-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; padding: 1rem 1.1rem .7rem; }
.case-heading h3 { margin: 0; color: #1e293b; font-size: 1.08rem; }
.case-heading p { max-width: 850px; margin: .3rem 0 0; color: #526174; font-size: .9rem; line-height: 1.55; }
.case-tag { flex: none; padding: .25rem .55rem; border-radius: 999px; background: #eff6ff; color: #31577a; font-size: .77rem; }
.visual-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .8rem; padding: 0 .8rem .8rem; }
.visual-panel { min-width: 0; padding: .55rem; border: 1px solid #e1e8ef; border-radius: 10px; background: #f8fafc; }
.visual-panel h4 { margin: .1rem .2rem .45rem; color: #334155; font-size: .9rem; }
.orbit-canvas { display: block; width: 100%; height: 260px; border-radius: 7px; }
.ground-map { display: block; width: 100%; height: 260px; font-family: Inter, "Microsoft YaHei", sans-serif; }
.grid-lines line { stroke: #dbe4ed; stroke-width: .8; }
.map-border { fill: none; stroke: #9aaabd; stroke-width: 1; }
.track-line { fill: none; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
.moving-point-halo { fill: none; stroke: #fff; stroke-width: 17; stroke-linecap: round; pointer-events: none; }
.moving-point { fill: none; stroke: #ef172f; stroke-width: 11; stroke-linecap: round; filter: drop-shadow(0 1px 2px #7f1d1d); pointer-events: auto; }
.point-readout { display: inline-flex; align-items: center; gap: .35rem; color: #b42332; font-weight: 600; }
.point-readout i { display: inline-block; width: .65rem; height: .65rem; border: 2px solid white; border-radius: 50%; background: #ef3340; box-shadow: 0 0 0 2px #ef3340; }
.tick-label { fill: #64748b; font-size: 10px; }
.axis-label { fill: #526174; font-size: 11px; }
.caption { min-height: 2.5em; margin: .25rem .3rem .1rem; color: #64748b; font-size: .76rem; line-height: 1.45; }
.readout { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .25rem .8rem; padding: .35rem .45rem; color: #334155; font-size: .78rem; font-variant-numeric: tabular-nums; }
.controls { display: flex; flex-wrap: wrap; align-items: center; gap: .55rem .75rem; padding: .7rem .9rem; border-top: 1px solid #e2e8f0; background: #f8fafc; }
.controls button, .controls select { border: 1px solid #cbd5e1; border-radius: 6px; padding: .32rem .55rem; background: white; color: #334155; font: inherit; cursor: pointer; }
.controls .play-button { border-color: #0f766e; background: #0f766e; color: white; font-weight: 600; }
.controls label { display: flex; align-items: center; gap: .45rem; color: #526174; font-size: .8rem; }
.controls input[type="range"] { width: min(24vw, 230px); accent-color: #0f766e; }
.controls small { flex-basis: 100%; color: #64748b; font-size: .75rem; }
@media (max-width: 760px) { .visual-grid { grid-template-columns: 1fr; } .case-heading { display: block; } .case-tag { display: inline-block; margin-top: .45rem; } }
</style>
