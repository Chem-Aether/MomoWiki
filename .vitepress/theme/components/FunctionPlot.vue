<template>
  <figure class="function-plot">
    <div ref="plotTarget" class="function-plot__canvas"></div>
    <div v-if="legendItems.length" class="function-plot__legend">
      <span v-for="(item, index) in legendItems" :key="index" class="function-plot__legend-item">
        <i
          :class="{
            'function-plot__legend-marker': item.graphType === 'scatter',
            'function-plot__legend-marker--x': item.marker === 'x'
          }"
          :style="{
            backgroundColor: item.graphType === 'scatter' ? 'transparent' : (item.color || palette[index % palette.length]),
            borderColor: item.color || palette[index % palette.length],
            '--marker-color': item.color || palette[index % palette.length]
          }"
        ></i>{{ item.label }}
      </span>
    </div>
    <figcaption v-if="caption">{{ caption }}</figcaption>
  </figure>
</template>

<script setup>
import { onMounted, onBeforeUnmount, ref, watch, nextTick, computed } from 'vue'

const props = defineProps({
  fn: { type: String, default: '' },
  functions: { type: Array, default: () => [] },
  series: { type: Array, default: () => [] },
  xDomain: { type: Array, default: () => [-6, 6] },
  yDomain: { type: Array, default: () => [-0.1, 1.1] },
  height: { type: Number, default: 320 },
  pointRadius: { type: Number, default: 4 },
  caption: { type: String, default: '' }
})

const palette = ['#2563eb', '#dc2626', '#16a34a', '#9333ea']
const legendItems = computed(() => [...props.functions, ...props.series].filter(item => item.label))
const plotTarget = ref(null)
let plotter
let resizeObserver

async function draw() {
  await nextTick()
  if (!plotTarget.value) return
  const { default: functionPlot } = await import('function-plot')
  plotTarget.value.replaceChildren()
  const plotSize = Math.max(280, Math.min(plotTarget.value.clientWidth, props.height))
  const functionData = props.functions.length
    ? props.functions.map((curve, index) => ({ ...curve, color: curve.color || palette[index % palette.length] }))
    : (props.fn ? [{ fn: props.fn, color: '#3eaf7c' }] : [])
  plotter = functionPlot({
    target: plotTarget.value,
    width: plotSize,
    height: plotSize,
    xAxis: { domain: props.xDomain },
    yAxis: { domain: props.yDomain },
    disableZoom: true,
    grid: true,
    data: [...functionData, ...props.series]
  })
  props.series.forEach((series, index) => {
    const points = plotTarget.value.querySelectorAll(`.scatter-${functionData.length + index}`)
    points.forEach(point => {
      if (series.marker === 'x') {
        const cx = Number(point.getAttribute('cx'))
        const cy = Number(point.getAttribute('cy'))
        const radius = props.pointRadius * 1.2
        const cross = document.createElementNS('http://www.w3.org/2000/svg', 'path')
        cross.setAttribute('d', `M ${cx - radius} ${cy - radius} L ${cx + radius} ${cy + radius} M ${cx + radius} ${cy - radius} L ${cx - radius} ${cy + radius}`)
        cross.setAttribute('fill', 'none')
        cross.setAttribute('stroke', series.color || '#2563eb')
        cross.setAttribute('stroke-width', String(Math.max(2, props.pointRadius * 0.45)))
        cross.setAttribute('stroke-linecap', 'round')
        cross.setAttribute('class', point.getAttribute('class') || '')
        point.replaceWith(cross)
      } else {
        point.setAttribute('r', props.pointRadius)
      }
    })
  })
  // function-plot still installs zoom gesture listeners with disableZoom enabled.
  plotter.draggable.on('.zoom', null)
}

onMounted(() => {
  draw()
  resizeObserver = new ResizeObserver(draw)
  resizeObserver.observe(plotTarget.value)
})

watch(() => [props.fn, props.functions, props.series, props.xDomain, props.yDomain, props.height, props.pointRadius], draw)
onBeforeUnmount(() => resizeObserver?.disconnect())
</script>

<style scoped>
.function-plot { margin: 1.5rem 0; }
.function-plot__canvas { width: 100%; min-height: 280px; display: flex; justify-content: center; }
.function-plot__legend { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem 1rem; margin-top: 0.4rem; font-size: 0.85rem; }
.function-plot__legend-item { display: inline-flex; align-items: center; gap: 0.35rem; }
.function-plot__legend-item i { display: inline-block; width: 0.9rem; height: 0.18rem; border-radius: 2px; }
.function-plot__legend-item i.function-plot__legend-marker { width: 0.62rem; height: 0.62rem; border: 1.5px solid; border-radius: 50%; }
.function-plot__legend-item i.function-plot__legend-marker--x { position: relative; width: 0.8rem; height: 0.8rem; border: 0; border-radius: 0; }
.function-plot__legend-item i.function-plot__legend-marker--x::before { content: '×'; position: absolute; inset: -0.2rem 0 0; color: var(--marker-color); font-size: 1.1rem; font-style: normal; line-height: 1; text-align: center; }
.function-plot figcaption { margin-top: 0.5rem; color: var(--vp-c-text-2); text-align: center; font-size: 0.9rem; }
</style>
