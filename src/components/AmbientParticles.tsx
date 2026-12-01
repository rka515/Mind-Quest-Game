import React, { memo, useEffect, useRef } from 'react';

interface AmbientParticlesProps {
  enabled: boolean;
  reducedMotion: boolean;
}

// Purely decorative numbers — completely independent from game state or secret numbers.
const DECORATIVE_NUMBERS = [
  '0',
  '1',
  '3',
  '7',
  '9',
  '13',
  '21',
  '42',
  '77',
  '101',
  '256',
  '512',
  '999',
] as const;

// Muted Gold, Warm Gold, Muted Amber, Subtle Orange
const COLOR_PALETTE = [
  { r: 212, g: 175, b: 55 }, // Metallic Gold #D4AF37
  { r: 255, g: 179, b: 71 }, // Warm Gold #FFB347
  { r: 224, g: 148, b: 46 }, // Muted Amber
  { r: 218, g: 112, b: 22 }, // Subtle Orange
] as const;

// Three optical depth tiers pre-rendered into offscreen sprites (zero per-frame blur cost)
const DEPTH_TIERS = [
  { blurPx: 3.4, glowBlur: 14, glowAlpha: 0.72, bodyPasses: 2 }, // 0: Heavily blurred distant layer
  { blurPx: 1.7, glowBlur: 10, glowAlpha: 0.65, bodyPasses: 1 }, // 1: Soft mid-depth blur
  { blurPx: 0.7, glowBlur: 8, glowAlpha: 0.58, bodyPasses: 1 }, // 2: Slightly clearer near-background layer
] as const;

interface FloatingNumber {
  numIdx: number;
  colorIdx: number;
  depthTier: 0 | 1 | 2;
  fontVariant: 0 | 1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  scale: number;
  maxAlpha: number;
  life: number;
  lifeSpeed: number;
}

const BASE_FONT_PX = 40;
const SPRITE_PAD = 28;

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

type SpriteGrid = HTMLCanvasElement[][][][]; // [depthTier][fontVariant][numIdx][colorIdx]

function buildBlurredNumberAtlas(): SpriteGrid {
  const fontSpecs = [
    `700 ${BASE_FONT_PX}px "JetBrains Mono", ui-monospace, monospace`,
    `700 ${BASE_FONT_PX}px "Outfit", system-ui, sans-serif`,
  ] as const;

  const measCanvas = document.createElement('canvas');
  const measCtx = measCanvas.getContext('2d');
  if (!measCtx) return [];

  return DEPTH_TIERS.map((tier) =>
    fontSpecs.map((font) =>
      DECORATIVE_NUMBERS.map((text) =>
        COLOR_PALETTE.map((color) => {
          measCtx.font = font;
          const textWidth = Math.ceil(measCtx.measureText(text).width);
          const w = textWidth + SPRITE_PAD * 2;
          const h = BASE_FONT_PX + SPRITE_PAD * 2;

          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const g = c.getContext('2d');
          if (g) {
            g.font = font;
            g.textAlign = 'center';
            g.textBaseline = 'middle';

            const supportsFilter = typeof (g as { filter?: unknown }).filter === 'string';

            // Pass 1: Soft outer glow (drawn separately from CSS blur filter for cross-browser reliability)
            if (supportsFilter) {
              g.filter = 'none';
            }
            g.shadowColor = `rgba(${color.r}, ${color.g}, ${color.b}, ${tier.glowAlpha})`;
            g.shadowBlur = tier.glowBlur;
            g.fillStyle = `rgba(${color.r}, ${color.g}, ${color.b}, 0.52)`;
            g.fillText(text, w / 2, h / 2);

            // Pass 2: Blurred digit core
            g.shadowBlur = 0;
            g.shadowColor = 'transparent';
            if (supportsFilter) {
              g.filter = `blur(${tier.blurPx}px)`;
              g.fillStyle = `rgb(${color.r}, ${color.g}, ${color.b})`;
              for (let p = 0; p < tier.bodyPasses; p++) {
                g.globalAlpha = p === 0 ? 1 : 0.72;
                g.fillText(text, w / 2, h / 2);
              }
              g.globalAlpha = 1;
              g.filter = 'none';
            } else {
              const spread = tier.blurPx * 0.85;
              g.fillStyle = `rgb(${color.r}, ${color.g}, ${color.b})`;
              g.globalAlpha = 0.45;
              g.fillText(text, w / 2 - spread, h / 2);
              g.fillText(text, w / 2 + spread, h / 2);
              g.fillText(text, w / 2, h / 2 - spread);
              g.fillText(text, w / 2, h / 2 + spread);
              g.globalAlpha = 0.8;
              g.fillText(text, w / 2, h / 2);
              g.globalAlpha = 1;
            }
          }
          return c;
        })
      )
    )
  );
}

