<script setup lang="ts">
import { VueFlow, useVueFlow, type Edge, type Node } from '@vue-flow/core';
import '@vue-flow/core/dist/style.css';
import '@vue-flow/core/dist/theme-default.css';
import { Lock, Maximize2, Minus, Plus, Unlock } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import type { GraphEdge, GraphNode } from '../types/graph';
import { getNodeDimensions } from '../utils/buildGraph';
import StarNode from './StarNode.vue';

const STORAGE_KEY = 'intern-record:node-positions:v1';

function loadLocalPositions(): Record<string, { x: number; y: number }> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

const props = defineProps<{
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedId: string | null;
  selectedEdgeId?: string | null;
  searchQuery: string;
  locked: boolean;
  sidebarOpen?: boolean;
}>();

const emit = defineEmits<{
  (e: 'select', node: GraphNode | null): void;
  (e: 'select-edge', edge: { id: string; source: GraphNode; target: GraphNode; kind: GraphEdge['kind'] }): void;
  (e: 'toggle-lock'): void;
}>();

const { fitView, viewport, zoomIn, zoomOut } = useVueFlow();
const hoveredId = ref<string | null>(null);
const customPositions = ref<Record<string, { x: number; y: number }>>(
  loadLocalPositions()
);

// Smart alignment & symmetry guides while dragging
const guideX = ref<number | null>(null);
const guideY = ref<number | null>(null);
const SNAP_THRESHOLD = 10;

const solarLineTop = computed(() => `${viewport.value.y}px`);

const solarLineLeft = computed(() => {
  const spineNodes = props.nodes.filter((n) => n.kind === 'week');
  if (!spineNodes.length) return '0px';
  const { w } = getNodeDimensions('week');
  const minCx = Math.min(
    ...spineNodes.map((t) => {
      const override = customPositions.value[t.id];
      return (override ? override.x : t.x) + w / 2;
    })
  );
  return `${viewport.value.x + minCx * viewport.value.zoom}px`;
});

function matchesFilter(node: GraphNode): boolean {
  const q = props.searchQuery.trim().toLowerCase();
  return (
    !q ||
    node.label.toLowerCase().includes(q) ||
    node.summary.toLowerCase().includes(q) ||
    node.tech.some((t) => t.toLowerCase().includes(q))
  );
}

const activeFocusId = computed(() => hoveredId.value ?? props.selectedId);

const connectedSet = computed(() => {
  const id = activeFocusId.value;
  if (!id) return null;
  const set = new Set<string>([id]);
  for (const e of props.edges) {
    const s = typeof e.source === 'string' ? e.source : e.source.id;
    const t = typeof e.target === 'string' ? e.target : e.target.id;
    if (s === id) set.add(t);
    if (t === id) set.add(s);
  }
  return set;
});

const vfNodes = computed<Node[]>(() =>
  props.nodes.map((n) => {
    const { w, h } = getNodeDimensions(n.kind);
    const visible = matchesFilter(n);
    const inFocus = !connectedSet.value || connectedSet.value.has(n.id);
    const override = customPositions.value[n.id];

    return {
      id: n.id,
      type: 'star',
      position: override ? { x: override.x, y: override.y } : { x: n.x, y: n.y },
      style: { width: `${w}px`, height: `${h}px` },
      data: {
        ...n,
        dimmed: !visible || !inFocus,
        selected: props.selectedId === n.id,
      },
    };
  })
);

const vfEdges = computed<Edge[]>(() =>
  props.edges
    .filter((e) => e.kind !== 'progression')
    .map((e) => {
      const s = typeof e.source === 'string' ? e.source : e.source.id;
      const t = typeof e.target === 'string' ? e.target : e.target.id;
      const isEdgeSelected = props.selectedEdgeId === e.id;
      const hasFocus = Boolean(activeFocusId.value) || Boolean(props.selectedEdgeId);
      const active =
        isEdgeSelected ||
        (!props.selectedEdgeId &&
          (!activeFocusId.value || s === activeFocusId.value || t === activeFocusId.value));
      const isCross = e.kind === 'cross-link';

      const strokeColor =
        hasFocus && active
          ? '#18181b'
          : isCross
            ? '#52525b'
            : '#71717a';

      const opacity = hasFocus
        ? active
          ? 0.95
          : 0.1
        : 0.38;

      return {
        id: e.id,
        source: s,
        target: t,
        sourceHandle: 's-right',
        targetHandle: 't-left',
        type: 'straight',
        animated: isCross || isEdgeSelected,
        interactionWidth: 18,
        style: {
          stroke: strokeColor,
          strokeWidth: isEdgeSelected ? 2.4 : hasFocus && active ? 1.85 : isCross ? 1.35 : 1.15,
          opacity,
          cursor: 'pointer',
        },
      };
    })
);

