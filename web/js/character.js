// Personaj: fərdi görünüş (dəri, saç, eynək, rol aksesuarı), üz ifadələri (qırpma, gülüş),
// jestlər (dartınma, qəhvə, telefon, sevinc, oyun, əl isitmə), Şaxta baba papağı, yeriş və marşrutlar.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { mat, box, sphere, html, rand, pick, nowS, seeded } from './util.js';
import { CORR, ROOM_FRONT, INNER_Z, DOOR, SPOTS } from './layout.js';

const WALK_SPEED = 1.45;
const WORK_TIMEOUT_S = 15 * 60;
const spotTaken = new Map();

const SKIN = [0xf1c7a5, 0xe0ac85, 0xc68b62, 0x9a6440, 0xf5d6c0];
const HAIR = [0x2b1d14, 0x4a2f1d, 0x8a5a2b, 0xc9a46a, 0x1b1b1b, 0x7a3b2a, 0x5b5b5b];
const PANTS = [0x34383f, 0x2c3e50, 0x4a4036, 0x3d3d3d, 0x1f2a36];

const LOOKS = {
  'claude': { hair: 'short', hairColor: 0x3a2a20, skin: 0xe8b894, headset: true },
  'qa-engineer': { hair: 'spiky', hairColor: 0x8a5a2b, glasses: true, badge: 0x4caf7a },
  'security-reviewer': { hair: 'short', hairColor: 0x1b1b1b, cap: 0x23272e, shield: true, skin: 0xc68b62 },
  'sql-script-reviewer': { hair: 'long', hairColor: 0x2b1d14, glasses: true, badge: 0x4a7fd4 },
  'business-analyst': { hair: 'bun', hairColor: 0x7a3b2a, badge: 0x9b6bd6, skin: 0xf5d6c0 },
};

export class Character {
  constructor(scene, id, info, desk, { temporary = false, effects } = {}) {
    this.scene = scene;
    this.id = id;
    this.info = info;
    this.desk = desk;
    this.temporary = temporary;
    this.effects = effects;
    this.working = false;
    this.lastActivity = 0;
    this.idleSince = nowS();
    this.mode = 'sit';
    this.path = [];
    this.sitAmt = 1;
    this.sitTarget = 1;
    this.phase = Math.random() * 10;
    this.nextWander = nowS() + rand(15, 60);
    this.nextGesture = nowS() + rand(8, 25);
    this.gesture = null;
    this.gestureUntil = 0;
    this.nextBlink = nowS() + rand(1, 4);
    this.glyphTimer = 0;
    const r = seeded(id);
    this.look = { skin: SKIN[(r() * SKIN.length) | 0], hairColor: HAIR[(r() * HAIR.length) | 0], hair: pick(['short', 'bun', 'spiky', 'long']), pants: PANTS[(r() * PANTS.length) | 0], glasses: r() < 0.3, ...LOOKS[id] };
    this.build();
    this.placeAtSeat();
  }

