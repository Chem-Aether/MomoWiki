<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import '../../node_modules/jsxgraph/distrib/jsxgraph.css'

const props = defineProps({ kind: { type: String, required: true } })
const host = ref(null)
let board
let JXG
let resizeObserver

const ink = '#334155'
const muted = '#64748b'
const blue = '#2563eb'
const teal = '#0f9b8e'
const orange = '#e58a16'
const pink = '#d94f79'
const purple = '#7c3aed'

function point(x, y, name, color = ink, labelOffset = [7, 7]) {
  return board.create('point', [x, y], {
    name, size: 3.5, strokeColor: color, fillColor: color,
    fixed: true, showInfobox: false, highlight: false, withLabel: !!name,
    label: { color: ink, fontSize: 15, offset: labelOffset },
  })
}

function line(a, b, color = muted, width = 1.5, dash = 0, lastArrow = false) {
  return board.create('segment', [a, b], {
    strokeColor: color, strokeWidth: width, dash,
    lastArrow: lastArrow ? { type: 2, size: 6 } : false,
    fixed: true, highlight: false,
  })
}

function text(x, y, label, color = ink, size = 15, anchorX = 'left') {
  return board.create('text', [x, y, label], {
    fixed: true, parse: false, highlight: false, anchorX,
    cssStyle: `font-family: Inter, "Microsoft YaHei", sans-serif; color:${color}; font-size:${size}px; font-weight:500; white-space:nowrap;`,
  })
}

function curve(xf, yf, from, to, color, width = 2.5, dash = 0) {
  return board.create('curve', [xf, yf, from, to], {
    strokeColor: color, strokeWidth: width, dash,
    fixed: true, highlight: false, numberPoints: 240,
  })
}

function arc(cx, cy, radius, start, end, color = orange, width = 2.5) {
  return curve(t => cx + radius * Math.cos(t), t => cy + radius * Math.sin(t), start, end, color, width)
}

function ellipse(cx, cy, a, b, color = blue, width = 2.5) {
  return curve(t => cx + a * Math.cos(t), t => cy + b * Math.sin(t), 0, 2 * Math.PI, color, width)
}

function drawInPlane() {
  const cx = 0, cy = 0, a = 3.2, e = 0.68, b = a * Math.sqrt(1 - e * e)
  const c = a * e, f1 = cx - c, f2 = cx + c, p = a * (1 - e * e)
  const omega = 0.85, nu = 1.25
  ellipse(cx, cy, a, b)
  line([-4.35, cy], [4.5, cy], '#94a3b8', 1.2, 0, true)
  line([cx, -2.78], [cx, 2.78], '#94a3b8', 1.2, 0, true)
  // Keep the ellipse dimensions on the left; reserve the right focus for the angular geometry.
  line([cx, cy], [cx - a, cy], blue, 2)
  line([cx, cy], [cx, cy + b], teal, 2)
  line([f2, cy], [cx + a, cy], orange, 1.7)
  line([f1, -p], [f1, p], pink, 1.8)
  const rn = p / (1 + e * Math.cos(omega))
  const nx = f2 + rn * Math.cos(omega), ny = -rn * Math.sin(omega)
  const rs = p / (1 + e * Math.cos(nu))
  const sx = f2 + rs * Math.cos(nu), sy = rs * Math.sin(nu)
  line([f2, cy], [nx, ny], teal, 2.4)
  line([f2, cy], [sx, sy], blue, 2.4)
  arc(f2, cy, 0.62, -omega, 0, pink)
  arc(f2, cy, 0.82, 0, nu, purple)
  point(cx, cy, 'O', ink, [9, -18]); point(f1, cy, 'F₁', ink, [-20, 10]); point(f2, cy, 'F₂', orange, [-22, 12])
  point(cx + a, cy, 'A', ink, [9, 5]); point(cx, cy + b, 'B', ink, [12, -16]); point(cx - a, cy, 'C', ink, [-19, 8]); point(cx, cy - b, 'D', ink, [9, 10])
  point(f1, p, 'E', pink, [-20, 10]); point(f1, -p, 'G', pink, [-20, -10])
  point(nx, ny, 'N', teal, [10, -15]); point(sx, sy, 'S', blue, [9, 8])
  text(f2 + 0.70, -0.48, 'ω', pink, 16); text(f2 + 0.48, 0.27, 'ν', purple, 16)
  text(4.48, -0.22, 'x'); text(-0.28, 2.88, 'y')
}