function onNodeDrag({ node }: { node: Node }) {
  const kind = (node.data?.kind as GraphNode['kind']) || 'workshop';
  const { w, h } = getNodeDimensions(kind);
  let cx = node.position.x + w / 2;
  let cy = node.position.y + h / 2;

  let snappedX: number | null = null;
  let snappedY: number | null = null;

  // 1. Snap to central axes (x = 0 or y = 0 solar line)
  if (Math.abs(cx) < SNAP_THRESHOLD) {
    cx = 0;
    snappedX = 0;
  }
  if (Math.abs(cy) < SNAP_THRESHOLD) {
    cy = 0;
    snappedY = 0;
  }

  // 2. Snap to other nodes' X/Y alignment OR mirror symmetry (-ox, -oy)
  for (const other of vfNodes.value) {
    if (other.id === node.id) continue;
    const oKind = (other.data?.kind as GraphNode['kind']) || 'workshop';
    const oSize = getNodeDimensions(oKind);
    const ox = other.position.x + oSize.w / 2;
    const oy = other.position.y + oSize.h / 2;

    if (snappedX === null && Math.abs(cx - ox) < SNAP_THRESHOLD) {
      cx = ox;
      snappedX = ox;
    } else if (snappedX === null && Math.abs(cx - -ox) < SNAP_THRESHOLD) {
      cx = -ox;
      snappedX = -ox;
    }

    if (snappedY === null && Math.abs(cy - oy) < SNAP_THRESHOLD) {
      cy = oy;
      snappedY = oy;
    } else if (snappedY === null && Math.abs(cy - -oy) < SNAP_THRESHOLD) {
      cy = -oy;
      snappedY = -oy;
    }
  }

  // Subtle 10px grid snap if not aligned to a guide
  if (snappedX === null) {
    cx = Math.round(cx / 10) * 10;
  }
  if (snappedY === null) {
    cy = Math.round(cy / 10) * 10;
  }

  node.position.x = cx - w / 2;
  node.position.y = cy - h / 2;
  guideX.value = snappedX;
  guideY.value = snappedY;
}

function onNodeDragStop({ node }: { node: Node }) {
  guideX.value = null;
  guideY.value = null;
  const next = {
    ...customPositions.value,
    [node.id]: {
      x: Math.round(node.position.x),
      y: Math.round(node.position.y),
    },
  };
  customPositions.value = next;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }

  // Persist to layout.json via Vite dev middleware so it survives server restarts
  fetch('/__intern-record/layout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(next),
  }).catch(() => {
    // Silent fallback to localStorage in production preview
  });
}

function onNodeMouseEnter({ node }: { node: Node }) {
  hoveredId.value = node.id;
}

function onNodeMouseLeave() {
  hoveredId.value = null;
}

function onNodeClick({ node }: { node: Node }) {
  const found = props.nodes.find((n) => n.id === node.id) ?? null;
  emit('select', found);
}

function onEdgeClick({ edge }: { edge: Edge }) {
  const s = props.nodes.find((n) => n.id === edge.source);
  const t = props.nodes.find((n) => n.id === edge.target);
  const orig = props.edges.find((e) => e.id === edge.id);
  if (s && t) {
    emit('select-edge', {
      id: edge.id,
      source: s,
      target: t,
      kind: orig?.kind ?? 'track-child',
    });
  }
}

function onPaneClick() {
  emit('select', null);
}

function resetView() {
  fitView({ padding: 0.22, duration: 400 });
}

defineExpose({ resetView });
</script>