function initFloatingNumber(
  target: FloatingNumber,
  width: number,
  height: number,
  scatterInLife: boolean,
  depthTier: 0 | 1 | 2
): void {
  let speedScale: number;
  let targetPx: number;
  let maxAlpha: number;

  if (depthTier === 0) {
    speedScale = randomBetween(0.55, 0.85);
    targetPx = randomBetween(24, 42);
    maxAlpha = randomBetween(0.16, 0.25);
  } else if (depthTier === 1) {
    speedScale = randomBetween(0.85, 1.2);
    targetPx = randomBetween(18, 32);
    maxAlpha = randomBetween(0.24, 0.36);
  } else {
    speedScale = randomBetween(1.05, 1.45);
    targetPx = randomBetween(15, 26);
    maxAlpha = randomBetween(0.32, 0.46);
  }

  // Smooth upward, downward, and diagonal movement
  const dirMode = Math.random();
  let vx: number;
  let vy: number;
  if (dirMode < 0.38) {
    vx = randomBetween(-9, 9) * speedScale;
    vy = randomBetween(-18, -9) * speedScale;
  } else if (dirMode < 0.72) {
    vx = randomBetween(-9, 9) * speedScale;
    vy = randomBetween(9, 18) * speedScale;
  } else {
    const sign = Math.random() < 0.5 ? -1 : 1;
    vx = sign * randomBetween(9, 16) * speedScale;
    vy = randomBetween(-11, 11) * speedScale;
  }

  target.numIdx = Math.floor(Math.random() * DECORATIVE_NUMBERS.length);
  target.colorIdx =
    Math.random() < 0.72 ? (Math.random() < 0.52 ? 0 : 1) : Math.random() < 0.62 ? 2 : 3;
  target.depthTier = depthTier;
  target.fontVariant = Math.random() < 0.32 ? 1 : 0;
  target.x = randomBetween(width * 0.04, width * 0.96);
  target.y = randomBetween(height * 0.05, height * 0.95);
  target.vx = vx;
  target.vy = vy;
  target.swayAmp = randomBetween(3, 9);
  target.swayFreq = randomBetween(0.3, 0.7);
  target.swayPhase = randomBetween(0, Math.PI * 2);
  target.scale = targetPx / BASE_FONT_PX;
  target.maxAlpha = maxAlpha;
  target.life = scatterInLife ? randomBetween(0.15, 0.85) : 0;
  target.lifeSpeed = randomBetween(0.04, 0.075);
}

