import { useEffect, useRef } from "react";

export type OrbState =
  | "idle"
  | "listening"
  | "transcribing"
  | "thinking"
  | "speaking";

interface DawitOrbProps {
  size?: "hero" | "stage" | "compact";
  state?: OrbState;
  audioLevel?: number;
  className?: string;
}

interface OrbParticle {
  theta: number;
  phi: number;
  radius: number;
  speed: number;
  size: number;
  hue: "blue" | "violet" | "cyan";
}

function createParticles(count: number): OrbParticle[] {
  const list: OrbParticle[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = i / count;
    const golden = i * 2.399963229728653;
    list.push({
      theta: golden,
      phi: Math.acos(1 - 2 * ((i + 0.5) / count)),
      radius: 0.72 + (i % 5) * 0.085,
      speed: 0.25 + (i % 4) * 0.14,
      size: 1.15 + (i % 3) * 0.65,
      hue: t < 0.42 ? "blue" : t < 0.78 ? "violet" : "cyan",
    });
  }
  return list;
}

const SIZE_CONFIG = {
  compact: { px: 42, particles: 26, rings: 2, shell: "w-10 h-10" },
  hero: { px: 208, particles: 68, rings: 5, shell: "w-44 h-44 sm:w-52 sm:h-52" },
  stage: { px: 256, particles: 84, rings: 6, shell: "w-56 h-56 sm:w-64 sm:h-64" },
};

