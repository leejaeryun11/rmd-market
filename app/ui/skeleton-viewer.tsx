"use client";

// 3D 뼈대 미리보기: 관절 데이터를 받아 가상 형상(점과 선)이 그 동작을 반복하는 모습을 그린다.
// 원본 영상은 쓰지 않는다 (PRD 7번). 마우스로 끌어 돌려 볼 수 있다.

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { JOINT_CONNECTIONS, JOINT_COUNT, type JointData } from "@/lib/joints";

export default function SkeletonViewer({ joints }: { joints: JointData }) {
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#070d1f");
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

    // 관절(점)과 뼈(선): 장면마다 좌표만 바꿔 끼운다
    const pointGeo = new THREE.BufferGeometry();
    const pointPos = new Float32Array(JOINT_COUNT * 3);
    pointGeo.setAttribute("position", new THREE.BufferAttribute(pointPos, 3));
    const points = new THREE.Points(pointGeo, new THREE.PointsMaterial({ color: "#f472b6", size: 0.06 }));
    scene.add(points);

    const lineGeo = new THREE.BufferGeometry();
    const linePos = new Float32Array(JOINT_CONNECTIONS.length * 2 * 3);
    lineGeo.setAttribute("position", new THREE.BufferAttribute(linePos, 3));
    const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: "#22d3ee" }));
    scene.add(lines);

    function showFrame(index: number) {
      const frame = joints.frames[index];
      frame.forEach(([x, y, z], i) => pointPos.set([x, y, z], i * 3));
      JOINT_CONNECTIONS.forEach(([a, b], i) => {
        linePos.set(frame[a], i * 6);
        linePos.set(frame[b], i * 6 + 3);
      });
      pointGeo.attributes.position.needsUpdate = true;
      lineGeo.attributes.position.needsUpdate = true;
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
      pointGeo.dispose();
      lineGeo.dispose();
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
