<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import '../../node_modules/jsxgraph/distrib/jsxgraph.css'

const earthRadiusKm = 6371
const altitudeKm = 500
const earthMu = 3.986004418e14
const launchRadiusM = (earthRadiusKm + altitudeKm) * 1000
const circularSpeed = Math.sqrt(earthMu / launchRadiusM) / 1000
const escapeSpeed = Math.SQRT2 * circularSpeed
const speed = ref(5)
const boardElement = ref(null)

const status = computed(() => {
  const ratio = speed.value / circularSpeed
  if (Math.abs(ratio - 1) < 0.008) {
    return '初速度接近该高度的圆轨道速度，轨迹接近圆周。'
  }
  if (ratio < 1) {
    return '初速度低于圆轨道速度，轨迹向地球弯折；近地点若低于地表就会相交。'
  }
  if (speed.value < escapeSpeed) {
    return '初速度高于圆轨道速度但低于逃逸速度，轨道为椭圆。'
  }
  return '初速度达到或超过地球逃逸速度，轨迹为抛物线或双曲线。'
})

let JXG
let board
let orbitObjects = []
let resizeObserver

function derivative(state) {
  const [x, y, vx, vy] = state
  const r2 = x * x + y * y
  const invR3 = 1 / (r2 * Math.sqrt(r2))
  return [vx, vy, -x * invR3, -y * invR3]
}

function addScaled(state, slope, factor) {
  return state.map((value, index) => value + slope[index] * factor)
}

function rk4Step(state, dt) {
  const k1 = derivative(state)
  const k2 = derivative(addScaled(state, k1, dt / 2))
  const k3 = derivative(addScaled(state, k2, dt / 2))
  const k4 = derivative(addScaled(state, k3, dt))
  return state.map((value, index) => value + dt * (
    k1[index] + 2 * k2[index] + 2 * k3[index] + k4[index]
  ) / 6)
}

function calculateOrbit() {
  // Units: launch radius and circular speed at launch are both normalized to 1.
  const speedRatio = speed.value / circularSpeed
  const earthRadius = earthRadiusKm / (earthRadiusKm + altitudeKm)
  const energy = speedRatio ** 2 / 2 - 1
  const period = energy < 0
    ? 2 * Math.PI * (-1 / (2 * energy)) ** 1.5
    : Infinity
  const maxTime = Math.min(period, 36)
  const dt = 0.0025
  const stride = 4
  const pointsX = [1]
  const pointsY = [0]
  let previous = [1, 0, 0, speedRatio]
  let collided = false
  let leftFrame = false

  for (let step = 1; step <= Math.ceil(maxTime / dt); step += 1) {
    const current = rk4Step(previous, dt)
    const radius = Math.hypot(current[0], current[1])

    if (radius <= earthRadius) {
      const previousRadius = Math.hypot(previous[0], previous[1])
      const fraction = (previousRadius - earthRadius) / (previousRadius - radius)
      pointsX.push(previous[0] + fraction * (current[0] - previous[0]))
      pointsY.push(previous[1] + fraction * (current[1] - previous[1]))
      collided = true
      break
    }

    if (step % stride === 0 || radius >= 2.9 || step === Math.ceil(maxTime / dt)) {
      pointsX.push(current[0])
      pointsY.push(current[1])
    }
    previous = current

    if (radius >= 2.9) {
      leftFrame = true
      break
    }
  }

  return { pointsX, pointsY, collided, leftFrame, energy }
}

function removeOrbitObjects() {
  if (board && orbitObjects.length) board.removeObject(orbitObjects)
  orbitObjects = []
}

function drawOrbit() {
  if (!JXG || !board) return
  const { pointsX, pointsY, collided, leftFrame, energy } = calculateOrbit()
  board.suspendUpdate()
  removeOrbitObjects()
  orbitObjects.push(board.create('curve', [pointsX, pointsY], {
    strokeColor: '#d14b3f',
    strokeWidth: 3,
    fixed: true,
    highlight: false,
  }))
  const end = pointsX.length - 1
  orbitObjects.push(board.create('point', [pointsX[end], pointsY[end]], {
    name: '',
    withLabel: false,
    size: 4,
    fillColor: collided ? '#c24132' : '#172b4d',
    strokeColor: '#fff',
    fixed: true,
    highlight: false,
  }))
  board.unsuspendUpdate()

  if (collided) return '轨迹与地表相交'
  if (energy >= 0) return leftFrame ? '逃逸轨迹已超出当前显示范围' : '地球逃逸轨迹'
  if (leftFrame) return '椭圆轨道较大，已超出当前显示范围'
  return '闭合椭圆轨道'
}

