// 무료 3D 모델(poly.pizza, CC0/CC-BY) 불러오기. 출처는 CREDITS.md에 있어요.
// 필요할 때 한 번만 받아 두고, 크기를 맞춰서 복제해 써요. 못 받으면 코드로 만든 모양을 그대로 써요.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { clone as skClone } from '../vendor/SkeletonUtils.js';

const loader = new GLTFLoader();
const cache = {};   // 이름 → Promise<Object3D | null>
const done = {};    // 이름 → Object3D (다 받은 것)

// 말로 쓸 동물: 이모지 → 파일
export const CHAR = { '🦁':'lion', '🐯':'tiger', '🐰':'rabbit', '🐣':'chick', '🐶':'dog', '🐱':'cat', '🐼':'panda', '🦊':'fox', '🐸':'frog', '🐻':'bear', '🐧':'penguin' };
// 랜드마크: 칸 번호 → [파일, 이름]
export const LMF = { 29:['lm29','에펠탑'], 28:['lm28','빅벤'], 34:['lm34','자유의 여신상'], 23:['lm23','콜로세움'], 21:['lm21','파르테논 신전'],
  6:['lm6','피라미드'], 4:['lm4','싱가포르 플라이어'], 37:['lm37','천단'], 38:['lm38','센소지 오층탑'], 39:['lm39','N서울타워'] };

export function load(name){
  if (cache[name]) return cache[name];
  return cache[name] = new Promise(res => {
    loader.load(`models/${name}.glb`, gl => {
      const o = gl.scene;
      o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; if (m.material) { m.material.side = THREE.FrontSide; } } });
      done[name] = o; res(o);
    }, undefined, e => { console.warn('모델을 못 불러왔어요', name, e); res(null); });
  });
}
export const ready = name => done[name] || null;

// 바닥 가운데에 놓고, 높이 h · 너비 w · 깊이 d 안에 들어가게 크기를 맞춘 복제본
export function fit(name, w, d, h){
  const src = done[name]; if (!src) return null;
  const o = skClone(src); o.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(o, true), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const s = Math.min(w / Math.max(size.x, 1e-6), d / Math.max(size.z, 1e-6), h / Math.max(size.y, 1e-6));
  const wrap = new THREE.Group(); o.position.set(-c.x, -box.min.y, -c.z); wrap.add(o); wrap.scale.setScalar(s);
  const g = new THREE.Group(); g.add(wrap); return g;
}
