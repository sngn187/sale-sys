<script setup>
import { computed, ref } from 'vue'
import { displayDate, money } from './sales.js'

const props = defineProps({ buckets: { type: Array, required: true } })
const active = ref(null)
const width = 720
const height = 210
const left = 54
const right = 692
const top = 16
const bottom = 176

const chart = computed(() => {
  const peak = Math.max(0, ...props.buckets.map((bucket) => bucket.value))
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(peak / 4, 1)))
  const interval = peak ? Math.ceil(peak / 4 / magnitude) * magnitude : 2500
  const points = props.buckets.map((bucket, index, buckets) => ({
    ...bucket,
    x: left + ((index + 0.5) / buckets.length) * (right - left),
    y: bottom - (bucket.value / (interval * 4)) * (bottom - top),
  }))
  const line = points.map((point) => `${point.x},${point.y}`).join(' ')
  const area = points.length ? `${points[0].x},${bottom} ${line} ${points.at(-1).x},${bottom}` : ''
  return { points, line, area, interval }
})

const shortMoney = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1,
})
const tooltip = computed(() => chart.value.points[active.value])
const labelEvery = computed(() => Math.max(1, Math.ceil(chart.value.points.length / 6)))
const rangeLabel = (point) => point.start === point.end
  ? displayDate(point.start)
  : `${displayDate(point.start)} – ${displayDate(point.end)}`
</script>

<template>
  <div class="chart" @mouseleave="active = null">
    <svg :viewBox="`0 0 ${width} ${height}`" role="group" aria-label="Paid revenue by date">
      <defs>
        <linearGradient id="revenue-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="#37b99c" stop-opacity=".24" />
          <stop offset="100%" stop-color="#37b99c" stop-opacity=".025" />
        </linearGradient>
      </defs>
      <g v-for="index in 5" :key="index">
        <text x="42" :y="top + (index - 1) * 40 + 4" text-anchor="end" class="chart-label">
          {{ shortMoney.format(chart.interval * (5 - index) / 100) }}
        </text>
        <line :x1="left" :x2="right" :y1="top + (index - 1) * 40" :y2="top + (index - 1) * 40"
          stroke="#e9edf2" :stroke-dasharray="index === 5 ? undefined : '4 4'" />
      </g>
      <polygon :points="chart.area" fill="url(#revenue-fill)" />
      <polyline :points="chart.line" fill="none" stroke="#0b977b" stroke-width="3.2" stroke-linejoin="round"
        stroke-linecap="round" vector-effect="non-scaling-stroke" />
      <g v-for="(point, index) in chart.points" :key="point.start">
        <text v-if="index % labelEvery === 0 || index === chart.points.length - 1"
          :x="point.x" y="199" text-anchor="middle" class="chart-label">
          {{ displayDate(point.start) }}
        </text>
        <line v-if="active === index" :x1="point.x" :x2="point.x" :y1="top" :y2="bottom"
          stroke="#85c6b8" stroke-dasharray="4 4" />
        <circle :cx="point.x" :cy="point.y" :r="active === index ? 5 : 3" fill="white" stroke="#0b977b" stroke-width="2" />
        <rect :x="left + index * (right - left) / chart.points.length" :y="top"
          :width="(right - left) / chart.points.length" :height="bottom - top + 15"
          fill="transparent" tabindex="0" role="img" :aria-label="`${rangeLabel(point)}, ${money(point.value)}`"
          @mouseenter="active = index" @focus="active = index" @blur="active = null" />
      </g>
    </svg>
    <div v-if="tooltip" class="chart-tooltip" :style="{ left: `${Math.min(85, Math.max(17, tooltip.x / width * 100))}%` }"
      aria-hidden="true">
      <span>{{ rangeLabel(tooltip) }}</span>
      <strong>{{ money(tooltip.value) }}</strong>
    </div>
  </div>
</template>
