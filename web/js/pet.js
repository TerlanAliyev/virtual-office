// Ofis pişiyi "Bayt": dəhlizlər qrafı üzrə gəzir, oturur, yalanır, divanda yatır
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { mat, box, sphere, rand, pick, html } from './util.js';

// Qovşaqlar: masa sıraları arasındakı dəhlizlər + kənar keçidlər + sevimli yerlər
const XS = [-8.5, -5.4, -1.8, 1.8, 5.4, 8.5];
const ROWS = [-3.2, 1.5, 6.2];
const NODES = [];
const EDGES = new Map();
function node(x, z, kind = 'path', y = 0) { NODES.push({ x, z, kind, y }); return NODES.length - 1; }
function link(a, b) {
  if (!EDGES.has(a)) EDGES.set(a, []);
  if (!EDGES.has(b)) EDGES.set(b, []);
  EDGES.get(a).push(b); EDGES.get(b).push(a);
}
const grid = ROWS.map((z) => XS.map((x) => node(x, z)));
grid.forEach((row) => row.forEach((n, i) => { if (i) link(row[i - 1], n); }));
for (const col of [0, XS.length - 1]) for (let r = 1; r < ROWS.length; r++) link(grid[r - 1][col], grid[r][col]);
const sofa = node(11.15, 4.9, 'sleep', 0.62); // divan oturacağının üstü
link(sofa, grid[1][5]); link(sofa, grid[2][5]);
const bossFeet = node(1.9, -4.5, 'sit');
link(bossFeet, grid[0][3]);
const windowSill = node(-10.6, -1.0, 'sit');
link(windowSill, grid[0][0]); link(windowSill, grid[1][0]);
const kitchen = node(9.6, -5.6, 'sit');
link(kitchen, grid[0][5]);
const meetingRug = node(-9.0, 3.6, 'groom');
link(meetingRug, grid[1][0]); link(meetingRug, grid[2][0]);

export class Cat {
  constructor(scene) {
    this.scene = scene;
    this.at = grid[2][4];
    this.target = null;
    this.state = 'idle';
    this.until = performance.now() / 1000 + 2;
    this.zTimer = 0;
    this.build();
    const n = NODES[this.at];
    this.root.position.set(n.x, 0, n.z);
  }

