"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Points, PointMaterial } from "@react-three/drei";
import { useRef, useMemo, useEffect } from "react";
import * as THREE from "three";

const PARTICLE_COUNT = 1800;
const FPS = 30;

function Particles() {
  const ref = useRef<THREE.Points>(null!);
  const mouse = useRef({ x: 0, y: 0 });

  // Lắng nghe chuột toàn trang
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.current.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  // Tạo hạt (ổn định, chỉ tạo 1 lần)
  const positions = useMemo(() => {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      arr[i * 3 + 0] = (Math.random() - 0.5) * 20;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 20;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 20;
    }
    return arr;
  }, []);

  // Animation: tự xoay + theo chuột
  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.getElapsedTime();
    ref.current.rotation.x = Math.sin(t / 4) / 2 + mouse.current.y * 1.2;
    ref.current.rotation.y = Math.cos(t / 4) / 2 + mouse.current.x * 1.2;
  });

  return (
    <Points ref={ref} positions={positions} stride={3} frustumCulled>
      <PointMaterial
        transparent
        color="#8B5CF6"
        size={0.06}
        sizeAttenuation
        depthWrite={false}
      />
    </Points>
  );
}

// Canvas chạy ở chế độ "demand": chỉ vẽ khi được gọi, giới hạn 30 khung/giây
// và dừng hẳn khi tab bị ẩn, thay vì vẽ liên tục 60 khung/giây.
function FrameLimiter() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
    const id = window.setInterval(() => {
      if (!document.hidden) invalidate();
    }, 1000 / FPS);
    return () => window.clearInterval(id);
  }, [invalidate]);
  return null;
}

export default function BackgroundParticles() {
  return (
    <Canvas
      frameloop="demand"
      camera={{ position: [0, 0, 8], fov: 75 }}
      dpr={1}
      gl={{ antialias: false, powerPreference: "low-power" }}
    >
      <FrameLimiter />
      <Particles />
    </Canvas>
  );
}
