<script setup lang="ts">
import {
  ArrowUpRight,
  ExternalLink,
  FileCode2,
  FolderGit2,
  Loader2,
  Play,
  Square,
  X,
} from 'lucide-vue-next';
import { computed, onMounted, ref, watch } from 'vue';
import type { GraphEdge, GraphNode } from '../types/graph';

const props = defineProps<{
  node: GraphNode | null;
  edge?: {
    id: string;
    source: GraphNode;
    target: GraphNode;
    kind: GraphEdge['kind'];
  } | null;
  allNodes: GraphNode[];
  edges: GraphEdge[];
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'select-node', node: GraphNode): void;
}>();

const runningIds = ref<Set<string>>(new Set());
const startingId = ref<string | null>(null);

async function syncRunningState() {
  try {
    const res = await fetch('/__intern-record/runner');
    if (!res.ok) return;
    const data = (await res.json()) as { running?: string[] };
    runningIds.value = new Set(data.running ?? []);
  } catch {
    // Ignore when running static preview
  }
}

onMounted(syncRunningState);
watch(() => props.node?.id, syncRunningState);

const isRunning = computed(() =>
  props.node ? runningIds.value.has(props.node.id) : false
);
const isStarting = computed(() =>
  props.node ? startingId.value === props.node.id : false
);

async function waitForPortReady(url: string, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      await fetch(url, { mode: 'no-cors' });
      return true;
    } catch {
      await new Promise((r) => setTimeout(r, 350));
    }
  }
  return false;
}

async function startProject() {
  if (!props.node) return;
  const cwd = props.node.relativePath || props.node.repoPath;
  if (!cwd) return;

  startingId.value = props.node.id;
  try {
    if (
      props.node.id === 'vue-online-shop-web' &&
      !runningIds.value.has('nodejs-online-shop-api')
    ) {
      const apiNode = props.allNodes.find((n) => n.id === 'nodejs-online-shop-api');
      const apiCwd = apiNode?.relativePath;
      if (apiCwd) {
        await fetch('/__intern-record/runner', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: 'nodejs-online-shop-api',
            action: 'start',
            cwd: apiCwd,
          }),
        });
        if (apiNode?.previewUrl) {
          await waitForPortReady(apiNode.previewUrl, 5000);
        }
      }
    }

    const res = await fetch('/__intern-record/runner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: props.node.id,
        action: 'start',
        cwd,
        startCommand: props.node.startCommand,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { running?: string[] };
      if (props.node.previewUrl) {
        await waitForPortReady(props.node.previewUrl);
      }
      runningIds.value = new Set(data.running ?? []);
    }
  } finally {
    startingId.value = null;
  }
}

async function stopProject() {
  if (!props.node) return;
  try {
    const res = await fetch('/__intern-record/runner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: props.node.id, action: 'stop' }),
    });
    if (res.ok) {
      const data = (await res.json()) as { running?: string[] };
      runningIds.value = new Set(data.running ?? []);
    }
  } catch {
    // Ignore
  }
}

const connectedNodes = computed(() => {
  if (!props.node) return [];
  const ids = new Set<string>();
  for (const edge of props.edges) {
    const s = typeof edge.source === 'string' ? edge.source : edge.source.id;
    const t = typeof edge.target === 'string' ? edge.target : edge.target.id;
    if (s === props.node.id) ids.add(t);
    if (t === props.node.id) ids.add(s);
  }
  return props.allNodes.filter((n) => ids.has(n.id));
});
</script>