export function DawitOrb({
  size = "hero",
  state = "idle",
  audioLevel = 0,
  className = "",
}: DawitOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<OrbState>(state);
  const levelRef = useRef(audioLevel);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    levelRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cfg = SIZE_CONFIG[size];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = cfg.px * dpr;
    canvas.height = cfg.px * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const particles = createParticles(cfg.particles);
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let time = 0;
    let smoothLevel = 0;
    let lastTs = performance.now();

    const draw = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      const curState = stateRef.current;
      const targetLevel =
        curState === "listening"
          ? levelRef.current
          : curState === "speaking"
            ? 0.42 + Math.sin(time * 6.4) * 0.22 + Math.sin(time * 11.2) * 0.1
            : curState === "thinking" || curState === "transcribing"
              ? 0.28 + Math.sin(time * 4.5) * 0.1
              : 0.06 + Math.sin(time * 1.4) * 0.03;

      smoothLevel += (targetLevel - smoothLevel) * Math.min(1, dt * 8.5);

      const speedMult =
        curState === "thinking" || curState === "transcribing"
          ? 2.25
          : curState === "speaking"
            ? 1.65
            : curState === "listening"
              ? 1.35 + smoothLevel * 0.9
              : 0.72;

      if (!reducedMotion) {
        time += dt * speedMult;
      }

      const w = cfg.px;
      const h = cfg.px;
      const cx = w / 2;
      const cy = h / 2;
      const baseR = w * 0.345;
      const R = baseR * (1 + smoothLevel * 0.09);

      ctx.clearRect(0, 0, w, h);

      // Outer atmospheric blue-violet aura
      const aura = ctx.createRadialGradient(cx, cy, R * 0.45, cx, cy, R * 1.42);
      aura.addColorStop(
        0,
        curState === "thinking"
          ? "rgba(139, 92, 246, 0.38)"
          : "rgba(59, 130, 246, 0.36)",
      );
      aura.addColorStop(0.5, "rgba(124, 58, 237, 0.2)");
      aura.addColorStop(1, "rgba(4, 7, 18, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.42, 0, Math.PI * 2);
      ctx.fill();

      // Clip interior of volumetric 3D sphere
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.clip();

      // Deep midnight navy core base
      const coreGrad = ctx.createRadialGradient(
        cx - R * 0.24,
        cy - R * 0.28,
        R * 0.08,
        cx,
        cy,
        R * 1.05,
      );
      coreGrad.addColorStop(0, "#1e3a8a");
      coreGrad.addColorStop(0.38, "#10204d");
      coreGrad.addColorStop(0.75, "#08102b");
      coreGrad.addColorStop(1, "#040712");
      ctx.fillStyle = coreGrad;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

      // Swirling plasma lobes inside the 3D sphere
      ctx.globalCompositeOperation = "lighter";
      const lobes = [
        {
          ox: Math.cos(time * 0.9) * R * 0.34,
          oy: Math.sin(time * 1.1) * R * 0.26,
          r: R * (0.78 + smoothLevel * 0.14),
          c0: "rgba(56, 189, 248, 0.42)",
          c1: "rgba(37, 99, 235, 0.16)",
        },
        {
          ox: Math.sin(time * 0.78 + 2.1) * R * 0.38,
          oy: Math.cos(time * 0.92 + 1.4) * R * 0.32,
          r: R * (0.82 + smoothLevel * 0.16),
          c0: "rgba(139, 92, 246, 0.46)",
          c1: "rgba(109, 40, 217, 0.15)",
        },
        {
          ox: Math.cos(time * 1.3 + 4.2) * R * 0.24,
          oy: Math.sin(time * 0.85 + 3.6) * R * 0.3,
          r: R * (0.64 + smoothLevel * 0.12),
          c0: "rgba(96, 165, 250, 0.42)",
          c1: "rgba(79, 70, 229, 0.12)",
        },
      ];

      for (const l of lobes) {
        const lg = ctx.createRadialGradient(
          cx + l.ox,
          cy + l.oy,
          0,
          cx + l.ox,
          cy + l.oy,
          l.r,
        );
        lg.addColorStop(0, l.c0);
        lg.addColorStop(0.55, l.c1);
        lg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(cx + l.ox, cy + l.oy, l.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3D Energy latitude ribbons wrapping smoothly around the sphere
      const segs = 56;
      for (let rIdx = 0; rIdx < cfg.rings; rIdx += 1) {
        const tiltX = 0.45 + rIdx * 0.55 + Math.sin(time * 0.35 + rIdx) * 0.2;
        const rotY = time * (0.45 + rIdx * 0.13) + rIdx * 1.1;
        const waveAmp = 0.06 + smoothLevel * 0.14;

        ctx.beginPath();
        let started = false;
        for (let s = 0; s <= segs; s += 1) {
          const a = (s / segs) * Math.PI * 2;
          const wave = Math.sin(a * 3 + time * 2.4 + rIdx * 1.7) * waveAmp;
          const x0 = Math.cos(a) * R * (0.9 + wave);
          const y0 = Math.sin(a * 2 + time * 0.8 + rIdx) * R * 0.22;
          const z0 = Math.sin(a) * R * (0.9 + wave);

          // Rotate Y
          const x1 = x0 * Math.cos(rotY) + z0 * Math.sin(rotY);
          const z1 = -x0 * Math.sin(rotY) + z0 * Math.cos(rotY);
          // Rotate X
          const y2 = y0 * Math.cos(tiltX) - z1 * Math.sin(tiltX);
          const z2 = y0 * Math.sin(tiltX) + z1 * Math.cos(tiltX);

          const px = cx + x1;
          const py = cy + y2;

          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }

          if (s === segs) {
            const frontBias = (z2 / R + 1) * 0.5;
            ctx.strokeStyle =
              rIdx % 2 === 0
                ? `rgba(96, 165, 250, ${0.24 + frontBias * 0.34})`
                : `rgba(167, 139, 250, ${0.22 + frontBias * 0.34})`;
            ctx.lineWidth = size === "compact" ? 0.9 : 1.35 + smoothLevel * 0.8;
            ctx.stroke();
          }
        }
      }

      // 3D Inner luminous core heartbeat
      const corePulse = ctx.createRadialGradient(
        cx,
        cy,
        0,
        cx,
        cy,
        R * (0.42 + smoothLevel * 0.22),
      );
      corePulse.addColorStop(0, "rgba(224, 242, 254, 0.72)");
      corePulse.addColorStop(0.32, "rgba(96, 165, 250, 0.45)");
      corePulse.addColorStop(0.68, "rgba(139, 92, 246, 0.2)");
      corePulse.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = corePulse;
      ctx.beginPath();
      ctx.arc(cx, cy, R * (0.42 + smoothLevel * 0.22), 0, Math.PI * 2);
      ctx.fill();

      // Depth-sorted 3D neural particles inside sphere
      const projected = particles
        .map((p) => {
          const th = p.theta + time * p.speed;
          const ph = p.phi + Math.sin(time * 0.3 + p.theta) * 0.14;
          const rr = R * p.radius * (0.94 + smoothLevel * 0.1);
          const x = rr * Math.sin(ph) * Math.cos(th);
          const y = rr * Math.cos(ph);
          const z = rr * Math.sin(ph) * Math.sin(th);
          return { x, y, z, p };
        })
        .sort((a, b) => a.z - b.z);

      for (const item of projected) {
        const depth = (item.z / R + 1) * 0.5;
        const alpha = 0.14 + depth * 0.7;
        const rad = item.p.size * (0.65 + depth * 0.75) * (size === "compact" ? 0.6 : 1);
        ctx.fillStyle =
          item.p.hue === "blue"
            ? `rgba(147, 197, 253, ${alpha})`
            : item.p.hue === "violet"
              ? `rgba(196, 181, 253, ${alpha})`
              : `rgba(125, 211, 252, ${alpha})`;
        ctx.beginPath();
        ctx.arc(cx + item.x, cy + item.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fresnel rim & glass specular highlight
      ctx.globalCompositeOperation = "source-over";
      const rim = ctx.createRadialGradient(cx, cy, R * 0.72, cx, cy, R);
      rim.addColorStop(0, "rgba(0,0,0,0)");
      rim.addColorStop(0.75, "rgba(59, 130, 246, 0.22)");
      rim.addColorStop(1, "rgba(196, 181, 253, 0.68)");
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();

      // Top-left studio glass reflection crescent
      const glint = ctx.createRadialGradient(
        cx - R * 0.34,
        cy - R * 0.36,
        R * 0.02,
        cx - R * 0.34,
        cy - R * 0.36,
        R * 0.52,
      );
      glint.addColorStop(0, "rgba(255, 255, 255, 0.42)");
      glint.addColorStop(0.35, "rgba(219, 234, 254, 0.14)");
      glint.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = glint;
      ctx.beginPath();
      ctx.arc(cx - R * 0.34, cy - R * 0.36, R * 0.52, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Crisp specular outer hairline ring
      ctx.strokeStyle =
        curState === "speaking" || curState === "listening"
          ? "rgba(147, 197, 253, 0.55)"
          : "rgba(167, 139, 250, 0.3)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [size]);

  const cfg = SIZE_CONFIG[size];
  const showOuterRings = size !== "compact";

  return (
    <div
      className={`relative flex items-center justify-center shrink-0 select-none ${cfg.shell} ${className}`}
      aria-hidden="true"
    >
      {/* Ambient breathing halo behind the 3D orb */}
      <div
        className={`absolute inset-2 rounded-full blur-2xl pointer-events-none ${
          state === "thinking"
            ? "bg-violet-500/35"
            : "bg-gradient-to-tr from-blue-600/35 via-indigo-500/25 to-violet-500/35"
        } animate-halo-breathe`}
      />

      {/* Tilted CSS 3D gyroscope orbital rings */}
      {showOuterRings && (
        <div
          className="absolute inset-0 pointer-events-none flex items-center justify-center"
          style={{ perspective: "700px" }}
        >
          <span
            className="absolute w-[92%] h-[92%] rounded-full border border-blue-400/35 shadow-[0_0_16px_rgba(59,130,246,0.3)] animate-orb-ring-a"
          />
          <span
            className="absolute w-[104%] h-[104%] rounded-full border border-violet-400/28 shadow-[0_0_16px_rgba(139,92,246,0.24)] animate-orb-ring-b"
          />
        </div>
      )}

      {/* Volumetric 3D Canvas Sphere */}
      <canvas
        ref={canvasRef}
        className="relative z-10 w-full h-full block"
      />
    </div>
  );
}
