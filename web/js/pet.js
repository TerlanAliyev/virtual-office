// Ofis pişiyi "Pələng": dəhlizlər qrafı üzrə gəzir, oturur, yalanır, kamin qarşısında yatır
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { mat, box, sphere, rand, pick, html } from './util.js';

// Qovşaqlar: dəhliz, otaq qapıları, ümumi zona sütunları + sevimli yerlər
import { CORR, DEPTS } from './layout.js';
const NODES = [];
const EDGES = new Map();
function node(x, z, kind = 'path', y = 0) { NODES.push({ x, z, kind, y }); return NODES.length - 1; }
function link(a, b) {
  if (!EDGES.has(a)) EDGES.set(a, []);
  if (!EDGES.has(b)) EDGES.set(b, []);
  EDGES.get(a).push(b); EDGES.get(b).push(a);
}
function chain(...ids) { for (let i = 1; i < ids.length; i++) link(ids[i - 1], ids[i]); return ids; }

// Dəhliz
const corr = [-6.6, ...DEPTS.map((d) => d.cx), -2.4, 2.4, 4.6, 6.6].sort((a, b) => a - b).map((x) => node(x, CORR));
chain(...corr);
const atCorr = (x) => corr.find((i) => NODES[i].x === x);
// Otaqların içi
const rooms = {};
for (const d of DEPTS) { rooms[d.id] = node(d.cx, -2.5); link(rooms[d.id], atCorr(d.cx)); }
const bossFeet = node(-0.15, -3.1, 'sit');
link(bossFeet, rooms.lead);
const qaCorner = node(-5.5, -3.0, 'groom');
link(qaCorner, rooms.qa);
const serverWarm = node(7.0, -4.6, 'sleep'); // isti server şkafının yanı
link(serverWarm, rooms.data);
// Ümumi zona: iki sütun + ön sıra
const left = chain(atCorr(-2.4), node(-2.4, 2.2), node(-2.4, 5.3));
const right = chain(atCorr(4.6), node(4.6, 1.4), node(4.6, 3.2), node(4.6, 5.3));
const front = chain(left[2], node(0, 5.3), right[3]);
void front;
const fireRug = node(6.5, 3.2, 'sleep');            // kaminin qarşısındakı xəz xalça
link(fireRug, right[2]);
const treeSpot = node(3.6, 5.3, 'sit');
link(treeSpot, right[3]);
const beanbag = node(-6.7, 5.2, 'sleep', 0.5);       // puf
link(beanbag, left[2]);
const sill = node(-7.6, 0.4, 'sit', 0.9);            // pəncərə altı
link(sill, atCorr(-6.6));
const kitchen = node(6.6, 0.4, 'sit');
link(kitchen, atCorr(6.6));

export class Cat {
  constructor(scene) {
    this.scene = scene;
    this.at = fireRug;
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
    // Qırmızı boyunbağı + qızılı zınqırov
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 6, 18), mat(0xc0262e));
    collar.position.set(0, 0.28, 0.19);
    collar.rotation.x = Math.PI / 2 - 0.5;
    body.add(collar, sphere(0.022, mat(0xd9b26f, { metalness: 0.8, roughness: 0.25 }), 0, 0.22, 0.25, 8));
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
    // Gecədir — yatmaq üçün isti yerə üstünlük ver
    if (night && Math.random() < 0.45) {
      const bed = options.find((o) => NODES[o].kind === 'sleep');
      if (bed !== undefined) return bed;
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
        if (kind === 'sleep') { this.state = 'sleep'; this.until = now + rand(night ? 30 : 20, night ? 80 : 45); }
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