<template>
  <transition name="drawer">
    <aside
      v-if="node || edge"
      class="inspector"
    >
      <template v-if="edge && !node">
        <div class="inspector-header">
          <div class="header-text">
            <span class="eyebrow font-mono">
              {{ edge.kind === 'cross-link' ? 'CROSS · CONNECTION' : 'BRANCH · LINK' }}
            </span>
            <h2 class="title">{{ edge.source.label }} → {{ edge.target.label }}</h2>
          </div>
          <button class="close-btn" aria-label="Close panel" @click="emit('close')">
            <X :size="15" />
          </button>
        </div>

        <div class="inspector-body">
          <p class="summary">
            {{
              edge.kind === 'cross-link'
                ? `${edge.source.label} เชื่อมต่อและต่อยอดเข้ากับ ${edge.target.label}`
                : `${edge.target.label} แตกแขนงออกมาจาก ${edge.source.label}`
            }}
          </p>

          <div class="section">
            <h3>From</h3>
            <button class="connected-chip" @click="emit('select-node', edge.source)">
              <span class="chip-dot" />
              <span>{{ edge.source.label }}</span>
              <ArrowUpRight :size="11" class="chip-arrow" />
            </button>
          </div>

          <div class="section">
            <h3>To</h3>
            <button class="connected-chip" @click="emit('select-node', edge.target)">
              <span class="chip-dot" />
              <span>{{ edge.target.label }}</span>
              <ArrowUpRight :size="11" class="chip-arrow" />
            </button>
          </div>
        </div>
      </template>

      <template v-else-if="node">
      <div class="inspector-header">
        <div class="header-text">
          <span class="eyebrow font-mono">
            {{
              node.kind === 'project'
                ? 'SIDE · PROJECT'
                : node.kind === 'service'
                  ? 'SUB · SERVICE'
                  : node.kind.toUpperCase()
            }}
          </span>
          <h2 class="title">{{ node.label }}</h2>
        </div>
        <button class="close-btn" aria-label="Close panel" @click="emit('close')">
          <X :size="15" />
        </button>
      </div>

      <div class="inspector-body">
        <p class="summary">{{ node.summary }}</p>

        <!-- Primary Action Bar -->
        <div v-if="node.previewUrl" class="run-bar">
          <button
            v-if="!isRunning"
            class="run-btn primary"
            :disabled="isStarting"
            @click="startProject"
          >
            <Loader2 v-if="isStarting" :size="14" class="spin" />
            <Play v-else :size="13" />
            <span>{{ isStarting ? 'Starting server...' : 'Run Server' }}</span>
          </button>

          <template v-else>
            <a
              :href="node.previewUrl"
              target="_blank"
              rel="noreferrer"
              class="run-btn live"
            >
              <span class="live-dot" />
              <span>Open {{ node.previewUrl.replace('http://', '') }}</span>
              <ExternalLink :size="13" />
            </a>
            <button class="run-btn stop" title="Stop server" @click="stopProject">
              <Square :size="12" />
            </button>
          </template>
        </div>

        <div v-if="node.tech.length" class="section">
          <h3>Stack</h3>
          <div class="pill-list">
            <span v-for="t in node.tech" :key="t" class="tech-pill">{{ t }}</span>
          </div>
        </div>

        <div v-if="node.highlights.length" class="section">
          <h3>Key Notes</h3>
          <ul class="highlight-list">
            <li v-for="item in node.highlights" :key="item">{{ item }}</li>
          </ul>
        </div>

        <div v-if="node.relativePath || node.repoPath" class="section">
          <h3>Directory</h3>
          <div class="meta-row font-mono">
            <FolderGit2 :size="13" />
            <span>{{ node.relativePath || node.repoPath }}</span>
          </div>
          <a
            v-if="node.githubUrl"
            :href="node.githubUrl"
            target="_blank"
            rel="noreferrer"
            class="repo-link"
          >
            Open Repository
            <ArrowUpRight :size="13" />
          </a>
        </div>

        <div v-if="node.files && node.files.length" class="section">
          <h3>Files</h3>
          <ul class="file-list font-mono">
            <li v-for="file in node.files" :key="file">
              <FileCode2 :size="12" />
              <span>{{ file }}</span>
            </li>
          </ul>
        </div>

        <div v-if="connectedNodes.length" class="section">
          <h3>Connected</h3>
          <div class="connected-list">
            <button
              v-for="cn in connectedNodes"
              :key="cn.id"
              class="connected-chip"
              @click="emit('select-node', cn)"
            >
              <span class="chip-dot" />
              <span>{{ cn.label }}</span>
              <ArrowUpRight :size="11" class="chip-arrow" />
            </button>
          </div>
        </div>
      </div>
      </template>
    </aside>
  </transition>
