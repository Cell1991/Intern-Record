<script setup lang="ts">
import { VueFlow, useVueFlow, type Edge, type Node } from '@vue-flow/core';
import '@vue-flow/core/dist/style.css';
import '@vue-flow/core/dist/theme-default.css';
import { Grid3x3, Magnet, Maximize2, Minus, Moon, Pencil, Plus, Sun } from 'lucide-vue-next';
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useTheme } from '../composables/useTheme';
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

const { setViewport, viewport, zoomIn, zoomOut } = useVueFlow();
const hoveredId = ref<string | null>(null);
const customPositions = ref<Record<string, { x: number; y: number }>>(
  loadLocalPositions()
);

// Smart alignment & symmetry guides while dragging
const guideX = ref<number | null>(null);
const guideY = ref<number | null>(null);
const SNAP_THRESHOLD = 10;

// Edit mode radial tools
const showGrid = ref(false);
const snapEnabled = ref(true);
const gridRippleKey = ref(0);
const { isDark, toggleTheme } = useTheme();

function toggleGrid() {
  showGrid.value = !showGrid.value;
  if (showGrid.value) {
    gridRippleKey.value += 1;
  }
}

const gridStyle = computed(() => {
  const minor = Math.max(8, 20 * viewport.value.zoom);
  const major = minor * 5;
  const pos = `${viewport.value.x}px ${viewport.value.y}px`;
  return {
    backgroundSize: `${major}px ${major}px, ${major}px ${major}px, ${minor}px ${minor}px, ${minor}px ${minor}px`,
    backgroundPosition: `${pos}, ${pos}, ${pos}, ${pos}`,
  };
});

// Shift-key axis lock & Undo/Redo history
const isShiftPressed = ref(false);
const dragOrigin = ref<{ cx: number; cy: number } | null>(null);
const undoStack = ref<Record<string, { x: number; y: number }>[]>([]);
const redoStack = ref<Record<string, { x: number; y: number }>[]>([]);

function undo() {
  const prev = undoStack.value.pop();
  if (!prev) return;
  redoStack.value.push({ ...customPositions.value });
  persistPositions(prev);
}

function redo() {
  const next = redoStack.value.pop();
  if (!next) return;
  undoStack.value.push({ ...customPositions.value });
  persistPositions(next);
}

function getNodeCenter(n: Node): { cx: number; cy: number } {
  const kind = (n.data?.kind as GraphNode['kind']) || 'workshop';
  const { w, h } = getNodeDimensions(kind);
  return { cx: n.position.x + w / 2, cy: n.position.y + h / 2 };
}

function ensureNodeVisible(target: Node) {
  const { cx, cy } = getNodeCenter(target);
  const { x, y, zoom } = viewport.value;
  const screenX = x + cx * zoom;
  const screenY = y + cy * zoom;

  const padX = 90;
  const padTop = 120;
  const padBottom = 90;
  const rightLimit = window.innerWidth - (props.sidebarOpen ? 390 : 40) - padX;
  const bottomLimit = window.innerHeight - padBottom;

  let nextX = x;
  let nextY = y;

  if (screenX < padX) {
    nextX += padX - screenX;
  } else if (screenX > rightLimit) {
    nextX -= screenX - rightLimit;
  }

  if (screenY < padTop) {
    nextY += padTop - screenY;
  } else if (screenY > bottomLimit) {
    nextY -= screenY - bottomLimit;
  }

  if (nextX !== x || nextY !== y) {
    setViewport({ x: nextX, y: nextY, zoom }, { duration: 260 });
  }
}

