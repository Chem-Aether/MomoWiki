<script setup>
import { computed, ref, watch } from 'vue'

const thetaV = ref(-35)
const thetaU = ref(25)
const phi = ref(55)
const sigma1 = ref(2)
const sigma2 = ref(0.7)

watch(sigma1, value => {
  if (sigma2.value > value) sigma2.value = value
})

const rad = degrees => degrees * Math.PI / 180
const left = { x: 185, y: 190 }
const right = { x: 600, y: 190 }
const inputScale = 92
const outputScale = 66

function point(center, length, angle, scale) {
  return {
    x: center.x + length * scale * Math.cos(angle),
    y: center.y - length * scale * Math.sin(angle)
  }
}

function lineEnds(center, angle, length, scale) {
  return {
    a: point(center, -length, angle, scale),
    b: point(center, length, angle, scale)
  }
}

const input = computed(() => {
  const v1Angle = rad(thetaV.value)
  const v2Angle = v1Angle + Math.PI / 2
  const xAngle = rad(phi.value)
  const v1 = lineEnds(left, v1Angle, 1, inputScale)
  const v2 = lineEnds(left, v2Angle, 1, inputScale)
  return {
    v1,
    v2,
    x: point(left, 1, xAngle, inputScale),
    v1Tip: point(left, 1.12, v1Angle, inputScale),
    v2Tip: point(left, 1.12, v2Angle, inputScale),
    c1: Math.cos(xAngle - v1Angle),
    c2: Math.cos(xAngle - v2Angle)
  }
})

const output = computed(() => {
  const u1Angle = rad(thetaU.value)
  const u2Angle = u1Angle + Math.PI / 2
  const u1 = lineEnds(right, 1.15, u1Angle, outputScale)
  const u2 = lineEnds(right, 1.15, u2Angle, outputScale)
  const xAngle = rad(phi.value)
  const c1 = Math.cos(xAngle - rad(thetaV.value))
  const c2 = Math.cos(xAngle - rad(thetaV.value) - Math.PI / 2)
  const x1 = sigma1.value * c1
  const x2 = sigma2.value * c2
  const x = x1 * Math.cos(u1Angle) + x2 * Math.cos(u2Angle)
  const y = x1 * Math.sin(u1Angle) + x2 * Math.sin(u2Angle)
  const image = { x: right.x + x * outputScale, y: right.y - y * outputScale }
  const ellipsePoints = Array.from({ length: 121 }, (_, i) => {
    const t = (i / 120) * Math.PI * 2
    const px = sigma1.value * Math.cos(t)
    const py = sigma2.value * Math.sin(t)
    const outX = px * Math.cos(u1Angle) + py * Math.cos(u2Angle)
    const outY = px * Math.sin(u1Angle) + py * Math.sin(u2Angle)
    return `${right.x + outX * outputScale},${right.y - outY * outputScale}`
  })
  return {
    u1,
    u2,
    u1Tip: point(right, 1.28, u1Angle, outputScale),
    u2Tip: point(right, 1.28, u2Angle, outputScale),
    image,
    ellipse: `M ${ellipsePoints.join(' L ')} Z`,
    length: Math.hypot(x, y),
    c1,
    c2
  }
})
</script>

