import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { soundEngine } from '../utils/sound';

export interface NeonFlowerCanvasHandle {
  launchVolley: (count?: number) => void;
}

const NEON_COLORS = [
  '#27edff',
  '#20aaff',
  '#5865ff',
  '#a64aff',
  '#ff4bc8',
  '#ffad42',
  '#ff06d4',
  '#65f5a0',
];

interface Star {
  x: number;
  y: number;
  r: number;
  baseA: number;
  phase: number;
  speed: number;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  trail: Array<{ x: number; y: number }>;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  r: number;
  trail: Array<{ x: number; y: number }>;
}

export const NeonFlowerCanvas = forwardRef<NeonFlowerCanvasHandle>(
  function NeonFlowerCanvas(_props, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const burstAtRef = useRef<((x: number, y: number) => void) | null>(null);
    const launchRocketRef = useRef<((targetX?: number, targetY?: number) => void) | null>(null);

    useImperativeHandle(ref, () => ({
      launchVolley(count = 4) {
        for (let i = 0; i < count; i++) {
          window.setTimeout(() => {
            launchRocketRef.current?.();
          }, i * 160);
        }
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let width = window.innerWidth;
      let height = window.innerHeight;
      let dpr = Math.min(window.devicePixelRatio || 1, 2);

      let stars: Star[] = [];
      const rockets: Rocket[] = [];
      const sparks: Spark[] = [];

      const seedStars = () => {
        const count = Math.min(200, Math.max(90, Math.floor((width * height) / 7500)));
        stars = Array.from({ length: count }, () => ({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 0.5 + Math.random() * 1.4,
          baseA: 0.25 + Math.random() * 0.65,
          phase: Math.random() * Math.PI * 2,
          speed: 0.7 + Math.random() * 1.8,
        }));
      };

      const resize = () => {
        width = window.innerWidth;
        height = window.innerHeight;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        seedStars();
      };

      resize();
      window.addEventListener('resize', resize);

      const createBurst = (bx: number, by: number) => {
        const primary = NEON_COLORS[Math.floor(Math.random() * NEON_COLORS.length)];
        const secondary = NEON_COLORS[Math.floor(Math.random() * NEON_COLORS.length)];
        const count = width < 640 ? 48 : 74;

        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
          const speed = (1.6 + Math.random() * 4.4) * (i % 3 === 0 ? 1.18 : 0.85);
          sparks.push({
            x: bx,
            y: by,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0,
            maxLife: 48 + Math.random() * 34,
            color: i % 2 === 0 ? primary : secondary,
            r: 1.4 + Math.random() * 1.8,
            trail: [],
          });
        }
        soundEngine.playFireworkPop();
      };

      const launchRocket = (targetX?: number, targetY?: number) => {
        const tx = targetX ?? width * (0.12 + Math.random() * 0.76);
        const ty = targetY ?? height * (0.14 + Math.random() * 0.42);
        const color = NEON_COLORS[Math.floor(Math.random() * NEON_COLORS.length)];
        rockets.push({
          x: tx + (Math.random() - 0.5) * 70,
          y: height + 10,
          vx: (tx - (tx + (Math.random() - 0.5) * 70)) * 0.015,
          vy: -(6.8 + Math.random() * 3.4),
          targetY: ty,
          color,
          trail: [],
        });
      };

      burstAtRef.current = createBurst;
      launchRocketRef.current = launchRocket;

      // Opening celebration volley
      window.setTimeout(() => launchRocket(width * 0.25, height * 0.26), 250);
      window.setTimeout(() => launchRocket(width * 0.75, height * 0.24), 600);
      window.setTimeout(() => launchRocket(width * 0.5, height * 0.2), 950);

      let raf = 0;
      let t = 0;
      let nextAutoRocket = 1.4;

      const drawNeonFlower = (cx: number, cy: number, maxR: number, time: number) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.globalCompositeOperation = 'lighter';

        const layerCount = 8;
        const petals = 12;

        for (let l = 0; l < layerCount; l++) {
          const color = NEON_COLORS[l % NEON_COLORS.length];
          const phase = time * (0.28 + l * 0.045) * (l % 2 === 0 ? 1 : -1);
          const breathe = 0.84 + Math.sin(time * 1.15 + l * 0.7) * 0.16;
          const layerR = maxR * (0.26 + (l / (layerCount - 1)) * 0.74) * breathe;

          ctx.save();
          ctx.rotate(phase);
          ctx.strokeStyle = color;
          ctx.shadowColor = color;
          ctx.shadowBlur = width < 640 ? 10 : 16;
          ctx.lineWidth = l % 2 === 0 ? 1.7 : 1.15;
          ctx.globalAlpha = 0.34 + (1 - l / layerCount) * 0.38;

          ctx.beginPath();
          const steps = 160;
          for (let i = 0; i <= steps; i++) {
            const a = (i / steps) * Math.PI * 2;
            const k = petals / 2;
            const wave = Math.cos(k * a + Math.sin(time * 0.8 + l) * 0.6);
            const r = layerR * (0.36 + 0.64 * Math.abs(wave));
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();

          // Glowing tip pearls at petal crests
          ctx.fillStyle = color;
          for (let p = 0; p < petals; p++) {
            const pa = (p / petals) * Math.PI * 2;
            const px = Math.cos(pa) * layerR * 0.99;
            const py = Math.sin(pa) * layerR * 0.99;
            ctx.beginPath();
            ctx.arc(px, py, 1.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Luminous warm center core
        const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, maxR * 0.28);
        coreGrad.addColorStop(0, 'rgba(255, 245, 220, 0.85)');
        coreGrad.addColorStop(0.35, 'rgba(39, 237, 255, 0.38)');
        coreGrad.addColorStop(0.7, 'rgba(166, 74, 255, 0.16)');
        coreGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(0, 0, maxR * 0.28, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      };

      const render = () => {
        t += 0.016;
        // Pure pitch-black night sky with gentle trail fade for crisp glowing motion
        ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
        ctx.fillRect(0, 0, width, height);

        // Twinkling stars
        for (const s of stars) {
          const alpha = s.baseA * (0.55 + Math.sin(t * s.speed + s.phase) * 0.45);
          ctx.fillStyle = `rgba(240, 248, 255, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Center the symmetrical Neon Flower slightly above the bottom card
        const flowerY = height < 720 ? height * 0.34 : height * 0.39;
        const flowerR = Math.min(width * 0.36, height * 0.27, 235);
        drawNeonFlower(width * 0.5, flowerY, flowerR, t);

        // Auto-launch gentle fireworks
        nextAutoRocket -= 0.016;
        if (nextAutoRocket <= 0) {
          launchRocket();
          nextAutoRocket = 1.65 + Math.random() * 1.45;
        }

        // Update rockets
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i];
          r.trail.push({ x: r.x, y: r.y });
          if (r.trail.length > 9) r.trail.shift();

          r.x += r.vx;
          r.y += r.vy;
          r.vy += 0.055;

          // Draw rising rocket trail
          if (r.trail.length > 1) {
            ctx.strokeStyle = r.color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            r.trail.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
            ctx.stroke();
          }
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(r.x, r.y, 2.2, 0, Math.PI * 2);
          ctx.fill();

          if (r.y <= r.targetY || r.vy >= -0.8) {
            createBurst(r.x, r.y);
            rockets.splice(i, 1);
          }
        }

        // Update explosion sparks
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.trail.push({ x: sp.x, y: sp.y });
          if (sp.trail.length > 5) sp.trail.shift();

          sp.x += sp.vx;
          sp.y += sp.vy;
          sp.vx *= 0.968;
          sp.vy *= 0.968;
          sp.vy += 0.055;
          sp.life += 1;

          const alpha = Math.max(0, 1 - sp.life / sp.maxLife);
          if (sp.trail.length > 1) {
            ctx.strokeStyle = sp.color;
            ctx.globalAlpha = alpha * 0.55;
            ctx.lineWidth = sp.r * 0.9;
            ctx.beginPath();
            sp.trail.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
            ctx.stroke();
          }
          ctx.globalAlpha = alpha;
          ctx.fillStyle = sp.color;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r * (0.4 + alpha * 0.6), 0, Math.PI * 2);
          ctx.fill();

          if (sp.life >= sp.maxLife) {
            sparks.splice(i, 1);
          }
        }
        ctx.restore();

        raf = window.requestAnimationFrame(render);
      };

      // Initial pitch-black fill
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);
      raf = window.requestAnimationFrame(render);

      return () => {
        window.cancelAnimationFrame(raf);
        window.removeEventListener('resize', resize);
      };
    }, []);

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      soundEngine.unlock();
      burstAtRef.current?.(e.clientX, e.clientY);
    };

    return (
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        aria-label="Interactive starry neon flower and fireworks display — tap anywhere for fireworks"
        className="absolute inset-0 h-full w-full cursor-pointer touch-none bg-black"
      />
    );
  },
);