  build() {
    const fur = mat(0xe08a3c, { roughness: 0.9 });
    const furDark = mat(0xb4652a, { roughness: 0.9 });
    const white = mat(0xfaf3e8);
    const root = this.root = new THREE.Group();
    const body = this.body = new THREE.Group();
    root.add(body);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.28, 4, 12), fur);
    torso.rotation.x = Math.PI / 2;
    torso.position.y = 0.2;
    torso.castShadow = true;
    body.add(torso);
    for (let k = 0; k < 3; k++) { const st = box(0.23, 0.02, 0.04, furDark, 0, 0.31, -0.1 + k * 0.1); st.scale.x = 0.9; body.add(st); }
    body.add(sphere(0.09, white, 0, 0.17, 0.16, 10));
    this.legs = [];
    for (const [x, z] of [[-0.07, 0.14], [0.07, 0.14], [-0.07, -0.14], [0.07, -0.14]]) {
      const leg = new THREE.Group();
      leg.position.set(x, 0.16, z);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.028, 0.16, 8), fur);
      m.position.y = -0.08; m.castShadow = true;
      leg.add(m, sphere(0.034, white, 0, -0.15, 0.01, 8));
      body.add(leg);
      this.legs.push(leg);
    }
    const head = this.head = new THREE.Group();
    head.position.set(0, 0.33, 0.24);
    head.add(sphere(0.11, fur, 0, 0, 0, 16));
    const muzzle = sphere(0.055, white, 0, -0.035, 0.08, 10);
    muzzle.scale.set(1.2, 0.8, 0.8);
    head.add(muzzle, sphere(0.015, 0xd9707a, 0, -0.01, 0.125, 6));
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 4), fur);
      ear.position.set(s * 0.065, 0.1, 0);
      ear.rotation.z = -s * 0.25;
      head.add(ear);
      const eye = sphere(0.018, 0x2b6b2b, s * 0.045, 0.02, 0.095, 8);
      head.add(eye);
      for (const dy of [-0.01, 0.01]) {
        const wh = box(0.09, 0.003, 0.003, 0xffffff, s * 0.09, -0.03 + dy, 0.09);
        wh.rotation.z = s * dy * 8;
        head.add(wh);
      }
    }
    this.eyesOpen = head.children.filter((c) => c.geometry?.parameters?.radius === 0.018);
    body.add(head);
    // Quyruq — seqmentlər zənciri
    this.tail = [];
    let parent = body;
    let pos = new THREE.Vector3(0, 0.25, -0.24);
    for (let k = 0; k < 5; k++) {
      const seg = new THREE.Group();
      seg.position.copy(pos);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.09, 6), k % 2 ? furDark : fur);
      m.position.y = 0.045;
      seg.add(m);
      parent.add(seg);
      this.tail.push(seg);
      parent = seg;
      pos = new THREE.Vector3(0, 0.09, 0);
    }
    this.tail[0].rotation.x = -0.9;

    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.7), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.25;
    hit.userData.pet = this;
    root.add(hit);
    this.hit = hit;

    this.bubbleEl = html('bubble hide');
    const b = new CSS2DObject(this.bubbleEl);
    b.position.y = 0.75;
    root.add(b);
    this.scene.add(root);
  }

  say(text, s = 3) {
    this.bubbleEl.textContent = text;
    this.bubbleEl.classList.remove('hide');
    this.bubbleUntil = performance.now() / 1000 + s;
  }

  get status() {
    return { idle: 'oturub', walk: 'gəzir', sit: 'oturub', groom: 'yalanır', sleep: 'yatır' }[this.state] || this.state;
  }

  pet() {
    this.say(pick(['miyav 😺', 'mrrr…', '❤️']), 2.5);
    if (this.state === 'sleep') this.state = 'sit';
  }

  chooseNext(night) {
    const options = EDGES.get(this.at);
    // Gecə divana üstünlük ver
    if (night && Math.random() < 0.5) {
      const toward = options.find((o) => o === sofa) ?? null;
      if (toward !== null) return toward;
    }
    return pick(options);
  }

  update(dt, t, effects, night) {
    const now = performance.now() / 1000;
    if (this.bubbleUntil && now > this.bubbleUntil) { this.bubbleEl.classList.add('hide'); this.bubbleUntil = 0; }

    if (this.state === 'walk') {
      const n = NODES[this.target];
      const p = this.root.position;
      const dx = n.x - p.x, dz = n.z - p.z;
      const dist = Math.hypot(dx, dz);
      const step = 0.75 * dt;
      if (dist <= step) {
        p.set(n.x, n.y, n.z);
        this.at = this.target;
        const kind = n.kind;
        if (kind === 'sleep') { this.state = 'sleep'; this.until = now + rand(night ? 60 : 25, night ? 140 : 50); }
        else if (kind === 'groom') { this.state = 'groom'; this.until = now + rand(5, 10); }
        else if (kind === 'sit' || Math.random() < 0.3) { this.state = 'sit'; this.until = now + rand(4, 12); }
        else { this.target = this.chooseNext(night); }
      } else {
        p.x += (dx / dist) * step;
        p.z += (dz / dist) * step;
        // Divana tullanma / düşmə
        const wantY = dist < 0.7 ? n.y : 0;
        p.y += (wantY - p.y) * Math.min(1, dt * 6);
        const yaw = Math.atan2(dx, dz);
        let d = yaw - this.root.rotation.y;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        this.root.rotation.y += d * Math.min(1, dt * 8);
      }
    } else if (now > this.until) {
      this.target = this.chooseNext(night);
      this.state = 'walk';
    }

    // Poza
    const walking = this.state === 'walk';
    this.legs.forEach((leg, i) => { leg.rotation.x = walking ? Math.sin(t * 10 + (i % 2 ? 0 : Math.PI) + (i > 1 ? Math.PI / 2 : 0)) * 0.5 : 0; });
    const sleeping = this.state === 'sleep';
    const sitting = this.state === 'sit' || this.state === 'groom';
    const tgtY = sleeping ? -0.12 : 0;
    this.body.position.y += (tgtY - this.body.position.y) * Math.min(1, dt * 4);
    const tgtPitch = sitting ? -0.45 : 0;
    this.body.rotation.x += (tgtPitch - this.body.rotation.x) * Math.min(1, dt * 4);
    this.body.rotation.z = sleeping ? 0.25 : 0;
    this.head.rotation.x = sleeping ? 0.5 : this.state === 'groom' ? 0.6 + Math.sin(t * 8) * 0.15 : Math.sin(t * 0.7) * 0.08;
    this.head.rotation.y = sleeping ? 0.4 : Math.sin(t * 0.4) * 0.4;
    for (const e of this.eyesOpen) e.scale.y = sleeping ? 0.15 : 1;
    this.tail.forEach((seg, k) => {
      if (k === 0) seg.rotation.x = sleeping ? -1.4 : -0.9 + Math.sin(t * 2) * 0.1;
      else seg.rotation.z = Math.sin(t * (sleeping ? 0.8 : 2.4) - k * 0.6) * (sleeping ? 0.15 : 0.35);
    });

    if (sleeping) {
      this.zTimer -= dt;
      if (this.zTimer <= 0) { this.zTimer = 1.1; effects.zzz(this.root.position.clone().setY(0.55)); }
    }
  }
}
