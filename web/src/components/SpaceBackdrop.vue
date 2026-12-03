<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { useTheme } from '../composables/useTheme';

const { isDark } = useTheme();

interface Mote {
  x: number;
  y: number;
  vy: number;
  r: number;
  baseAlpha: number;
  phase: number;
  speed: number;
}

const canvasRef = ref<HTMLCanvasElement | null>(null);
let rafId = 0;

onMounted(() => {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  let width = window.innerWidth;
  let height = window.innerHeight;
  let motes: Mote[] = [];
  let tick = 0;
  const mouse = { x: -1000, y: -1000 };

  const MOTE_COUNT = 46;
  const CURSOR_AURA_RADIUS = 150;

  function seed() {
    motes = Array.from({ length: MOTE_COUNT }, (_, idx) => {
      const far = idx % 3 !== 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vy: far ? -(0.03 + Math.random() * 0.035) : -(0.065 + Math.random() * 0.045),
        r: far ? 0.7 + Math.random() * 0.4 : 1.1 + Math.random() * 0.45,
        baseAlpha: far ? 0.1 + Math.random() * 0.08 : 0.18 + Math.random() * 0.12,
        phase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 0.8,
      };
    });
  }

  function resize() {
    if (!canvas || !ctx) return;
    width = window.innerWidth;
    height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
  }

  function onPointerMove(e: PointerEvent) {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  }

  function onPointerLeave() {
    mouse.x = -1000;
    mouse.y = -1000;
  }

  function draw() {
    if (!ctx) return;
    tick += 0.016;
    ctx.clearRect(0, 0, width, height);

    const rgb = isDark.value ? '250, 250, 250' : '24, 24, 27';

    // Subtle warm-ink cursor presence
    if (mouse.x > 0 && mouse.y > 0) {
      const aura = ctx.createRadialGradient(
        mouse.x,
        mouse.y,
        0,
        mouse.x,
        mouse.y,
        CURSOR_AURA_RADIUS
      );
      aura.addColorStop(0, `rgba(${rgb}, ${isDark.value ? 0.04 : 0.028})`);
      aura.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, CURSOR_AURA_RADIUS, 0, Math.PI * 2);
      ctx.fill();
    }

    // Quiet drifting monochrome dust motes
    for (const m of motes) {
      m.y += m.vy;
      if (m.y < -8) {
        m.y = height + 8;
        m.x = Math.random() * width;
      }

      const breathe = 0.72 + 0.28 * Math.sin(tick * m.speed + m.phase);
      const dm = Math.hypot(m.x - mouse.x, m.y - mouse.y);
      const proximity = dm < CURSOR_AURA_RADIUS ? 1 - dm / CURSOR_AURA_RADIUS : 0;
      const alpha = Math.min(0.5, m.baseAlpha * breathe + proximity * 0.22);

      ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r + proximity * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    rafId = requestAnimationFrame(draw);
  }

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerleave', onPointerLeave);
  rafId = requestAnimationFrame(draw);

  onUnmounted(() => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerleave', onPointerLeave);
  });
});
</script>

<template>
  <canvas ref="canvasRef" class="space-backdrop" />
</template>

<style scoped>
.space-backdrop {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 0;
}
</style>
