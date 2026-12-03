<script setup lang="ts">
import { Handle, Position } from '@vue-flow/core';
import type { GraphNode } from '../types/graph';

defineProps<{
  data: GraphNode & { dimmed?: boolean; selected?: boolean };
}>();
</script>

<template>
  <div
    class="star-node"
    :class="[
      `kind-${data.kind}`,
      `status-${data.status}`,
      { dimmed: data.dimmed, selected: data.selected },
    ]"
  >
    <Handle id="t-left" type="target" :position="Position.Left" class="center-handle" />
    <Handle id="t-top" type="target" :position="Position.Top" class="center-handle" />
    <Handle id="t-bottom" type="target" :position="Position.Bottom" class="center-handle" />

    <div class="emblem-stage">
      <!-- 0. WEEK: Precision IC Microchip / PCB Bus Junction -->
      <svg
        v-if="data.kind === 'week'"
        class="svg-week"
        viewBox="0 0 64 64"
      >
        <!-- Top & Bottom IC Pin Leads -->
        <g :stroke="data.status === 'upcoming' ? 'var(--text-faint)' : 'var(--text-ink)'" stroke-width="1.3" stroke-linecap="round">
          <line x1="24" y1="11" x2="24" y2="17" />
          <line x1="32" y1="11" x2="32" y2="17" />
          <line x1="40" y1="11" x2="40" y2="17" />
          <line x1="24" y1="47" x2="24" y2="53" />
          <line x1="32" y1="47" x2="32" y2="53" />
          <line x1="40" y1="47" x2="40" y2="53" />
        </g>

        <!-- Left & Right Bus Solder Pads (where main timeline enters/exits) -->
        <g :stroke="data.status === 'upcoming' ? 'var(--text-faint)' : 'var(--text-ink)'" stroke-width="1.3">
          <line x1="9" y1="32" x2="17" y2="32" />
          <line x1="47" y1="32" x2="55" y2="32" />
          <circle cx="9" cy="32" r="2" fill="var(--bg-paper)" />
          <circle cx="55" cy="32" r="2" fill="var(--bg-paper)" />
        </g>

        <!-- IC Chip Package (Mounted vs Unpopulated PCB Footprint for upcoming) -->
        <rect
          x="17"
          y="17"
          width="30"
          height="30"
          rx="4"
          fill="var(--bg-paper)"
          :stroke="data.status === 'upcoming' ? 'var(--text-faint)' : 'var(--text-ink)'"
          stroke-width="1.6"
          :stroke-dasharray="data.status === 'upcoming' ? '3 3' : undefined"
        />

        <!-- Inner Silicon Die Frame -->
        <rect
          x="21"
          y="21"
          width="22"
          height="22"
          rx="2"
          fill="none"
          :stroke="data.status === 'upcoming' ? 'var(--text-dim)' : 'var(--text-subtle)'"
          stroke-width="0.9"
          stroke-opacity="0.65"
        />

        <!-- Pin-1 Orientation Dot -->
        <circle
          cx="23.5"
          cy="23.5"
          r="1.3"
          :fill="data.status === 'upcoming' ? 'var(--text-faint)' : 'var(--text-ink)'"
        />

        <!-- Week Code -->
        <text
          x="32"
          y="35.5"
          text-anchor="middle"
          font-size="10"
          font-weight="700"
          letter-spacing="0.04em"
          :fill="data.status === 'upcoming' ? 'var(--text-faint)' : 'var(--text-ink)'"
          class="font-mono"
        >
          {{ data.tech[0] }}
        </text>
      </svg>

      <!-- 1. TRACK: Monochrome Astronomical Compass Medallion -->
      <svg
        v-else-if="data.kind === 'track'"
        class="svg-track"
        viewBox="0 0 100 100"
      >
        <g class="spin-slow-cw">
          <circle
            cx="50"
            cy="50"
            r="34"
            fill="none"
            :stroke="data.status === 'upcoming' ? 'var(--text-faint)' : 'var(--text-ink)'"
            stroke-width="1.2"
            stroke-opacity="0.45"
            stroke-dasharray="14 6 2 6"
          />
          <circle
            v-if="data.status !== 'upcoming'"
            cx="84"
            cy="50"
            r="2.2"
            fill="var(--text-ink)"
          />
          <circle
            v-if="data.status !== 'upcoming'"
            cx="16"
            cy="50"
            r="2.2"
            fill="var(--text-ink)"
          />
        </g>

        <circle
          cx="50"
          cy="50"
          r="23"
          fill="var(--bg-paper)"
          :stroke="data.status === 'upcoming' ? 'var(--text-faint)' : 'var(--text-ink)'"
          stroke-width="1.6"
        />

        <g class="spin-slow-ccw">
          <rect
            x="38"
            y="38"
            width="24"
            height="24"
            rx="2"
            fill="none"
            :stroke="data.status === 'upcoming' ? 'var(--text-faint)' : 'var(--text-subtle)'"
            stroke-width="1.1"
            stroke-opacity="0.65"
          />
          <rect
            x="38"
            y="38"
            width="24"
            height="24"
            rx="2"
            transform="rotate(45 50 50)"
            fill="none"
            :stroke="data.status === 'upcoming' ? 'var(--text-faint)' : 'var(--text-subtle)'"
            stroke-width="1.1"
            stroke-opacity="0.65"
          />
        </g>

        <path
          d="M50 18 L50 28 M50 72 L50 82 M18 50 L28 50 M72 50 L82 50"
          :stroke="data.status === 'upcoming' ? 'var(--text-faint)' : 'var(--text-ink)'"
          stroke-width="1.4"
          stroke-linecap="round"
        />

        <circle
          cx="50"
          cy="50"
          r="6"
          :fill="data.status === 'upcoming' ? 'var(--text-faint)' : 'var(--text-ink)'"
        />
        <circle
          cx="50"
          cy="50"
          r="2.2"
          fill="var(--bg-paper)"
        />
      </svg>

      <!-- 2. SIDE PROJECT: Monochrome Sacred-Geometry Star Beacon -->
      <svg
        v-else-if="data.kind === 'project'"
        class="svg-project"
        viewBox="0 0 100 100"
      >
        <g class="spin-slow-cw">
          <circle
            cx="50"
            cy="50"
            r="35"
            fill="none"
            stroke="var(--text-subtle)"
            stroke-width="1.15"
            stroke-opacity="0.45"
            stroke-dasharray="18 8 3 8"
          />
          <circle cx="50" cy="15" r="2.2" fill="var(--text-ink)" />
          <circle cx="50" cy="85" r="2.2" fill="var(--text-ink)" />
        </g>

        <rect
          x="33"
          y="33"
          width="34"
          height="34"
          transform="rotate(45 50 50)"
          fill="var(--bg-paper)"
          stroke="var(--text-ink)"
          stroke-width="1.6"
        />

        <rect
          x="37"
          y="37"
          width="26"
          height="26"
          fill="none"
          stroke="var(--text-subtle)"
          stroke-width="1"
          stroke-opacity="0.55"
        />

        <path
          d="M50 12 L52.2 47.8 L88 50 L52.2 52.2 L50 88 L47.8 52.2 L12 50 L47.8 47.8 Z"
          fill="var(--text-ink)"
        />
        <circle cx="50" cy="50" r="3.6" fill="var(--bg-paper)" />
      </svg>

      <!-- 2.5 SERVICE: Monochrome Hexagonal Satellite Relay (Sub-service split from a Project) -->
      <svg
        v-else-if="data.kind === 'service'"
        class="svg-service"
        viewBox="0 0 64 64"
      >
        <g class="spin-slow-ccw">
          <circle
            cx="32"
            cy="32"
            r="24"
            fill="none"
            stroke="var(--text-subtle)"
            stroke-width="1.15"
            stroke-opacity="0.45"
            stroke-dasharray="10 6 2 6"
          />
          <circle cx="32" cy="8" r="1.8" fill="var(--text-ink)" />
        </g>

        <!-- Outer Hexagon Body -->
        <polygon
          points="32,14 47.6,23 47.6,41 32,50 16.4,41 16.4,23"
          fill="var(--bg-paper)"
          stroke="var(--text-ink)"
          stroke-width="1.55"
          stroke-linejoin="round"
        />

        <!-- Inner Hexagon Frame -->
        <polygon
          points="32,19 43.3,25.5 43.3,38.5 32,45 20.7,38.5 20.7,25.5"
          fill="none"
          stroke="var(--text-subtle)"
          stroke-width="0.95"
          stroke-opacity="0.6"
          stroke-linejoin="round"
        />

        <!-- Vertical & Horizontal Signal Ticks -->
        <path
          d="M32 19 L32 25 M32 39 L32 45 M20.7 32 L25 32 M39 32 L43.3 32"
          stroke="var(--text-subtle)"
          stroke-width="1.1"
          stroke-linecap="round"
        />

        <!-- Central Relay Core -->
        <circle cx="32" cy="32" r="4.6" fill="var(--text-ink)" />
        <circle cx="32" cy="32" r="1.8" fill="var(--bg-paper)" />
      </svg>

      <!-- 3. WORKSHOP: Monochrome Portal Node (Web) or Diamond Waypoint (Code) -->
      <svg
        v-else
        class="svg-workshop"
        viewBox="0 0 64 64"
      >
        <template v-if="data.previewUrl">
          <g class="spin-slow-cw">
            <circle
              cx="32"
              cy="32"
              r="22"
              fill="none"
              stroke="var(--text-subtle)"
              stroke-width="1.35"
              stroke-opacity="0.75"
              stroke-dasharray="20 12"
              stroke-linecap="round"
            />
            <circle cx="54" cy="32" r="2" fill="var(--text-ink)" />
          </g>
          <circle
            cx="32"
            cy="32"
            r="14"
            fill="var(--bg-paper)"
            stroke="var(--text-ink)"
            stroke-width="1.6"
          />
          <circle cx="32" cy="32" r="5.5" fill="var(--text-ink)" />
          <circle cx="32" cy="32" r="2" fill="var(--bg-paper)" />
        </template>

        <template v-else>
          <rect
            x="20"
            y="20"
            width="24"
            height="24"
            rx="3"
            transform="rotate(45 32 32)"
            fill="var(--bg-paper)"
            stroke="var(--text-ink)"
            stroke-width="1.5"
          />
          <rect
            x="26.5"
            y="26.5"
            width="11"
            height="11"
            rx="1.5"
            transform="rotate(45 32 32)"
            fill="var(--text-ink)"
          />
          <circle cx="32" cy="32" r="2" fill="var(--bg-paper)" />
        </template>
      </svg>
    </div>

    <div class="star-label-wrap" :class="`label-${data.kind}`">
      <span v-if="data.kind === 'project'" class="star-badge font-mono">
        SIDE · PROJECT
      </span>
      <span v-else-if="data.kind === 'service'" class="star-badge font-mono">
        SUB · SERVICE
      </span>
      <div class="star-title">{{ data.label }}</div>
    </div>

    <Handle id="s-right" type="source" :position="Position.Right" class="center-handle" />
    <Handle id="s-top" type="source" :position="Position.Top" class="center-handle" />
    <Handle id="s-bottom" type="source" :position="Position.Bottom" class="center-handle" />
  </div>
