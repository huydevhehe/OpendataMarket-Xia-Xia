"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

// Hạt 3D (three, drei) khá nặng nên chỉ tải khi người dùng chủ động bật.
const BackgroundParticles = dynamic(() => import("./backgroundParticles"), {
  ssr: false,
});

// Nhiều trang tự gắn <Background /> trong khi layout gốc cũng đã gắn một cái.
// Chỉ cho đúng một cái vẽ tại một thời điểm: cái gắn sau cùng (trang hiện tại)
// được vẽ, các cái còn lại tạm nhường.
let stack: number[] = [];
let nextId = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function useIsTopInstance() {
  const [active, setActive] = useState(false);
  useEffect(() => {
    const id = ++nextId;
    const sync = () => setActive(stack[stack.length - 1] === id);
    stack = [...stack, id];
    listeners.add(sync);
    emit();
    return () => {
      listeners.delete(sync);
      stack = stack.filter((x) => x !== id);
      emit();
    };
  }, []);
  return active;
}

type Mode = "stars" | "3d" | "plain";

// Mặc định: sao tĩnh (vẽ một lần, không chuyển động nên gần như không tốn máy).
// Đổi thủ công rồi tải lại trang:
//   localStorage.setItem("odm-bg", "3d")     hạt 3D xoay theo chuột (nặng)
//   localStorage.setItem("odm-bg", "off")    chỉ gradient, không có sao
//   localStorage.removeItem("odm-bg")        về mặc định
function detectMode(): Mode {
  try {
    const v = window.localStorage.getItem("odm-bg");
    if (v === "3d") return "3d";
    if (v === "off") return "plain";
  } catch {
    /* localStorage bị chặn thì dùng mặc định */
  }
  return "stars";
}

const GLOW =
  "radial-gradient(ellipse at 20% 15%, rgba(139,92,246,0.22), transparent 55%)," +
  "radial-gradient(ellipse at 80% 85%, rgba(59,130,246,0.16), transparent 55%)";

// Vẽ sao bằng canvas 2D đúng một lần (vẽ lại chỉ khi đổi cỡ cửa sổ).
// Dùng bộ số ngẫu nhiên cố định để sao không nhảy vị trí khi đổi cỡ cửa sổ.
function StaticStars() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);

      let seed = 20240917;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

      const count = Math.min(280, Math.round((w * h) / 6500));
      for (let i = 0; i < count; i++) {
        const x = rnd() * w;
        const y = rnd() * h;
        const big = rnd() > 0.96;
        const r = big ? 1.8 + rnd() * 1.4 : 0.5 + rnd() * 1.1;
        const purple = rnd() > 0.55;
        ctx.globalAlpha = 0.3 + rnd() * 0.6;
        ctx.fillStyle = purple ? "#c4b5fd" : "#ffffff";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    draw();
    let timer: number | undefined;
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(draw, 150);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return <canvas ref={ref} className="block w-full h-full" />;
}

export default function Background() {
  const active = useIsTopInstance();
  const [mode, setMode] = useState<Mode | null>(null);

  useEffect(() => {
    setMode(detectMode());
  }, []);

  return (
    // phủ toàn màn, nằm dưới, không chặn chuột
    <div
      className="fixed inset-0 -z-10 pointer-events-none"
      style={active && mode && mode !== "3d" ? { backgroundImage: GLOW } : undefined}
    >
      {active && mode === "stars" && <StaticStars />}
      {active && mode === "3d" && <BackgroundParticles />}
    </div>
  );
}