function navigateByArrow(dir: 'up' | 'down' | 'left' | 'right') {
  const list = vfNodes.value;
  if (!list.length) return;

  hoveredId.value = null;

  if (!props.selectedId) {
    const initial = list.find((n) => n.id === 'week-1') ?? list[0];
    const found = props.nodes.find((n) => n.id === initial.id) ?? null;
    emit('select', found);
    ensureNodeVisible(initial);
    return;
  }

  const current = list.find((n) => n.id === props.selectedId);
  if (!current) return;

  const { cx, cy } = getNodeCenter(current);
  const neighbors = connectedSet.value;
  let bestNode: Node | null = null;
  let bestScore = Infinity;

  for (const candidate of list) {
    if (candidate.id === current.id) continue;
    const { cx: ox, cy: oy } = getNodeCenter(candidate);
    const dx = ox - cx;
    const dy = oy - cy;

    let primary = 0;
    let perp = 0;
    if (dir === 'right') {
      if (dx <= 12) continue;
      primary = dx;
      perp = Math.abs(dy);
    } else if (dir === 'left') {
      if (dx >= -12) continue;
      primary = -dx;
      perp = Math.abs(dy);
    } else if (dir === 'down') {
      if (dy <= 12) continue;
      primary = dy;
      perp = Math.abs(dx);
    } else {
      if (dy >= -12) continue;
      primary = -dy;
      perp = Math.abs(dx);
    }

    const isDirectNeighbor = neighbors?.has(candidate.id) ? 0.72 : 1;
    const score = (primary + perp * 2.2) * isDirectNeighbor;

    if (score < bestScore) {
      bestScore = score;
      bestNode = candidate;
    }
  }

  if (bestNode) {
    const found = props.nodes.find((n) => n.id === bestNode.id) ?? null;
    emit('select', found);
    ensureNodeVisible(bestNode);
  }
}

function handleKeyDown(e: KeyboardEvent) {
  if (e.key === 'Shift') isShiftPressed.value = true;

  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  if (!e.ctrlKey && !e.metaKey && !e.altKey) {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      navigateByArrow('up');
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      navigateByArrow('down');
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      navigateByArrow('left');
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      navigateByArrow('right');
      return;
    }
    if (e.key === 'Escape' && (props.selectedId || props.selectedEdgeId)) {
      e.preventDefault();
      hoveredId.value = null;
      emit('select', null);
      return;
    }
  }

  if (props.locked || !(e.ctrlKey || e.metaKey)) return;

  const key = e.key.toLowerCase();
  const isZ = e.code === 'KeyZ' || key === 'z';
  const isY = e.code === 'KeyY' || key === 'y';

  if (isZ && !e.shiftKey) {
    e.preventDefault();
    e.stopPropagation();
    undo();
  } else if (isY || (isZ && e.shiftKey)) {
    e.preventDefault();
    e.stopPropagation();
    redo();
  }
}

function handleKeyUp(e: KeyboardEvent) {
  if (e.key === 'Shift') isShiftPressed.value = false;
}

function handleWindowBlur() {
  isShiftPressed.value = false;
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown, { capture: true });
  window.addEventListener('keyup', handleKeyUp);
  window.addEventListener('blur', handleWindowBlur);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown, { capture: true });
  window.removeEventListener('keyup', handleKeyUp);
  window.removeEventListener('blur', handleWindowBlur);
});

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

      const strokeColor = isDark.value
        ? hasFocus && active
          ? '#fafafa'
          : isCross
            ? '#a1a1aa'
            : '#71717a'
        : hasFocus && active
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

function onNodeDragStart({ node }: { node: Node }) {
  const kind = (node.data?.kind as GraphNode['kind']) || 'workshop';
  const { w, h } = getNodeDimensions(kind);
  dragOrigin.value = {
    cx: node.position.x + w / 2,
    cy: node.position.y + h / 2,
  };
}