</template>

<style scoped>
.star-node {
  width: 100%;
  height: 100%;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: opacity 0.25s ease, transform 0.22s ease;
}

.star-node:hover {
  transform: scale(1.07);
}

.star-node.dimmed {
  opacity: 0.16;
}

.star-node.status-upcoming {
  opacity: 0.48;
}

.star-node.status-upcoming.dimmed {
  opacity: 0.12;
}

.emblem-stage {
  position: relative;
  width: 84px;
  height: 84px;
  display: grid;
  place-items: center;
}

.svg-week {
  width: 58px;
  height: 58px;
}

.svg-track {
  width: 78px;
  height: 78px;
}

.svg-project {
  width: 82px;
  height: 82px;
}

.svg-service {
  width: 60px;
  height: 60px;
  animation: floatGentle 4.8s ease-in-out infinite;
}

.svg-workshop {
  width: 56px;
  height: 56px;
  animation: floatGentle 4.6s ease-in-out infinite;
}

.star-node.selected .svg-track,
.star-node.selected .svg-project,
.star-node.selected .svg-service,
.star-node.selected .svg-workshop {
  filter: drop-shadow(0 6px 14px rgba(24, 24, 27, 0.18));
}

.spin-slow-cw {
  transform-box: view-box;
  transform-origin: center;
  animation: spinCW 24s linear infinite;
}

