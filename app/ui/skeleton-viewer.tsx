"use client";

// 3D 미리보기: 관절 데이터를 받아 빛나는 격자 무늬 가상 사람 형상이 그 동작을 반복하는 모습을 그린다.
// 원본 영상은 쓰지 않는다 (PRD 7번). 마우스로 끌어 돌려 볼 수 있다.

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { JointData } from "@/lib/joints";
import { createHumanFigure } from "@/app/ui/human-figure";

export default function SkeletonViewer({ joints }: { joints: JointData }) {
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;

    const scene = new THREE.Scene();
    // 사진처럼 가운데가 밝은 남색 바탕
    scene.background = new THREE.Color("#0a1630");
    const camera = new THREE.PerspectiveCamera(45, box.clientWidth / box.clientHeight, 0.1, 50);
    camera.position.set(1.8, 1.4, 2.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(box.clientWidth, box.clientHeight);
    renderer.domElement.setAttribute("aria-label", "3D 뼈대 미리보기");
    box.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.9, 0);
    controls.update();

    // 바닥 격자
    scene.add(new THREE.GridHelper(4, 16, "#155e75", "#1e293b"));

    // 가상 사람 형상: 장면마다 관절 좌표를 따라 몸 각 부분의 위치·방향을 바꾼다
    const figure = createHumanFigure();
    scene.add(figure.object);

    function showFrame(index: number) {
      figure.update(joints.frames[index]);
    }

    const start = performance.now();
    let raf = 0;
    function tick(now: number) {
      // 첫 장면 시각(now)이 start보다 아주 조금 이를 수 있어 음수가 되지 않게 막는다
      const elapsed = Math.max(0, now - start);
      const frameIndex = Math.floor((elapsed / 1000) * joints.fps) % joints.frames.length;
      showFrame(frameIndex);
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);

    // 화면 크기가 바뀌면 그림 크기도 맞춘다
    const resize = new ResizeObserver(() => {
      camera.aspect = box.clientWidth / box.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(box.clientWidth, box.clientHeight);
    });
    resize.observe(box);

    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      controls.dispose();
      figure.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [joints]);

  return (
    <div className="relative">
      <div ref={boxRef} className="aspect-square w-full cursor-grab overflow-hidden rounded-xl border border-cyan-400/20 shadow-[0_0_30px_rgb(34_211_238/0.15)] active:cursor-grabbing" />
      {/* 돌려 볼 수 있다는 것을 알려 주는 안내 (그림 위에 겹쳐 표시하고, 마우스 조작은 막지 않는다) */}
      <p className="pointer-events-none absolute inset-x-0 bottom-3 mx-auto w-fit rounded-full bg-black/60 px-3 py-1 text-xs text-white">
        가상 형상 미리보기 · 끌어서 돌리기 · 휠로 확대
      </p>
    </div>
  );
}