function initializeBoard(JXGModule) {
  JXG = JXGModule.default ?? JXGModule
  board = JXG.JSXGraph.initBoard(boardElement.value, {
    boundingbox: [-3, 3, 3, -3],
    axis: false,
    showNavigation: false,
    showCopyright: false,
    keepAspectRatio: true,
    pan: { enabled: false },
    zoom: { enabled: false },
  })

  const earthRadius = earthRadiusKm / (earthRadiusKm + altitudeKm)
  board.create('circle', [[0, 0], 1], {
    strokeColor: '#2f855a',
    strokeWidth: 1.5,
    dash: 2,
    fillOpacity: 0,
    fixed: true,
    highlight: false,
  })
  board.create('circle', [[0, 0], earthRadius], {
    strokeColor: '#1d5b83',
    strokeWidth: 2,
    fillColor: '#4b9ac4',
    fillOpacity: 0.9,
    fixed: true,
    highlight: false,
  })
  board.create('text', [-0.19, -0.02, '地球'], {
    fontSize: 18,
    strokeColor: '#fff',
    fixed: true,
    highlight: false,
  })
  board.create('segment', [[earthRadius, 0], [1, 0]], {
    strokeColor: '#5b6573',
    strokeWidth: 2,
    fixed: true,
    highlight: false,
  })
  board.create('text', [1.04, -0.1, `高度 ${altitudeKm} km`], {
    fontSize: 13,
    fixed: true,
    highlight: false,
  })
  board.create('point', [1, 0], {
    name: '发射点',
    size: 3,
    fixed: true,
    highlight: false,
  })
  board.create('arrow', [[1.03, 0.03], [1.03, 0.45]], {
    strokeColor: '#2563eb',
    strokeWidth: 2.5,
    fixed: true,
    highlight: false,
  })
  board.create('text', [1.09, 0.32, 'v₀'], {
    fontSize: 16,
    strokeColor: '#2563eb',
    fixed: true,
    highlight: false,
  })
  board.create('arrow', [[0.96, 0], [0.68, 0]], {
    strokeColor: '#b84036',
    strokeWidth: 2,
    fixed: true,
    highlight: false,
  })
  board.create('text', [0.61, 0.12, '引力'], {
    fontSize: 13,
    strokeColor: '#b84036',
    fixed: true,
    highlight: false,
  })
  return drawOrbit()
}

const orbitState = ref('')

watch(speed, () => {
  const result = drawOrbit()
  if (result) orbitState.value = result
})

onMounted(async () => {
  try {
    const module = await import('jsxgraph')
    orbitState.value = initializeBoard(module)
    resizeObserver = new ResizeObserver(() => {
      if (board && boardElement.value) {
        board.resizeContainer(boardElement.value.clientWidth, boardElement.value.clientHeight, true)
      }
    })
    resizeObserver.observe(boardElement.value)
  } catch (error) {
    console.error(error)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  if (board && JXG) JXG.JSXGraph.freeBoard(board)
})
</script>

<template>
  <section class="orbit-speed-demo">
    <div class="speed-control">
      <label for="orbit-speed">
        切向初速度
        <strong>{{ speed.toFixed(2) }} km/s</strong>
      </label>
      <input
        id="orbit-speed"
        v-model.number="speed"
        type="range"
        min="5"
        max="11.5"
        step="0.05"
        :style="{ '--critical-position': `${((circularSpeed - 5) / (11.5 - 5)) * 100}%` }"
      >
      <div class="speed-marks"><span>5 km/s</span><span class="critical">圆轨道速度 {{ circularSpeed.toFixed(2) }} km/s</span><span>11.5 km/s</span></div>
      <p>{{ status }}</p>
    </div>
    <div ref="boardElement" class="orbit-board jxgbox" />
    <p class="note">
      发射点设在地表上方 {{ altitudeKm }} km，初速度沿切线方向。轨迹按地球反平方引力数值积分，忽略大气阻力和地球自转；地球半径与轨迹比例一致。
      超过圆轨道速度后会形成椭圆，达到逃逸速度后转为开放轨迹。
    </p>
    <p v-if="orbitState" class="orbit-state">当前轨迹：{{ orbitState }}</p>
  </section>
</template>

<style scoped>
.orbit-speed-demo {
  margin: 1.25rem 0;
  padding: 1rem 1.1rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--vp-c-bg-soft);
}

.speed-control label {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.4rem 1rem;
  font-weight: 600;
}

.speed-control strong { color: var(--vp-c-brand-1); font-variant-numeric: tabular-nums; }
.speed-control input {
  display: block;
  width: 100%;
  margin: 0.6rem 0 0.2rem;
  accent-color: var(--vp-c-brand-1);
  background: linear-gradient(to right, var(--vp-c-brand-1) 0 var(--critical-position), var(--vp-c-divider) var(--critical-position) 100%);
}

.speed-marks {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  color: var(--vp-c-text-2);
  font-size: 0.8rem;
}

.speed-marks .critical { color: var(--vp-c-brand-1); font-weight: 600; }
.speed-control p, .note, .orbit-state { color: var(--vp-c-text-2); font-size: 0.9rem; line-height: 1.6; }
.orbit-board { width: 100%; height: clamp(320px, 72vw, 560px); margin: 0.8rem 0; border-color: var(--vp-c-divider); background: var(--vp-c-bg); }
.note, .orbit-state { margin: 0.4rem 0; }
</style>