.spin-slow-ccw {
  transform-box: view-box;
  transform-origin: center;
  animation: spinCCW 32s linear infinite;
}

.status-upcoming .spin-slow-cw,
.status-upcoming .spin-slow-ccw {
  animation-duration: 50s;
}

.star-label-wrap {
  position: absolute;
  top: calc(50% + 36px);
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  pointer-events: none;
}

.star-label-wrap.label-week {
  top: calc(50% + 27px);
}

.star-label-wrap.label-workshop {
  top: calc(50% + 28px);
}

.star-label-wrap.label-service {
  top: calc(50% + 30px);
}

.star-index {
  font-size: 9.5px;
  letter-spacing: 0.14em;
  color: var(--text-subtle);
}

.status-upcoming .star-index {
  color: var(--text-faint);
}

.star-badge {
  font-size: 9px;
  letter-spacing: 0.14em;
  color: var(--text-subtle);
}

.star-title {
  font-family: 'Plus Jakarta Sans', 'Inter', 'Noto Sans Thai', sans-serif;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-ink);
  white-space: nowrap;
  text-shadow:
    0 0 8px var(--bg-paper),
    0 0 14px var(--bg-paper);
}

.kind-track .star-title,
.kind-project .star-title {
  font-size: 13.5px;
}

.center-handle {
  opacity: 0 !important;
  pointer-events: none !important;
  width: 0 !important;
  height: 0 !important;
  min-width: 0 !important;
  min-height: 0 !important;
  border: none !important;
  left: 50% !important;
  right: auto !important;
  top: 50% !important;
  bottom: auto !important;
  transform: translate(-50%, -50%) !important;
}

@keyframes floatGentle {
  0%, 100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(-2.5px);
  }
}

@keyframes spinCW {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes spinCCW {
  from {
    transform: rotate(360deg);
  }
  to {
    transform: rotate(0deg);
  }
}
</style>