function onNodeDrag({ event, node }: { event?: MouseEvent | TouchEvent; node: Node }) {
  const kind = (node.data?.kind as GraphNode['kind']) || 'workshop';
  const { w, h } = getNodeDimensions(kind);
  let cx = node.position.x + w / 2;
  let cy = node.position.y + h / 2;

  const shiftHeld =
    isShiftPressed.value ||
    Boolean(event && 'shiftKey' in event && event.shiftKey);

  let lockAxis: 'x' | 'y' | null = null;
  if (shiftHeld && dragOrigin.value) {
    const dx = Math.abs(cx - dragOrigin.value.cx);
    const dy = Math.abs(cy - dragOrigin.value.cy);
    if (dx >= dy) {
      lockAxis = 'x';
      cy = dragOrigin.value.cy;
    } else {
      lockAxis = 'y';
      cx = dragOrigin.value.cx;
    }
  }

  let snappedX: number | null = lockAxis === 'y' ? cx : null;
  let snappedY: number | null = lockAxis === 'x' ? cy : null;

  if (snapEnabled.value) {
    // 1. Snap to central axes (x = 0 or y = 0 solar line)
    if (lockAxis !== 'y' && Math.abs(cx) < SNAP_THRESHOLD) {
      cx = 0;
      snappedX = 0;
    }
    if (lockAxis !== 'x' && Math.abs(cy) < SNAP_THRESHOLD) {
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
  }

  node.position.x = cx - w / 2;
  node.position.y = cy - h / 2;
  guideX.value = snappedX;
  guideY.value = snappedY;
}

function persistPositions(next: Record<string, { x: number; y: number }>) {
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

function onNodeDragStop({ node }: { node: Node }) {
  dragOrigin.value = null;
  guideX.value = null;
  guideY.value = null;
  const newX = Math.round(node.position.x);
  const newY = Math.round(node.position.y);
  const prev = customPositions.value[node.id];
  if (prev && prev.x === newX && prev.y === newY) return;

  undoStack.value.push({ ...customPositions.value });
  redoStack.value = [];

  persistPositions({
    ...customPositions.value,
    [node.id]: { x: newX, y: newY },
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

function applyLeftAnchoredView(duration = 0) {
  const list = vfNodes.value;
  if (!list.length) return;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const n of list) {
    const kind = (n.data?.kind as GraphNode['kind']) || 'workshop';
    const { w, h } = getNodeDimensions(kind);
    minX = Math.min(minX, n.position.x);
    maxX = Math.max(maxX, n.position.x + w);
    minY = Math.min(minY, n.position.y);
    maxY = Math.max(maxY, n.position.y + h);
  }

  const graphW = Math.max(1, maxX - minX);
  const graphH = Math.max(1, maxY - minY);
  const viewW = window.innerWidth;
  const viewH = window.innerHeight - 60;

  const zoom = Math.min(
    0.78,
    Math.max(0.5, Math.min((viewW * 0.9) / graphW, (viewH * 0.78) / graphH))
  );

  const leftPad = Math.max(36, Math.min(60, viewW * 0.035));
  const x = leftPad - minX * zoom;
  const y = 60 + viewH * 0.48 - ((minY + maxY) / 2) * zoom;

  setViewport({ x, y, zoom }, duration > 0 ? { duration } : undefined);
}

function onPaneReady() {
  applyLeftAnchoredView(0);
}

function resetView() {
  applyLeftAnchoredView(400);
}

defineExpose({ resetView });
</script>

<template>
  <div class="solar-stage">
    <!-- Center-Expanding Water-Ripple Grid Overlay -->
    <div class="canvas-grid" :class="{ open: showGrid }" :style="gridStyle" />
    <div v-if="showGrid" :key="gridRippleKey" class="grid-ripple-wave" />
    <div v-if="showGrid" :key="`echo-${gridRippleKey}`" class="grid-ripple-wave echo" />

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
      :min-zoom="0.35"
      :max-zoom="1.9"
      @pane-ready="onPaneReady"
      @node-click="onNodeClick"
      @edge-click="onEdgeClick"
      @node-mouse-enter="onNodeMouseEnter"
      @node-mouse-leave="onNodeMouseLeave"
      @node-drag-start="onNodeDragStart"
      @node-drag="onNodeDrag"
      @node-drag-stop="onNodeDragStop"
      @pane-click="onPaneClick"
    >
      <template #node-star="nodeProps">
        <StarNode :data="nodeProps.data" />
      </template>
    </VueFlow>

    <!-- Bottom-Left Floating Edit Mode Button & Quarter-Circle Radial Menu -->
    <div class="edit-radial-wrap" :class="{ open: !locked }">
      <svg class="radial-arc" viewBox="0 0 90 90" fill="none">
        <path
          d="M 19 10 A 61 61 0 0 1 80 71"
          stroke="var(--text-ink)"
          stroke-opacity="0.16"
          stroke-width="1"
          stroke-dasharray="3 4"
        />
      </svg>

      <button
        class="radial-btn"
        :class="{ active: showGrid }"
        style="--tx: 0px; --ty: -60px; --delay: 0ms"
        :title="showGrid ? 'Hide grid' : 'Show grid'"
        :tabindex="locked ? -1 : 0"
        @click="toggleGrid"
      >
        <Grid3x3 :size="14" />
      </button>

      <button
        class="radial-btn"
        :class="{ active: snapEnabled }"
        style="--tx: 42px; --ty: -42px; --delay: 35ms"
        :title="snapEnabled ? 'Disable snap guides' : 'Enable snap guides'"
        :tabindex="locked ? -1 : 0"
        @click="snapEnabled = !snapEnabled"
      >
        <Magnet :size="14" />
      </button>

      <button
        class="radial-btn"
        :class="{ active: isDark }"
        style="--tx: 60px; --ty: 0px; --delay: 70ms"
        :title="isDark ? 'Switch to light theme' : 'Switch to dark theme'"
        :tabindex="locked ? -1 : 0"
        @click="toggleTheme"
      >
        <Sun v-if="isDark" :size="14" />
        <Moon v-else :size="14" />
      </button>

      <button
        class="edit-mode-fab"
        :class="{ active: !locked }"
        :title="locked ? 'Enable edit mode' : 'Exit edit mode'"
        @click="emit('toggle-lock')"
      >
        <Pencil :size="15" />
      </button>
    </div>

    <!-- Bottom-Right Canvas Dock (Zoom, Fit) -->
    <div class="canvas-dock" :class="{ shifted: sidebarOpen }">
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
    var(--solar-glow) 0%,
    var(--solar-glow) 55%,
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
    var(--text-ink) 0%,
    var(--solar-pulse) 55%,
    var(--solar-core) 86%,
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
  border-left: 1px dashed var(--guide-line);
  pointer-events: none;
  z-index: 5;
}

.guide-line-h {
  position: absolute;
  left: 0;
  right: 0;
  height: 1px;
  border-top: 1px dashed var(--guide-line);
  pointer-events: none;
  z-index: 5;
}

:deep(.vue-flow) {
  background: transparent;
}

@property --grid-ripple {
  syntax: '<percentage>';
  inherits: false;
  initial-value: 0%;
}

.canvas-grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  --grid-ripple: 0%;
  background-image:
    linear-gradient(to right, var(--grid-major) 1px, transparent 1px),
    linear-gradient(to bottom, var(--grid-major) 1px, transparent 1px),
    linear-gradient(to right, var(--grid-minor) 1px, transparent 1px),
    linear-gradient(to bottom, var(--grid-minor) 1px, transparent 1px);
  -webkit-mask-image: radial-gradient(
    circle at 50% 50%,
    #000 calc(var(--grid-ripple) - 14%),
    transparent var(--grid-ripple)
  );
  mask-image: radial-gradient(
    circle at 50% 50%,
    #000 calc(var(--grid-ripple) - 14%),
    transparent var(--grid-ripple)
  );
  opacity: 0;
  transition:
    --grid-ripple 0.38s cubic-bezier(0.4, 0, 1, 1),
    opacity 0.28s ease;
}

.canvas-grid.open {
  --grid-ripple: 165%;
  opacity: 1;
  transition:
    --grid-ripple 0.56s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.2s ease;
}

.grid-ripple-wave {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 140vmax;
  height: 140vmax;
  border-radius: 50%;
  border: 1.5px solid var(--ripple-ring);
  box-shadow: 0 0 28px var(--solar-glow);
  pointer-events: none;
  z-index: 0;
  transform: translate(-50%, -50%) scale(0);
  opacity: 0.75;
  animation: gridWaterRipple 0.62s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.grid-ripple-wave.echo {
  border-width: 1px;
  border-color: var(--ripple-echo);
  animation-delay: 90ms;
  animation-duration: 0.72s;
}

@keyframes gridWaterRipple {
  0% {
    transform: translate(-50%, -50%) scale(0);
    opacity: 0.75;
  }
  70% {
    opacity: 0.28;
  }
  100% {
    transform: translate(-50%, -50%) scale(1);
    opacity: 0;
  }
}

.edit-radial-wrap {
  position: fixed;
  left: 24px;
  bottom: 24px;
  width: 38px;
  height: 38px;
  z-index: 25;
}

.radial-arc {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 90px;
  height: 90px;
  pointer-events: none;
  opacity: 0;
  transform: scale(0.45);
  transform-origin: 19px 71px;
  transition:
    opacity 0.24s ease,
    transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.edit-radial-wrap.open .radial-arc {
  opacity: 1;
  transform: scale(1);
}

.radial-btn {
  position: absolute;
  left: 2px;
  top: 2px;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--bg-surface);
  backdrop-filter: blur(14px);
  border: 1px solid var(--border-soft);
  box-shadow: 0 6px 18px var(--shadow-soft);
  color: var(--text-subtle);
  display: grid;
  place-items: center;
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transform: translate(0, 0) scale(0.4);
  transition:
    transform 0.28s cubic-bezier(0.16, 1, 0.3, 1) var(--delay, 0ms),
    opacity 0.2s ease var(--delay, 0ms),
    background 0.15s ease,
    color 0.15s ease,
    border-color 0.15s ease;
}

.edit-radial-wrap.open .radial-btn {
  opacity: 1;
  pointer-events: auto;
  transform: translate(var(--tx), var(--ty)) scale(1);
}

.edit-radial-wrap.open .radial-btn:hover {
  color: var(--text-ink);
  background: var(--bg-surface-hover);
  transform: translate(var(--tx), var(--ty)) scale(1.08);
}

.edit-radial-wrap.open .radial-btn.active {
  background: var(--text-ink);
  color: var(--bg-paper);
  border-color: var(--text-ink);
}

.edit-mode-fab {
  position: relative;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--bg-surface);
  backdrop-filter: blur(14px);
  border: 1px solid var(--border-soft);
  box-shadow: 0 8px 24px var(--shadow-soft);
  color: var(--text-subtle);
  display: grid;
  place-items: center;
  cursor: pointer;
  z-index: 2;
  transition: all 0.15s ease;
}

.edit-mode-fab:hover {
  color: var(--text-ink);
  background: var(--bg-surface-hover);
  transform: scale(1.05);
}

.edit-mode-fab.active {
  background: var(--text-ink);
  color: var(--bg-paper);
  border-color: var(--text-ink);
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
  background: var(--bg-surface);
  backdrop-filter: blur(14px);
  border: 1px solid var(--border-soft);
  box-shadow: 0 8px 24px var(--shadow-soft);
  z-index: 25;
  transition: right 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

.canvas-dock.shifted {
  right: 404px;
}

.dock-btn {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--text-subtle);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: all 0.15s ease;
}

.dock-btn:hover {
  color: var(--text-ink);
  background: var(--border-soft);
}

.dock-btn.active {
  background: var(--text-ink);
  color: var(--bg-paper);
}
</style>