function drawOrientation() {
  // Top view: reference plane is the page; node direction makes Ω with X.
  line([-4.4, 0], [-0.25, 0], '#94a3b8', 1.4, 0, true)
  line([-2.35, -1.8], [-2.35, 1.8], '#cbd5e1', 1.2, 0, true)
  const om = Math.PI / 4
  const nx = -2.35 + 1.55 * Math.cos(om), ny = 1.55 * Math.sin(om)
  line([-2.35, 0], [-2.35 + 1.75 * Math.cos(om), 1.75 * Math.sin(om)], teal, 2.7)
  line([-4.0, -1.65], [-0.7, 1.65], blue, 2.4)
  arc(-2.35, 0, 0.82, 0, om, orange)
  point(-2.35, 0, 'O', ink, [-16, -19]); point(nx, ny, 'N', teal, [-18, 9])
  text(-1.55, 0.43, 'Ω', orange, 17); text(-0.42, 0.22, 'X'); text(-2.25, 1.78, 'Y')
  // Side view: the dihedral angle between planes.
  line([0.35, 0], [4.5, 0], '#94a3b8', 1.5, 0, true)
  line([0.55, -1.65], [4.35, 1.65], blue, 2.7)
  line([2.45, -1.8], [2.45, 1.85], '#cbd5e1', 1.2, 2, true)
  const incl = Math.atan(1.65 / 1.9)
  arc(2.45, 0, 0.82, 0, incl, pink)
  point(2.45, 0, 'O', ink, [-15, -19])
  text(3.48, 0.43, 'i', pink, 17); text(4.35, 0.22, "X′"); text(2.56, 1.78, 'Z')
}

function drawAnomaly() {
  const ox = 0, oy = 0, a = 2.85, e = 0.72, b = a * Math.sqrt(1 - e * e), E = 1.08
  const f2 = ox + a * e
  const M = E - e * Math.sin(E)
  curve(t => ox + a * Math.cos(t), t => oy + a * Math.sin(t), 0, 2 * Math.PI, '#b6c2cf', 1.6, 2)
  ellipse(ox, oy, a, b, teal, 2.5)
  const ex = ox + a * Math.cos(E), ey = oy + a * Math.sin(E)
  const ellipseY = oy + b * Math.sin(E)
  const tx = ox + a * Math.cos(M), ty = oy + a * Math.sin(M)
  const nu = Math.atan2(ellipseY - oy, ex - f2)
  line([-4.3, oy], [4.3, oy], '#94a3b8', 1.2, 0, true)
  line([ox, oy], [ex, oy], '#94a3b8', 1.2, 1)
  line([ex, ey], [ex, oy], purple, 1.5, 1)
  const rightAngle = 0.13
  line([ex, oy + rightAngle], [ex + rightAngle, oy + rightAngle], '#64748b', 1.2)
  line([ex + rightAngle, oy + rightAngle], [ex + rightAngle, oy], '#64748b', 1.2)
  line([ox, oy], [ex, ey], purple, 2.3); arc(ox, oy, 0.72, 0, E, purple)
  line([ox, oy], [tx, ty], orange, 2.1); arc(ox, oy, 1.12, 0, M, orange)
  line([f2, oy], [ox + a, oy], orange, 2.2)
  line([f2, oy], [ex, ellipseY], blue, 2.3)
  arc(f2, oy, 0.56, 0, nu, pink)
  point(ox, oy, 'O', ink, [-15, -18]); point(ex, ey, 'Q', purple, [8, 8]); point(ex, ellipseY, 'S', teal, [8, -17]); point(tx, ty, 'T', orange, [8, 8])
  point(f2, oy, 'F₂', orange, [9, -18]); point(ox + a, oy, 'A', ink, [9, 8])
  const nuMid = nu / 2
  text(ox + 0.38, oy + 0.32, 'E', purple, 16)
  text(ox + 0.96 * Math.cos(M / 2), oy + 0.96 * Math.sin(M / 2), 'M', orange, 16)
  text(f2 + 0.76 * Math.cos(nuMid), oy + 0.76 * Math.sin(nuMid), 'ν', pink, 16)
  text(3.85, -0.22, '+x', muted, 13)
}

function draw() {
  board = JXG.JSXGraph.initBoard(host.value, {
    boundingbox: [-5, 3, 5, -3], axis: false, grid: false, keepAspectRatio: true,
    showNavigation: false, showCopyright: false,
    pan: { enabled: false }, zoom: { enabled: false }, keyboard: { enabled: false },
    resize: { enabled: true }, renderer: 'svg',
  })
  board.suspendUpdate()
  const drawings = {
    inplane: drawInPlane,
    orientation: drawOrientation,
    anomaly: drawAnomaly,
  }
  drawings[props.kind]?.()
  board.unsuspendUpdate()
}

onMounted(async () => {
  const module = await import('jsxgraph')
  JXG = module.default ?? module
  draw()
  resizeObserver = new ResizeObserver(() => board?.resizeContainer(host.value.clientWidth, host.value.clientHeight, true))
  resizeObserver.observe(host.value)
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  if (board && JXG) JXG.JSXGraph.freeBoard(board)
})
</script>

<template>
  <figure class="orbit-parameter-figure">
    <div ref="host" class="orbit-parameter-board" :aria-label="`轨道参数二维示意图：${kind}`" />
  </figure>
</template>

<style scoped>
.orbit-parameter-figure {
  margin: 1.25rem auto 1.75rem;
  padding: 0.55rem 0.65rem 0.35rem;
  max-width: 820px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
}
.orbit-parameter-board { width: 100%; height: clamp(260px, 44vw, 390px); }
.orbit-parameter-figure :deep(.jxgbox) { border: 0; background: transparent; }
</style>
