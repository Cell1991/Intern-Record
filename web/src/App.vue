<script setup lang="ts">
import internRecordData from 'virtual:intern-record';
import { computed, ref } from 'vue';
import ConstellationGraph from './components/ConstellationGraph.vue';
import NodeDetailDrawer from './components/NodeDetailDrawer.vue';
import SpaceBackdrop from './components/SpaceBackdrop.vue';
import type { GraphEdge, GraphNode } from './types/graph';
import { buildGraph } from './utils/buildGraph';

const graph = computed(() => buildGraph(internRecordData));
const graphRef = ref<InstanceType<typeof ConstellationGraph> | null>(null);

const selectedNode = ref<GraphNode | null>(null);
const selectedEdge = ref<{
  id: string;
  source: GraphNode;
  target: GraphNode;
  kind: GraphEdge['kind'];
} | null>(null);
const isLocked = ref(true);

function handleSelect(node: GraphNode | null) {
  selectedEdge.value = null;
  selectedNode.value = node;
}

function handleSelectEdge(edge: {
  id: string;
  source: GraphNode;
  target: GraphNode;
  kind: GraphEdge['kind'];
}) {
  selectedNode.value = null;
  selectedEdge.value = edge;
}
</script>

<template>
  <div class="app-shell">
    <SpaceBackdrop />

    <!-- Clean Minimalist Top Toolbar -->
    <header class="topbar">
      <div class="brand" @click="graphRef?.resetView()">
        <svg class="brand-logo" viewBox="0 0 32 32" fill="none">
          <path
            d="M24 8.5L22.5 23.5"
            stroke="currentColor"
            stroke-opacity="0.25"
            stroke-width="1.8"
            stroke-linecap="round"
          />
          <path
            d="M7.5 22.5L12 14L24 8.5M12 14L22.5 23.5"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle cx="12" cy="14" r="3" fill="currentColor" />
          <circle cx="24" cy="8.5" r="2.3" fill="currentColor" />
          <circle cx="22.5" cy="23.5" r="2.5" fill="currentColor" />
          <circle cx="7.5" cy="22.5" r="2" fill="currentColor" />
        </svg>
        <span class="brand-name">Intern-Record</span>
      </div>
    </header>

    <main class="canvas-stage">
      <ConstellationGraph
        ref="graphRef"
        :nodes="graph.nodes"
        :edges="graph.edges"
        :selected-id="selectedNode?.id ?? null"
        :selected-edge-id="selectedEdge?.id ?? null"
        search-query=""
        :locked="isLocked"
        :sidebar-open="Boolean(selectedNode || selectedEdge)"
        @select="handleSelect"
        @select-edge="handleSelectEdge"
        @toggle-lock="isLocked = !isLocked"
      />
    </main>

    <NodeDetailDrawer
      :node="selectedNode"
      :edge="selectedEdge"
      :all-nodes="graph.nodes"
      :edges="graph.edges"
      @close="selectedNode = null; selectedEdge = null"
      @select-node="handleSelect"
    />
  </div>
</template>

<style scoped>
.app-shell {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
}

.topbar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 60px;
  padding: 0 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  z-index: 35;
  background: var(--bg-surface);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid var(--border-soft);
  transition: background-color 0.25s ease, border-color 0.25s ease;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  justify-self: start;
  color: var(--text-ink);
}

.brand-logo {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}

.brand:hover .brand-logo {
  transform: scale(1.06) rotate(-3deg);
}

.brand-name {
  font-family: 'Plus Jakarta Sans', sans-serif;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--text-ink);
}

.canvas-stage {
  width: 100%;
  height: 100%;
}
</style>
