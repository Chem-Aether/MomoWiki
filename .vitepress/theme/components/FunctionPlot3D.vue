<template>
  <figure class="function-plot-3d">
    <div ref="host" class="function-plot-3d__host"></div>
    <figcaption v-if="caption">{{ caption }}</figcaption>
  </figure>
</template>

<script setup>
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps({
  points: { type: Array, default: () => [] },
  vectors: { type: Array, default: () => [] },
  axisLabels: { type: Array, default: () => ['z₁', 'z₂', 'z₃'] },
  surfaces: { type: Array, default: () => [] },
  planes: { type: Array, default: () => [] },
  xDomain: { type: Array, default: () => [-2, 2] },
  yDomain: { type: Array, default: () => [-2, 2] },
  zDomain: { type: Array, default: () => [-2, 2] },
  caption: { type: String, default: '' }
})

const host = ref(null)
let plotly
let resizeObserver

function buildTraces() {
  const traces = []
  for (const vector of props.vectors) {
    const start = vector.origin || [0, 0, 0]
    const end = start.map((value, index) => value + vector.direction[index])
    const color = vector.color || '#2563eb'
    traces.push({ type: 'scatter3d', mode: 'lines', x: [start[0], end[0]], y: [start[1], end[1]], z: [start[2], end[2]], line: { color, width: 6 }, name: vector.label, showlegend: Boolean(vector.label), hovertemplate: `${vector.label || ''}<br>(%{x:.2f}, %{y:.2f}, %{z:.2f})<extra></extra>` })
    traces.push({ type: 'cone', x: [end[0]], y: [end[1]], z: [end[2]], u: [vector.direction[0]], v: [vector.direction[1]], w: [vector.direction[2]], anchor: 'tip', sizemode: 'absolute', sizeref: 0.35, colorscale: [[0, color], [1, color]], showscale: false, hoverinfo: 'skip' })
  }
  const groups = new Map()
  for (const point of props.points) {
    const key = `${point.label || ''}|${point.color || '#2563eb'}`
    if (!groups.has(key)) groups.set(key, { x: [], y: [], z: [], name: point.label || undefined, color: point.color || '#2563eb', size: point.size || 3 })
    const group = groups.get(key)
    group.x.push(point.x); group.y.push(point.y); group.z.push(point.z)
  }
  for (const group of groups.values()) {
    traces.push({ type: 'scatter3d', mode: 'markers', x: group.x, y: group.y, z: group.z, name: group.name, showlegend: Boolean(group.name), marker: { size: group.size, color: group.color, opacity: 0.95, line: { color: '#fff', width: 0.5 } }, hovertemplate: `${props.axisLabels[0]}=%{x:.2f}<br>${props.axisLabels[1]}=%{y:.2f}<br>${props.axisLabels[2]}=%{z:.2f}<extra></extra>` })
  }
  for (const plane of props.planes) {
    const vertices = plane.vertices
    traces.push({ type: 'mesh3d', x: vertices.map(v => v[0]), y: vertices.map(v => v[1]), z: vertices.map(v => v[2]), i: [0, 0], j: [1, 2], k: [2, 3], name: plane.label || '线性分隔平面', showlegend: Boolean(plane.label), opacity: plane.opacity ?? 0.3, color: plane.color || '#3b82f6', flatshading: true, hoverinfo: 'skip' })
  }
  for (const surface of props.surfaces) {
    const [xmin, xmax] = surface.xDomain || props.xDomain
    const [ymin, ymax] = surface.yDomain || props.yDomain
    const n = surface.resolution || 40
    const evaluate = new Function('x', 'y', `return (${surface.fn})`)
    const x = Array.from({ length: n }, (_, i) => xmin + (xmax - xmin) * i / (n - 1))
    const y = Array.from({ length: n }, (_, i) => ymin + (ymax - ymin) * i / (n - 1))
    const z = y.map(yy => x.map(xx => evaluate(xx, yy)))
    traces.push({ type: 'surface', x, y, z, name: surface.label || '函数曲面', showscale: false, opacity: surface.opacity ?? 0.75, colorscale: surface.colorscale || [[0, surface.color || '#60a5fa'], [1, surface.color || '#60a5fa']], hovertemplate: 'x=%{x:.2f}<br>y=%{y:.2f}<br>z=%{z:.2f}<extra></extra>' })
  }
  return traces
}

async function render() {
  if (!host.value) return
  if (!plotly) {
    const module = await import('plotly.js-dist')
    plotly = module.default || module
  }
  const layout = {
    autosize: true,
    margin: { l: 0, r: 0, t: 12, b: 0 },
    paper_bgcolor: 'rgba(0,0,0,0)',
    showlegend: true,
    legend: { orientation: 'h', x: 0.5, xanchor: 'center', y: -0.05 },
    scene: {
      xaxis: { title: props.axisLabels[0], range: props.xDomain, zeroline: true, gridcolor: '#e2e8f0' },
      yaxis: { title: props.axisLabels[1], range: props.yDomain, zeroline: true, gridcolor: '#e2e8f0' },
      zaxis: { title: props.axisLabels[2], range: props.zDomain, zeroline: true, gridcolor: '#e2e8f0' },
      aspectmode: 'data', camera: { eye: { x: 1.55, y: 1.55, z: 1.2 } }, dragmode: 'orbit'
    }
  }
  await plotly.react(host.value, buildTraces(), layout, { responsive: true, displayModeBar: false, displaylogo: false })
}

onMounted(() => {
  render()
  resizeObserver = new ResizeObserver(() => plotly?.Plots.resize(host.value))
  resizeObserver.observe(host.value)
})
watch(() => [props.points, props.vectors, props.axisLabels, props.surfaces, props.planes, props.xDomain, props.yDomain, props.zDomain], render)
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  if (plotly && host.value) plotly.purge(host.value)
})
</script>

<style scoped>
.function-plot-3d { margin: 1.25rem auto 1.75rem; max-width: 780px; }
.function-plot-3d__host { width: 100%; height: 460px; min-height: 360px; }
.function-plot-3d figcaption { margin-top: .5rem; text-align: center; color: var(--vp-c-text-2); }
</style>
