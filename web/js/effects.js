// Hissəcik effektləri: kod simvolları, konfetti, buxar, "zzz", tapşırıq zərfi
import * as THREE from 'three';
import { canvasTexture, rand } from './util.js';

const GLYPHS = ['{ }', '</>', '( )', '=>', 'SQL', '✓', '#', '01', 'fn', '[ ]', '//', '&&'];

function glyphTexture(text) {
  return canvasTexture(128, 64, (g, w, h) => {
    g.font = '700 40px Consolas, monospace';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(255,255,255,.9)'; g.shadowBlur = 8;
    g.fillStyle = '#ffffff';
    g.fillText(text, w / 2, h / 2);
  }).texture;
}

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.glyphTex = GLYPHS.map(glyphTexture);
    this.zTex = glyphTexture('z');
    this.sprites = [];
    this.envelopes = [];

    // Konfetti — bir InstancedMesh
    this.confN = 360;
    this.conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.035), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), this.confN);
    this.conf.frustumCulled = false;
    this.confP = Array.from({ length: this.confN }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3() }));
    this.confNext = 0;
    const m = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.confN; i++) { this.conf.setMatrixAt(i, m); this.conf.setColorAt(i, new THREE.Color(1, 1, 1)); }
    scene.add(this.conf);

    // Buxar üçün yumşaq dairə
    this.puffTex = canvasTexture(64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    }).texture;
    this.steamSources = [];
    this.steamTimer = 0;
  }

  sprite(tex, pos, color, { life = 1.6, vy = 0.5, size = 0.35, spread = 0.25, additive = true } = {}) {
    const m = new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    const s = new THREE.Sprite(m);
    s.position.copy(pos).add(new THREE.Vector3(rand(-spread, spread), 0, rand(-spread * 0.4, spread * 0.4)));
    s.scale.set(size, size * 0.5, 1);
    s.userData = { life, max: life, vy, drift: rand(-0.15, 0.15), size };
    this.scene.add(s);
    this.sprites.push(s);
  }

  glyph(pos, color) {
    const c = new THREE.Color(color).multiplyScalar(1.8);
    this.sprite(this.glyphTex[(Math.random() * this.glyphTex.length) | 0], pos, c, { life: 1.8, vy: 0.45, size: 0.32 });
  }

  zzz(pos) {
    this.sprite(this.zTex, pos, new THREE.Color(0.85, 0.9, 1.4), { life: 2.4, vy: 0.25, size: 0.22, spread: 0.05 });
  }

  addSteam(pos) { this.steamSources.push(pos); }

  confetti(pos, baseColor) {
    const palette = [baseColor, 0xffd23f, 0xff6b9d, 0x4ecdc4, 0xffffff, 0x9b6bd6];
    const c = new THREE.Color();
    for (let k = 0; k < 70; k++) {
      const i = this.confNext;
      this.confNext = (this.confNext + 1) % this.confN;
      const q = this.confP[i];
      q.life = rand(1.8, 2.8);
      q.p.copy(pos);
      const a = Math.random() * Math.PI * 2;
      const sp = rand(1.2, 3.2);
      q.v.set(Math.cos(a) * sp * 0.6, rand(2.5, 4.5), Math.sin(a) * sp * 0.6);
      q.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      q.w.set(rand(-8, 8), rand(-8, 8), rand(-8, 8));
      c.setHex(palette[k % palette.length]).multiplyScalar(1.3);
      this.conf.setColorAt(i, c);
    }
    this.conf.instanceColor.needsUpdate = true;
  }

  envelope(from, to, color) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.22), new THREE.MeshStandardMaterial({ color: 0xfaf6ee, emissive: color, emissiveIntensity: 0.6 }));
    const flap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.11, 3), new THREE.MeshStandardMaterial({ color: new THREE.Color(color) }));
    flap.rotation.set(Math.PI / 2, 0, Math.PI);
    flap.scale.set(1, 1, 0.1);
    flap.position.set(0, 0.015, -0.03);
    g.add(body, flap);
    this.scene.add(g);
    this.envelopes.push({ g, a: from.clone().setY(1.3), b: to.clone().setY(1.3), t: 0, color });
  }

  update(dt) {
    // Sprite-lar
    for (let i = this.sprites.length - 1; i >= 0; i--) {
      const s = this.sprites[i];
      const u = s.userData;
      u.life -= dt;
      s.position.y += u.vy * dt;
      s.position.x += u.drift * dt;
      const k = u.life / u.max;
      s.material.opacity = Math.min(1, k * 2) * Math.min(1, (1 - k) * 6);
      const sz = u.size * (u.puff ? 1 + (1 - k) * 2.5 : 1);
      s.scale.set(sz, u.puff ? sz : sz * 0.5, 1);
      if (u.life <= 0) {
        this.scene.remove(s);
        s.material.dispose();
        this.sprites.splice(i, 1);
      }
    }

    // Buxar
    this.steamTimer -= dt;
    if (this.steamTimer <= 0 && this.steamSources.length) {
      this.steamTimer = 0.35;
      for (const p of this.steamSources) {
        this.sprite(this.puffTex, p, new THREE.Color(0.9, 0.9, 0.9), { life: 2.2, vy: 0.3, size: 0.12, spread: 0.03, additive: false });
        this.sprites[this.sprites.length - 1].userData.puff = true;
      }
    }

    // Konfetti
    const m = new THREE.Matrix4();
    const qn = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    let any = false;
    for (let i = 0; i < this.confN; i++) {
      const q = this.confP[i];
      if (q.life <= 0) continue;
      any = true;
      q.life -= dt;
      q.v.y -= 6 * dt;
      q.v.multiplyScalar(1 - dt * 1.2);
      q.p.addScaledVector(q.v, dt);
      if (q.p.y < 0.02) { q.p.y = 0.02; q.v.set(0, 0, 0); q.w.set(0, 0, 0); }
      q.r.x += q.w.x * dt; q.r.y += q.w.y * dt; q.r.z += q.w.z * dt;
      qn.setFromEuler(q.r);
      m.compose(q.p, qn, q.life > 0 ? one : new THREE.Vector3(0, 0, 0));
      this.conf.setMatrixAt(i, m);
    }
    if (any) this.conf.instanceMatrix.needsUpdate = true;

    // Zərflər
    for (let i = this.envelopes.length - 1; i >= 0; i--) {
      const e = this.envelopes[i];
      e.t += dt / 1.4;
      const k = Math.min(1, e.t);
      const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      e.g.position.lerpVectors(e.a, e.b, ease);
      e.g.position.y += Math.sin(k * Math.PI) * 2.4;
      e.g.rotation.y = Math.atan2(e.b.x - e.a.x, e.b.z - e.a.z);
      e.g.rotation.z = Math.sin(k * Math.PI * 4) * 0.2;
      if (Math.random() < 0.5) this.glyph(e.g.position, e.color);
      if (k >= 1) { this.scene.remove(e.g); this.envelopes.splice(i, 1); }
    }
  }
}