<template>
  <div class="solar-stage">
    <!-- Solar Light Line starting at first Track and extending infinitely right -->
    <div
      class="solar-horizon"
      :style="{ top: solarLineTop, left: solarLineLeft }"
    >
      <div class="solar-corona" />
      <div class="solar-filament" />
      <div class="solar-pulse" />
    </div>

    <!-- Smart Alignment Guide Lines (Figma-style snap) -->
    <div
      v-if="guideX !== null"
      class="guide-line-v"
      :style="{ left: `${viewport.x + guideX * viewport.zoom}px` }"
    />
    <div
      v-if="guideY !== null"
      class="guide-line-h"
      :style="{ top: `${viewport.y + guideY * viewport.zoom}px` }"
    />

    <VueFlow
      :nodes="vfNodes"
      :edges="vfEdges"
      :nodes-draggable="!locked"
      :fit-view-on-init="true"
      :min-zoom="0.35"
      :max-zoom="1.9"
      @node-click="onNodeClick"
      @edge-click="onEdgeClick"
      @node-mouse-enter="onNodeMouseEnter"
      @node-mouse-leave="onNodeMouseLeave"
      @node-drag="onNodeDrag"
      @node-drag-stop="onNodeDragStop"
      @pane-click="onPaneClick"
    >
      <template #node-star="nodeProps">
        <StarNode :data="nodeProps.data" />
      </template>
    </VueFlow>

    <!-- Unified Bottom-Right Canvas Dock (Lock, Zoom, Fit) -->
    <div class="canvas-dock" :class="{ shifted: sidebarOpen }">
      <button
        class="dock-btn"
        :class="{ active: locked }"
        :title="locked ? 'Unlock nodes' : 'Lock nodes'"
        @click="emit('toggle-lock')"
      >
        <Lock v-if="locked" :size="14" />
        <Unlock v-else :size="14" />
      </button>

      <span class="dock-divider" />

      <button class="dock-btn" title="Zoom in" @click="zoomIn({ duration: 200 })">
        <Plus :size="15" />
      </button>
      <button class="dock-btn" title="Zoom out" @click="zoomOut({ duration: 200 })">
        <Minus :size="15" />
      </button>
      <button class="dock-btn" title="Reset view" @click="resetView()">
        <Maximize2 :size="14" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.solar-stage {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  z-index: 1;
}

.solar-horizon {
  position: absolute;
  left: 0;
  right: 0;
  height: 1px;
  pointer-events: none;
  z-index: 0;
}

.solar-corona {
  position: absolute;
  left: 0;
  right: 0;
  top: -3px;
  height: 7px;
  background: linear-gradient(
    90deg,
    rgba(24, 24, 27, 0.08) 0%,
    rgba(24, 24, 27, 0.04) 55%,
    transparent 100%
  );
  filter: blur(2px);
}

.solar-filament {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 1.25px;
  background: linear-gradient(
    90deg,
    rgba(24, 24, 27, 0.85) 0%,
    rgba(24, 24, 27, 0.55) 55%,
    rgba(24, 24, 27, 0.22) 86%,
    transparent 100%
  );
}

.solar-pulse {
  position: absolute;
  top: -1px;
  width: 110px;
  height: 3px;
  border-radius: 999px;
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(24, 24, 27, 0.75) 50%,
    transparent 100%
  );
  filter: blur(0.6px);
  animation: solarTravel 4.8s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}

@keyframes solarTravel {
  0% {
    left: -140px;
    opacity: 0;
  }
  12% {
    opacity: 0.95;
  }
  85% {
    opacity: 0.6;
  }
  100% {
    left: 100%;
    opacity: 0;
  }
}

.guide-line-v {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  border-left: 1px dashed rgba(24, 24, 27, 0.45);
  pointer-events: none;
  z-index: 5;
}

.guide-line-h {
  position: absolute;
  left: 0;
  right: 0;
  height: 1px;
  border-top: 1px dashed rgba(24, 24, 27, 0.45);
  pointer-events: none;
  z-index: 5;
}

:deep(.vue-flow) {
  background: transparent;
}

.canvas-dock {
  position: fixed;
  right: 24px;
  bottom: 24px;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(14px);
  border: 1px solid rgba(24, 24, 27, 0.09);
  box-shadow: 0 8px 24px rgba(24, 24, 27, 0.07);
  z-index: 25;
  transition: right 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

.canvas-dock.shifted {
  right: 404px;
}

.dock-divider {
  width: 1px;
  height: 16px;
  background: rgba(24, 24, 27, 0.1);
  margin: 0 3px;
}

.dock-btn {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: #52525b;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: all 0.15s ease;
}

.dock-btn:hover {
  color: #18181b;
  background: rgba(24, 24, 27, 0.06);
}

.dock-btn.active {
  background: #18181b;
  color: #ffffff;
}
</style>