  // ---------- Model ----------
  build() {
    const L = this.look;
    const color = this.info.color;
    const root = this.root = new THREE.Group();
    const body = this.body = new THREE.Group();
    root.add(body);
    const skin = mat(L.skin, { roughness: 0.6 });
    const pants = mat(L.pants);
    const shirt = mat(color, { roughness: 0.7 });
    const shoe = mat(0x1d1d1f, { roughness: 0.5 });

    const limb = (len, r, m) => {
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len - 2 * r, 4, 10), m);
      mesh.position.y = -len / 2;
      mesh.castShadow = true;
      pivot.add(mesh);
      return pivot;
    };

    this.legs = [-1, 1].map((s) => {
      const thigh = limb(0.46, 0.095, pants);
      thigh.position.set(s * 0.12, 0.9, 0);
      const shin = limb(0.46, 0.085, pants);
      shin.position.y = -0.46;
      const foot = box(0.13, 0.08, 0.24, shoe, 0, -0.44, 0.05);
      shin.add(foot);
      thigh.add(shin);
      body.add(thigh);
      return { thigh, shin };
    });

    // Gövdə: köynək + yaxalıq + kəmər
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.4, 6, 16), shirt);
    torso.scale.set(1.05, 1, 0.78);
    torso.position.y = 1.22;
    torso.castShadow = true;
    body.add(torso);
    this.torso = torso;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 20), mat(0xf5f3ee));
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.54;
    body.add(collar);
    body.add(box(0.5, 0.06, 0.4, 0x2a2420, 0, 0.92, 0));
    body.add(box(0.07, 0.05, 0.02, 0xd9b26f, 0, 0.92, 0.2, { metalness: 0.8, roughness: 0.3 }));
    if (L.shield) {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.045, 0.015, 6), mat(0xd9b26f, { metalness: 0.8, roughness: 0.25 }));
      sh.rotation.x = Math.PI / 2;
      sh.position.set(-0.12, 1.35, 0.205);
      body.add(sh);
    }
    if (L.badge) {
      const cord = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.008, 6, 20, Math.PI), mat(L.badge));
      cord.rotation.z = Math.PI;
      cord.position.set(0, 1.5, 0.17);
      cord.rotation.x = -0.35;
      body.add(cord);
      body.add(box(0.08, 0.11, 0.01, 0xffffff, 0, 1.3, 0.21), box(0.08, 0.025, 0.012, L.badge, 0, 1.34, 0.212));
    }

    // Qollar + əllər; sağ əldə gizli fincan və telefon (jestlər üçün)
    this.arms = [-1, 1].map((s) => {
      const arm = limb(0.56, 0.078, shirt);
      arm.position.set(s * 0.34, 1.5, 0);
      arm.rotation.z = s * 0.1;
      const hand = sphere(0.075, skin, 0, -0.57, 0, 10);
      arm.add(hand);
      body.add(arm);
      return arm;
    });
    this.mug = new THREE.Group();
    this.mug.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.1, 12), mat(0xffffff)));
    this.mug.position.set(0, -0.62, 0.06);
    this.mug.visible = false;
    this.arms[1].add(this.mug);
    this.phone = box(0.07, 0.13, 0.015, 0x15171a, 0, -0.62, 0.05);
    this.phone.visible = false;
    this.arms[0].add(this.phone);
    const phoneScreen = box(0.06, 0.11, 0.002, 0x6fb7ff, 0, -0.62, 0.058, { emissive: 0x6fb7ff, emissiveIntensity: 1.5 });
    phoneScreen.visible = false;
    this.arms[0].add(phoneScreen);
    this.phoneScreen = phoneScreen;
    // Oyun pultu (gövdəyə bağlı, iki əlin arasında)
    this.pad = new THREE.Group();
    this.pad.add(box(0.2, 0.05, 0.1, 0x1b1b1b), sphere(0.012, 0xd9534f, 0.06, 0.03, 0, 6), sphere(0.012, 0x4caf7a, 0.04, 0.03, -0.02, 6));
    this.pad.position.set(0, 1.22, 0.46);
    this.pad.rotation.x = -0.5;
    this.pad.visible = false;
    body.add(this.pad);

    // Baş
    const head = this.head = new THREE.Group();
    head.position.y = 1.78;
    head.add(sphere(0.06, skin, 0, -0.18, 0, 8)); // boyun
    const skull = sphere(0.23, skin, 0, 0, 0, 24);
    head.add(skull);
    for (const s of [-1, 1]) head.add(sphere(0.045, skin, s * 0.225, -0.01, 0, 8)); // qulaqlar
    // Gözlər
    this.eyes = new THREE.Group();
    for (const s of [-1, 1]) {
      const white = sphere(0.045, 0xffffff, s * 0.085, 0.02, 0.185, 12);
      white.scale.z = 0.5;
      const pupil = sphere(0.025, 0x1b1b1b, s * 0.085, 0.02, 0.21, 10);
      this.eyes.add(white, pupil);
      const brow = box(0.08, 0.018, 0.02, L.hairColor, s * 0.085, 0.1, 0.205);
      brow.rotation.z = -s * 0.1;
      head.add(brow);
    }
    head.add(this.eyes);
    // Ağız: adi xətt və gülüş
    this.mouth = box(0.07, 0.014, 0.01, 0x7a3b2a, 0, -0.09, 0.215);
    head.add(this.mouth);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 16, Math.PI), mat(0x7a3b2a));
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.07, 0.21);
    smile.visible = false;
    head.add(smile);
    this.smile = smile;
    for (const s of [-1, 1]) { const ch = sphere(0.03, 0xf08f8f, s * 0.14, -0.05, 0.175, 8); ch.material = mat(0xf08f8f, { transparent: true, opacity: 0.45 }); head.add(ch); }
    head.add(sphere(0.025, skin, 0, -0.02, 0.23, 8)); // burun

    this.buildHair(head, L);

    if (L.glasses) {
      const gm = mat(0x1b1b1b, { metalness: 0.5 });
      for (const s of [-1, 1]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.009, 6, 18), gm);
        rim.position.set(s * 0.085, 0.02, 0.22);
        head.add(rim);
      }
      head.add(box(0.05, 0.01, 0.01, gm, 0, 0.03, 0.225));
    }
    // Bayram: hamıya Şaxta baba papağı (ucu agentin rəngində pompon)
    const hat = new THREE.Group();
    hat.position.set(0, 0.13, -0.02);
    hat.rotation.x = -0.25;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.42, 18), mat(0xc0262e, { roughness: 0.8 }));
    cone.position.y = 0.2;
    cone.rotation.z = 0.25;
    cone.castShadow = true;
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.05, 8, 24), mat(0xf6f3ee, { roughness: 1 }));
    brim.rotation.x = Math.PI / 2;
    hat.add(cone, brim, sphere(0.06, mat(0xf6f3ee, { roughness: 1 }), -0.1, 0.4, 0, 10));
    head.add(hat);
    if (L.headset) {
      const hm = mat(0x222222, { metalness: 0.4 });
      head.add(new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.022, 8, 28, Math.PI), hm));
      for (const s of [-1, 1]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 16), mat(0xd97757));
        cup.rotation.z = Math.PI / 2;
        cup.position.set(s * 0.245, -0.01, 0);
        head.add(cup);
      }
      const boom = box(0.015, 0.015, 0.2, hm, -0.22, -0.08, 0.1);
      boom.rotation.y = 0.5;
      head.add(boom, sphere(0.025, 0x111111, -0.17, -0.09, 0.2, 8));
    }
    body.add(head);

    // Klik üçün görünməz hitbox
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.1, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 1.05;
    hit.userData.character = this;
    root.add(hit);
    this.hit = hit;

    // Etiketlər
    this.tagEl = html('tag');
    this.tagEl.innerHTML = `<span class="dot"></span>${this.info.title}`;
    this.tagEl.style.setProperty('--c', '#' + color.toString(16).padStart(6, '0'));
    const tag = new CSS2DObject(this.tagEl);
    tag.position.y = 2.3;
    root.add(tag);
    this.bubbleEl = html('bubble hide');
    const bubble = new CSS2DObject(this.bubbleEl);
    bubble.position.y = 2.7;
    root.add(bubble);
    this.bubbleUntil = 0;

    // Masanın altında parlayan status halqası
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.66, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.copy(this.desk.seat).setY(0.015);
    this.scene.add(this.ring);

    this.scene.add(root);
  }

  buildHair(head, L) {
    const hm = mat(L.hairColor, { roughness: 0.85 });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.245, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), hm);
    cap.rotation.x = -0.28;
    cap.castShadow = true;
    switch (L.hair) {
      case 'short':
        head.add(cap);
        break;
      case 'spiky':
        head.add(cap);
        for (let i = 0; i < 9; i++) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), hm);
          const a = (i / 9) * Math.PI * 2;
          spike.position.set(Math.cos(a) * 0.12, 0.22, Math.sin(a) * 0.1 - 0.02);
          spike.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
          head.add(spike);
        }
        break;
      case 'bun':
        head.add(cap, sphere(0.11, hm, 0, 0.2, -0.15, 12));
        break;
      case 'long': {
        head.add(cap);
        const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.25, 4, 12), hm);
        back.scale.set(1.15, 1, 0.55);
        back.position.set(0, -0.12, -0.12);
        head.add(back);
        break;
      }
    }
  }

  // ---------- Vəziyyət ----------
  placeAtSeat() {
    this.root.position.copy(this.desk.seat);
    this.root.rotation.y = this.desk.face ?? Math.PI;
    this.mode = 'sit';
    this.sitTarget = 1;
  }

  say(text, seconds = 5) {
    this.bubbleEl.textContent = text;
    this.bubbleEl.classList.remove('hide');
    this.bubbleUntil = nowS() + seconds;
  }

  setWorking(on, ts = nowS()) {
    if (on) this.lastActivity = Math.max(this.lastActivity, ts);
    if (on && this.leaving) { this.leaving = false; this.returnToSeat(); }
    if (this.working === on) return;
    this.working = on;
    this.tagEl.classList.toggle('working', on);
    if (!on) this.idleSince = ts;
    if (on) { this.endGesture(); if (this.mode !== 'sit') this.returnToSeat(); }
  }

  startGesture(name, seconds) {
    this.gesture = name;
    this.gestureUntil = nowS() + seconds;
    this.mug.visible = name === 'sip';
    this.phone.visible = this.phoneScreen.visible = name === 'phone';
    this.pad.visible = name === 'game';
    this.smile.visible = name === 'cheer' || name === 'stretch' || name === 'game' || name === 'warm';
    this.mouth.visible = !this.smile.visible;
  }

  endGesture() {
    this.gesture = null;
    this.mug.visible = this.phone.visible = this.phoneScreen.visible = this.pad.visible = false;
    this.smile.visible = false;
    this.mouth.visible = true;
  }

  celebrate() {
    this.startGesture('cheer', 2.6);
    this.effects?.confetti(this.root.position.clone().setY(2.0), this.info.color);
  }

  // ---------- Marşrutlar ----------
  // desk.exit: oturacaqdan dəhlizə (CORR) qədər nöqtələr (otaq qapısından keçir)
  routeTo(target, via = []) {
    const first = via[0] || target;
    return [...this.desk.exit, { x: first.x, z: CORR }, ...via, target];
  }

  routeFrom(from) {
    const seat = { x: this.desk.seat.x, z: this.desk.seat.z };
    if (from.z < ROOM_FRONT - 0.2 && !this.desk.guest) {
      // Artıq öz otağındadır — qısa yol
      return [{ x: from.x, z: INNER_Z }, { x: seat.x, z: INNER_Z }, seat];
    }
    const via = this.away?.via ? [...this.away.via].reverse() : [];
    const lane = via.length ? via[via.length - 1] : from;
    return [...via, { x: lane.x, z: CORR }, ...[...this.desk.exit].reverse(), seat];
  }

  walk(points, onArrive) {
    this.endGesture();
    this.path = points.map((p) => new THREE.Vector3(p.x, 0, p.z));
    this.onArrive = onArrive;
    this.mode = 'walk';
    this.sitTarget = 0;
  }

  wander() {
    const free = SPOTS.filter((s) => !spotTaken.get(s.id));
    if (!free.length) { this.nextWander = nowS() + rand(20, 40); return; }
    const spot = pick(free);
    spotTaken.set(spot.id, this.id);
    const jitter = spot.sit ? 0 : 0.12;
    const target = { x: spot.x + rand(-jitter, jitter), z: spot.z + rand(-jitter, jitter) };
    this.away = spot;
    this.walk(this.routeTo(target, spot.via || []), () => {
      this.mode = 'stand';
      this.root.rotation.y = spot.face;
      this.sitTarget = spot.sit ? 1 : 0;
      this.say(spot.say, 4);
      const stay = rand(...(spot.stay || [7, 15]));
      const long = spot.gesture === 'game' || spot.gesture === 'warm';
      if (spot.gesture) this.startGesture(spot.gesture, long ? stay : rand(4, 8));
      this.returnAt = nowS() + stay;
    });
  }

  releaseSpot() {
    if (this.away && spotTaken.get(this.away.id) === this.id) spotTaken.delete(this.away.id);
  }

  returnToSeat() {
    this.releaseSpot();
    const from = { x: this.root.position.x, z: this.root.position.z };
    this.walk(this.routeFrom(from), () => {
      this.away = null;
      this.placeAtSeat();
      this.nextWander = nowS() + rand(40, 120);
    });
  }

  arriveFromDoor(then) {
    this.root.position.set(DOOR.x, 0, DOOR.z);
    this.walk(this.routeFrom(DOOR), () => { this.placeAtSeat(); then?.(); });
  }

  leave(then) {
    this.leaving = true;
    this.walk(this.routeTo(DOOR), () => { then?.(); });
  }

  // ---------- Kadr ----------
  update(dt, t) {
    const now = nowS();
    if (this.working && now - this.lastActivity > WORK_TIMEOUT_S) this.setWorking(false, now);
    if (this.bubbleUntil && now > this.bubbleUntil && !this.working) {
      this.bubbleEl.classList.add('hide');
      this.bubbleUntil = 0;
    }
    if (this.gesture && now > this.gestureUntil) this.endGesture();

    // Boş vaxt davranışı
    if (this.mode === 'sit' && !this.working && !this.leaving) {
      if (now > this.nextWander) this.wander();
      else if (!this.gesture && now > this.nextGesture) {
        this.startGesture(pick(['stretch', 'sip', 'sip', 'phone']), rand(3, 6));
        this.nextGesture = now + rand(15, 40);
      }
    }
    if (this.mode === 'stand' && this.away && (now > this.returnAt || this.working)) this.returnToSeat();

    // Yeriş
    let moving = false;
    if (this.mode === 'walk' && this.path.length && this.sitAmt < 0.1) {
      const p = this.root.position;
      const target = this.path[0];
      const d = target.clone().sub(p);
      const dist = d.length();
      const step = WALK_SPEED * dt;
      if (dist <= step) {
        p.copy(target);
        this.path.shift();
        if (!this.path.length) {
          const cb = this.onArrive;
          this.onArrive = null;
          this.mode = 'stand';
          cb?.();
        }
      } else {
        p.addScaledVector(d.normalize(), step);
        const yaw = Math.atan2(d.x, d.z);
        this.root.rotation.y += shortestAngle(this.root.rotation.y, yaw) * Math.min(1, dt * 10);
        moving = true;
      }
    }

    // Duruş
    this.sitAmt += (this.sitTarget - this.sitAmt) * Math.min(1, dt * 5);
    const s = this.sitAmt;
    const swing = moving ? Math.sin(t * 9 + this.phase) * 0.6 : 0;
    this.legs.forEach(({ thigh, shin }, i) => {
      const dir = i ? 1 : -1;
      thigh.rotation.x = THREE.MathUtils.lerp(swing * dir, -Math.PI / 2, s);
      shin.rotation.x = THREE.MathUtils.lerp(moving ? Math.max(0, -swing * dir) * 0.9 : 0, Math.PI / 2, s);
    });
    const cheerHop = this.gesture === 'cheer' ? Math.abs(Math.sin(t * 9)) * 0.08 : 0;
    this.body.position.y = THREE.MathUtils.lerp(moving ? Math.abs(Math.sin(t * 9 + this.phase)) * 0.05 : 0, -0.4, s) + cheerHop;

    // Qollar
    this.arms.forEach((arm, i) => {
      const dir = i ? 1 : -1;
      let x, z = dir * 0.1;
      const seated = this.sitAmt > 0.5;
      if (this.gesture === 'cheer') { x = -2.9 + Math.sin(t * 12 + i) * 0.25; z = dir * 0.35; }
      else if (this.gesture === 'game') { x = -1.2 + Math.sin(t * 14 + i * 2) * 0.05; z = -dir * 0.3; }
      else if (this.gesture === 'warm') { x = -1.35 + Math.sin(t * 3 + i) * 0.06; z = -dir * 0.12; }
      else if (this.working && seated) x = -1.15 + Math.sin(t * 18 + i * 1.7) * 0.09;
      else if (moving) x = -swing * dir * 0.8;
      else if (this.gesture === 'stretch') { x = -3.0; z = dir * 0.15; }
      else if (this.gesture === 'sip' && i === 1) { x = -2.25 + Math.sin(t * 1.2) * 0.12; z = -0.35; }
      else if (this.gesture === 'phone' && i === 0) { x = -1.5; z = 0.3; }
      else x = seated ? -0.55 : 0;
      arm.rotation.x += (x - arm.rotation.x) * Math.min(1, dt * 8);
      arm.rotation.z += (z - arm.rotation.z) * Math.min(1, dt * 8);
    });

    // Baş
    let yaw, pitch;
    if (this.gesture === 'phone') { yaw = 0.15; pitch = 0.45; }
    else if (this.gesture === 'game') { yaw = Math.sin(t * 2.3) * 0.08; pitch = 0.05; }
    else if (this.gesture === 'stretch') { yaw = 0; pitch = -0.35; }
    else if (this.working) { yaw = Math.sin(t * 0.7) * 0.08; pitch = 0.12; }
    else { yaw = Math.sin(t * 0.35 + this.phase) * 0.5; pitch = Math.sin(t * 0.5 + this.phase) * 0.06; }
    this.head.rotation.y += (yaw - this.head.rotation.y) * Math.min(1, dt * 3);
    this.head.rotation.x += (pitch - this.head.rotation.x) * Math.min(1, dt * 3);
    this.torso.scale.y = 1 + Math.sin(t * 2 + this.phase) * 0.015;

    // Göz qırpma
    if (now > this.nextBlink) {
      this.eyes.scale.y = 0.1;
      if (now > this.nextBlink + 0.12) { this.eyes.scale.y = 1; this.nextBlink = now + rand(2, 6); }
    }

    // Halqa
    const ringTarget = this.working ? 0.55 + Math.sin(t * 4) * 0.25 : 0;
    this.ring.material.opacity += (ringTarget - this.ring.material.opacity) * Math.min(1, dt * 4);
    this.ring.scale.setScalar(1 + (this.working ? Math.sin(t * 4) * 0.06 : 0));

    // İşləyəndə monitordan kod simvolları qalxır
    if (this.working && this.effects) {
      this.glyphTimer -= dt;
      if (this.glyphTimer <= 0) {
        this.glyphTimer = rand(0.35, 0.8);
        this.effects.glyph(this.desk.monitorPos, this.info.color);
      }
    }
  }

  dispose() {
    this.releaseSpot();
    this.scene.remove(this.root, this.ring);
    this.tagEl.remove();
    this.bubbleEl.remove();
  }
}

function shortestAngle(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