export const AmbientParticles: React.FC<AmbientParticlesProps> = memo(
  ({ enabled, reducedMotion }) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
      if (!enabled) return;

      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;

      const ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) return;

      const mediaQuery =
        typeof window !== 'undefined' && typeof window.matchMedia === 'function'
          ? window.matchMedia('(prefers-reduced-motion: reduce)')
          : null;

      let width = Math.max(container.clientWidth, window.innerWidth, 320);
      let height = Math.max(container.clientHeight, window.innerHeight, 320);
      let isMobile = width < 640;
      let dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);

      let atlas = buildBlurredNumberAtlas();

      const numberCount = isMobile ? 18 : width < 1024 ? 26 : 34;
      const numbers: FloatingNumber[] = Array.from({ length: numberCount }, (_, idx) => {
        const ratio = idx / numberCount;
        const depthTier: 0 | 1 | 2 = ratio < 0.4 ? 0 : ratio < 0.75 ? 1 : 2;
        const obj: FloatingNumber = {
          numIdx: 0,
          colorIdx: 0,
          depthTier,
          fontVariant: 0,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          swayAmp: 0,
          swayFreq: 0,
          swayPhase: 0,
          scale: 1,
          maxAlpha: 0.2,
          life: 0.5,
          lifeSpeed: 0.05,
        };
        initFloatingNumber(obj, width, height, true, depthTier);
        return obj;
      });

      const applyCanvasSize = (nextW: number, nextH: number) => {
        if (nextW <= 0 || nextH <= 0) return;
        const nextMobile = nextW < 640;
        const nextDpr = Math.min(window.devicePixelRatio || 1, nextMobile ? 1.5 : 2);
        const targetPixelW = Math.floor(nextW * nextDpr);
        const targetPixelH = Math.floor(nextH * nextDpr);

        if (
          targetPixelW === canvas.width &&
          targetPixelH === canvas.height &&
          nextDpr === dpr
        ) {
          return;
        }

        const scaleX = nextW / width;
        const scaleY = nextH / height;

        if (scaleX !== 1 || scaleY !== 1) {
          for (let i = 0; i < numbers.length; i++) {
            numbers[i].x *= scaleX;
            numbers[i].y *= scaleY;
          }
        }

        width = nextW;
        height = nextH;
        isMobile = nextMobile;
        dpr = nextDpr;

        canvas.width = targetPixelW;
        canvas.height = targetPixelH;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      applyCanvasSize(width, height);

      let elapsedTotal = 0;
      let lastTime = performance.now();
      let rafId = 0;
      let disposed = false;

      const isStaticMode = () => reducedMotion || Boolean(mediaQuery?.matches);

      const renderFrame = (dt: number, staticOnly: boolean) => {
        elapsedTotal += dt;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < numbers.length; i++) {
          const item = numbers[i];

          if (!staticOnly) {
            item.life += item.lifeSpeed * dt;
            if (item.life >= 1) {
              initFloatingNumber(item, width, height, false, item.depthTier);
              continue;
            }

            item.x +=
              (item.vx + Math.sin(elapsedTotal * item.swayFreq + item.swayPhase) * item.swayAmp) *
              dt;
            item.y += item.vy * dt;

            if (item.x < -80) item.x = width + 60;
            else if (item.x > width + 80) item.x = -60;
            if (item.y < -70) item.y = height + 50;
            else if (item.y > height + 70) item.y = -50;
          }

          const envelope = staticOnly ? 0.85 : Math.sin(item.life * Math.PI);
          if (envelope <= 0.015) continue;

          const sprite = atlas[item.depthTier]?.[item.fontVariant]?.[item.numIdx]?.[item.colorIdx];
          if (!sprite) continue;

          const drawW = sprite.width * item.scale;
          const drawH = sprite.height * item.scale;
          ctx.globalAlpha = item.maxAlpha * envelope;
          ctx.drawImage(sprite, item.x - drawW * 0.5, item.y - drawH * 0.5, drawW, drawH);
        }

        ctx.globalAlpha = 1;
      };

      const startLoop = () => {
        if (disposed || rafId !== 0 || document.hidden || isStaticMode()) return;
        lastTime = performance.now();
        const tick = (now: number) => {
          if (disposed || document.hidden || isStaticMode()) {
            rafId = 0;
            return;
          }
          const rawDt = (now - lastTime) / 1000;
          lastTime = now;
          const dt = Math.min(0.05, Math.max(0.001, rawDt));
          renderFrame(dt, false);
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      };

      const stopLoop = () => {
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      };

      const syncMode = () => {
        if (isStaticMode()) {
          stopLoop();
          renderFrame(0, true);
        } else if (!document.hidden) {
          renderFrame(0, false);
          startLoop();
        }
      };

      if (document.fonts && typeof document.fonts.ready?.then === 'function') {
        void document.fonts.ready.then(() => {
          if (disposed) return;
          atlas = buildBlurredNumberAtlas();
          if (isStaticMode()) {
            renderFrame(0, true);
          }
        });
      }

      const resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const { width: nextW, height: nextH } = entry.contentRect;
        applyCanvasSize(nextW, nextH);
        if (isStaticMode()) {
          renderFrame(0, true);
        }
      });
      resizeObserver.observe(container);

      const handleVisibility = () => {
        if (document.hidden) {
          stopLoop();
        } else {
          syncMode();
        }
      };

      document.addEventListener('visibilitychange', handleVisibility);
      mediaQuery?.addEventListener?.('change', syncMode);

      syncMode();

      return () => {
        disposed = true;
        stopLoop();
        resizeObserver.disconnect();
        document.removeEventListener('visibilitychange', handleVisibility);
        mediaQuery?.removeEventListener?.('change', syncMode);
      };
    }, [enabled, reducedMotion]);

    if (!enabled) return null;

    return (
      <div
        ref={containerRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[var(--bg-deep)]"
      >
        <canvas
          ref={canvasRef}
          className="pointer-events-none block h-full w-full"
        />
      </div>
    );
  }
);

AmbientParticles.displayName = 'AmbientParticles';
