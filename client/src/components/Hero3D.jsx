import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { reduced } from '../hooks/useGsap';

/** A floating stack of books with an orbit ring and dust particles. */
export default function Hero3D() {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(45, el.clientWidth / el.clientHeight, 0.1, 100);
    cam.position.set(0, 0.4, 6.5);
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight, false);
    el.appendChild(renderer.domElement);

    const group = new THREE.Group();
    scene.add(group);
    [0x14b8a6, 0xf0fdfa, 0x115e59, 0x99f6e4, 0x1e293b].forEach((c, i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(2.4 - i * 0.12, 0.38, 1.7), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.1 }));
      m.position.y = i * 0.42 - 0.8; m.rotation.y = i * 0.35; group.add(m);
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.015, 8, 100), new THREE.MeshBasicMaterial({ color: 0xf0fdfa }));
    ring.rotation.x = 1.25; group.add(ring);
    const pos = new Float32Array(150 * 3).map(() => (Math.random() - 0.5) * 11);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.04, color: 0x99f6e4 })); scene.add(pts);
    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const dl = new THREE.DirectionalLight(0xffffff, 1.2); dl.position.set(3, 5, 4); scene.add(dl);

    let my = 0, raf;
    const move = (e) => { const b = el.getBoundingClientRect(); my = (e.clientY - b.top) / b.height - 0.5; };
    el.addEventListener('pointermove', move);
    const ro = new ResizeObserver(() => { renderer.setSize(el.clientWidth, el.clientHeight, false); cam.aspect = el.clientWidth / el.clientHeight; cam.updateProjectionMatrix(); renderer.render(scene, cam); });
    ro.observe(el);
    if (!reduced()) gsap.from(group.scale, { x: 0, y: 0, z: 0, duration: 1.1, ease: 'back.out(1.5)' });
    const loop = () => {
      group.rotation.y += reduced() ? 0 : 0.006;
      group.rotation.x += (my * 0.5 - group.rotation.x) * 0.05;
      group.position.y = reduced() ? 0 : Math.sin(Date.now() / 900) * 0.12;
      pts.rotation.y += 0.0007;
      renderer.render(scene, cam);
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); el.removeEventListener('pointermove', move);
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
      renderer.dispose(); renderer.domElement.remove();
    };
  }, []);
  return <div ref={ref} style={{ width: '100%', height: '100%', minHeight: 220 }} aria-hidden="true" />;
}