</template>

<style scoped>
.inspector {
  position: fixed;
  top: 60px;
  right: 0;
  bottom: 0;
  width: min(380px, 100vw);
  background: var(--bg-surface-strong);
  backdrop-filter: blur(20px);
  border-left: 1px solid var(--border-soft);
  display: flex;
  flex-direction: column;
  z-index: 30;
  box-shadow: -8px 0 32px var(--shadow-soft);
  overflow: hidden;
  transition: background-color 0.25s ease, border-color 0.25s ease;
}

.inspector-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding: 20px 22px 16px;
  border-bottom: 1px solid var(--border-soft);
}

.header-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.eyebrow {
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.12em;
  color: var(--text-muted);
}

.title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--text-ink);
}

.close-btn {
  background: var(--bg-chip);
  border: 1px solid var(--border-soft);
  color: var(--text-subtle);
  width: 28px;
  height: 28px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s ease;
}

.close-btn:hover {
  color: var(--text-ink);
  border-color: var(--border-medium);
}

.inspector-body {
  padding: 18px 22px 22px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.summary {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.65;
  color: var(--text-subtle);
}

.run-bar {
  display: flex;
  align-items: center;
  gap: 8px;
}

.run-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 36px;
  padding: 0 14px;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  text-decoration: none;
  transition: all 0.16s ease;
}

.run-btn.primary,
.run-btn.live {
  flex: 1;
  background: #18181b;
  color: #f6f5f0;
  border: none;
}

.run-btn.primary:hover:not(:disabled),
.run-btn.live:hover {
  background: #27272a;
}

.run-btn.primary:disabled {
  opacity: 0.65;
  cursor: wait;
}

.live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #10b981;
}

.run-btn.stop {
  width: 36px;
  padding: 0;
  background: rgba(24, 24, 27, 0.05);
  color: #52525b;
  border: 1px solid rgba(24, 24, 27, 0.12);
}

.run-btn.stop:hover {
  color: #18181b;
  background: rgba(24, 24, 27, 0.1);
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.spin {
  animation: spin 1s linear infinite;
}

.section {
  padding-top: 16px;
  border-top: 1px solid rgba(24, 24, 27, 0.07);
}

.section h3 {
  margin: 0 0 10px;
  font-size: 10.5px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: #71717a;
}

.pill-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tech-pill {
  font-size: 11.5px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(24, 24, 27, 0.05);
  color: #27272a;
}

.highlight-list {
  margin: 0;
  padding-left: 16px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  font-size: 13px;
  line-height: 1.55;
  color: #3f3f46;
}

.meta-row {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #52525b;
  word-break: break-all;
}

.repo-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
  font-size: 12px;
  color: #18181b;
  text-decoration: none;
}

.repo-link:hover {
  text-decoration: underline;
}

.file-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 11.5px;
  color: #52525b;
}

.file-list li {
  display: flex;
  align-items: center;
  gap: 7px;
}

.connected-list {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.connected-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 11px;
  border-radius: 999px;
  background: rgba(24, 24, 27, 0.04);
  border: 1px solid rgba(24, 24, 27, 0.1);
  color: #18181b;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.connected-chip:hover {
  background: rgba(24, 24, 27, 0.09);
  border-color: rgba(24, 24, 27, 0.24);
}

.chip-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #18181b;
}

.chip-arrow {
  opacity: 0.55;
}

.drawer-enter-active,
.drawer-leave-active {
  transition: all 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
  transform: translateX(24px);
}
</style>