<template>
  <section class="svd-demo" aria-label="奇异值分解几何交互演示">
    <div class="svd-controls">
      <label>
        <span>输入方向 θ</span>
        <input v-model.number="phi" type="range" min="-180" max="180" step="1">
        <output>{{ phi }}°</output>
      </label>
      <label>
        <span>右奇异方向 θᵥ</span>
        <input v-model.number="thetaV" type="range" min="-90" max="90" step="1">
        <output>{{ thetaV }}°</output>
      </label>
      <label>
        <span>左奇异方向 θᵤ</span>
        <input v-model.number="thetaU" type="range" min="-90" max="90" step="1">
        <output>{{ thetaU }}°</output>
      </label>
      <label>
        <span>奇异值 σ₁</span>
        <input v-model.number="sigma1" type="range" min="0.2" max="2.5" step="0.1">
        <output>{{ sigma1.toFixed(1) }}</output>
      </label>
      <label>
        <span>奇异值 σ₂</span>
        <input v-model.number="sigma2" type="range" min="0" :max="sigma1" step="0.1">
        <output>{{ sigma2.toFixed(1) }}</output>
      </label>
    </div>

    <svg class="svd-canvas" viewBox="0 0 800 300" role="img" aria-label="左侧为输入单位圆和右奇异方向，右侧为变换后的椭圆和左奇异方向">
      <defs>
        <marker id="svd-arrow-blue" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L0,6 L7,3 z" fill="#2563eb" />
        </marker>
        <marker id="svd-arrow-orange" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L0,6 L7,3 z" fill="#ea580c" />
        </marker>
        <marker id="svd-arrow-purple" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L0,6 L7,3 z" fill="#7c3aed" />
        </marker>
      </defs>

      <text :x="left.x" y="24" text-anchor="middle" class="panel-title">输入空间</text>
      <text :x="right.x" y="24" text-anchor="middle" class="panel-title">输出空间</text>
      <line :x1="left.x - 118" :x2="left.x + 118" :y1="left.y" :y2="left.y" class="axis" />
      <line :x1="left.x" :x2="left.x" :y1="left.y - 118" :y2="left.y + 118" class="axis" />
      <line :x1="right.x - 175" :x2="right.x + 175" :y1="right.y" :y2="right.y" class="axis" />
      <line :x1="right.x" :x2="right.x" :y1="right.y - 175" :y2="right.y + 70" class="axis" />

      <circle :cx="left.x" :cy="left.y" :r="inputScale" class="unit-circle" />
      <line :x1="input.v1.a.x" :y1="input.v1.a.y" :x2="input.v1.b.x" :y2="input.v1.b.y" class="basis-v1" />
      <line :x1="input.v2.a.x" :y1="input.v2.a.y" :x2="input.v2.b.x" :y2="input.v2.b.y" class="basis-v2" />
      <line :x1="left.x" :y1="left.y" :x2="input.x.x" :y2="input.x.y" class="vector-input" marker-end="url(#svd-arrow-orange)" />
      <circle :cx="input.x.x" :cy="input.x.y" r="4" class="point-input" />
      <text :x="input.v1Tip.x" :y="input.v1Tip.y" class="vector-label blue-label">v₁</text>
      <text :x="input.v2Tip.x" :y="input.v2Tip.y" class="vector-label purple-label">v₂</text>
      <text :x="input.x.x + 8" :y="input.x.y - 8" class="vector-label orange-label">x</text>

      <path :d="output.ellipse" class="image-ellipse" />
      <line :x1="output.u1.a.x" :y1="output.u1.a.y" :x2="output.u1.b.x" :y2="output.u1.b.y" class="basis-v1" />
      <line :x1="output.u2.a.x" :y1="output.u2.a.y" :x2="output.u2.b.x" :y2="output.u2.b.y" class="basis-v2" />
      <line :x1="right.x" :y1="right.y" :x2="output.image.x" :y2="output.image.y" class="vector-output" marker-end="url(#svd-arrow-orange)" />
      <circle :cx="output.image.x" :cy="output.image.y" r="4" class="point-output" />
      <text :x="output.u1Tip.x" :y="output.u1Tip.y" class="vector-label blue-label">u₁</text>
      <text :x="output.u2Tip.x" :y="output.u2Tip.y" class="vector-label purple-label">u₂</text>
      <text :x="output.image.x + 8" :y="output.image.y - 8" class="vector-label orange-label">Ax</text>
      <text x="400" y="278" text-anchor="middle" class="mapping-label">Vᵀ：选方向　　Σ：缩放　　U：转到输出方向</text>
    </svg>

    <div class="svd-readout">
      <span><i class="legend-dot orange-dot" />输入向量 x</span>
      <span><i class="legend-dot blue-dot" />第一奇异方向</span>
      <span><i class="legend-dot purple-dot" />第二奇异方向</span>
      <span class="length-readout">当前长度：|x| = 1，|Ax| = {{ output.length.toFixed(2) }}</span>
    </div>
    <p class="svd-hint">
      调节输入方向，观察同一个单位向量经过变换后长度如何变化；调节 θᵥ 和 θᵤ 可改变输入与输出的主方向，σ₁ 和 σ₂ 控制椭圆两条半轴的长度。把 σ₂ 调到 0，椭圆会压成一条线
    </p>
  </section>
</template>

<style scoped>
.svd-demo {
  margin: 1.5rem 0;
  padding: 1rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
}
.svd-controls {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 0.7rem 1rem;
}
.svd-controls label {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 0.35rem 0.6rem;
  font-size: 0.88rem;
}
.svd-controls input {
  grid-column: 1 / 2;
  width: 100%;
  accent-color: var(--vp-c-brand-1);
}
.svd-controls output {
  grid-column: 2;
  grid-row: 1 / span 2;
  min-width: 3.2rem;
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-2);
}
.svd-canvas {
  display: block;
  width: 100%;
  height: auto;
  margin: 0.8rem auto 0;
  overflow: visible;
}
.panel-title {
  fill: var(--vp-c-text-1);
  font-size: 16px;
  font-weight: 650;
}
.axis {
  stroke: var(--vp-c-divider);
  stroke-width: 1;
}
.unit-circle {
  fill: color-mix(in srgb, var(--vp-c-brand-1) 7%, transparent);
  stroke: var(--vp-c-brand-1);
  stroke-width: 2;
}
.basis-v1 {
  stroke: #2563eb;
  stroke-width: 1.5;
  stroke-dasharray: 5 4;
  opacity: 0.78;
}
.basis-v2 {
  stroke: #7c3aed;
  stroke-width: 1.5;
  stroke-dasharray: 5 4;
  opacity: 0.78;
}
.image-ellipse {
  fill: color-mix(in srgb, #2563eb 14%, transparent);
  stroke: #2563eb;
  stroke-width: 2.5;
}
.vector-input,
.vector-output {
  stroke: #ea580c;
  stroke-width: 3;
}
.point-input,
.point-output {
  fill: #ea580c;
}
.vector-label {
  font-size: 15px;
  font-weight: 700;
}
.blue-label { fill: #2563eb; }
.purple-label { fill: #7c3aed; }
.orange-label { fill: #ea580c; }
.mapping-label {
  fill: var(--vp-c-text-2);
  font-size: 13px;
}
.svd-readout {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem 1rem;
  align-items: center;
  font-size: 0.85rem;
  color: var(--vp-c-text-2);
}
.svd-readout span {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}
.legend-dot {
  width: 0.65rem;
  height: 0.65rem;
  display: inline-block;
  border-radius: 50%;
}
.orange-dot { background: #ea580c; }
.blue-dot { background: #2563eb; }
.purple-dot { background: #7c3aed; }
.length-readout {
  margin-left: auto;
  color: var(--vp-c-text-1);
  font-variant-numeric: tabular-nums;
}
.svd-hint {
  margin: 0.65rem 0 0;
  color: var(--vp-c-text-2);
  font-size: 0.88rem;
  line-height: 1.6;
}
@media (max-width: 640px) {
  .svd-demo { padding: 0.75rem; }
  .svd-canvas { min-width: 640px; }
  .svd-demo { overflow-x: auto; }
  .length-readout { margin-left: 0; }
}
</style>