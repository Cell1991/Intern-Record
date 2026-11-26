<script setup lang="ts">
import internRecordData from 'virtual:intern-record';
import { Search } from 'lucide-vue-next';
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
const searchQuery = ref('');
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
        <svg class="brand-logo" viewBox="0 0 28 28" fill="none">
          <circle cx="14" cy="14" r="11" stroke="#18181b" stroke-width="1.6" />
          <circle cx="14" cy="14" r="3.5" fill="#18181b" />
          <line x1="2" y1="14" x2="26" y2="14" stroke="#18181b" stroke-width="1.4" />
        </svg>
        <span class="brand-name">Intern-Record</span>
      </div>

      <div class="search-area">
        <div class="search-wrap">
          <Search :size="15" />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Search..."
          />
        </div>
      </div>
    </header>

    <main class="canvas-stage">
      <ConstellationGraph
        ref="graphRef"
        :nodes="graph.nodes"
        :edges="graph.edges"
        :selected-id="selectedNode?.id ?? null"
        :selected-edge-id="selectedEdge?.id ?? null"
        :search-query="searchQuery"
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
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid rgba(24, 24, 27, 0.08);
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  justify-self: start;
}

.brand-logo {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
}

.brand-name {
  font-family: 'Plus Jakarta Sans', sans-serif;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: #18181b;
}

.search-area {
  display: flex;
  justify-content: flex-end;
}

.search-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 14px;
  background: #f4f4f5;
  border: 1px solid rgba(24, 24, 27, 0.06);
  border-radius: 10px;
  color: #71717a;
  transition: all 0.18s ease;
}

.search-wrap:focus-within {
  background: #ffffff;
  border-color: rgba(24, 24, 27, 0.28);
  color: #18181b;
  box-shadow: 0 2px 10px rgba(24, 24, 27, 0.05);
}

.search-wrap input {
  background: transparent;
  border: none;
  outline: none;
  color: #18181b;
  font-size: 13px;
  width: 170px;
}

.search-wrap input::placeholder {
  color: #a1a1aa;
}

.canvas-stage {
  width: 100%;
  height: 100%;
}
</style>
