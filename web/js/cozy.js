// Rahat guşələr və bayram dekoru: işıq girlandları, yolka + hədiyyələr, kamin + kreslolar,
// oyun guşəsi (TV, divan, konsol), ümumi masa (müvəqqəti agentlər üçün yerlər), qar adam, giriş.
import * as THREE from 'three';
import { mat, box, cyl, sphere, canvasTexture, labelPlane, rand, hex } from './util.js';
import { CORR, DOOR, GUEST_TABLE, SPOTS, PART_H } from './layout.js';
import { starGeometry } from './room.js';
import { makeCodeLines } from './desk.js';

const BULB_COLORS = [0xff4d4d, 0xffd23f, 0x5cdb95, 0x6fb7ff, 0xffb46b, 0xff8ad8];
const bulbGeo = new THREE.SphereGeometry(0.032, 8, 6);

export class Cozy {
  constructor(scene, room) {
    this.scene = scene;
    this.room = room;
    this.strings = [];
    this.flames = [];
    this.twinkleTimer = 0;
    this.gameTimer = 0;
    this.buildGarlands();
    this.buildTree();
    this.buildFireplace();
    this.buildGameCorner();
    this.buildGuestTable();
    this.buildSnowman();
    this.buildEntrance();
  }

  // ---------- İşıq girlandları ----------
  // a → b arasında sallanan zəncir; parent — divar qrupu (lokal koordinatlar) və ya səhnə
  lightString(parent, a, b, { sag = 0.25, step = 0.2, palette = BULB_COLORS, wire = 0x1f3a26 } = {}) {
    const len = a.distanceTo(b);
    const n = Math.max(2, Math.round(len / step));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const p = a.clone().lerp(b, k);
      p.y -= Math.sin(k * Math.PI) * sag;
      pts.push(p);
    }
    return this.bulbs(parent, pts, palette, wire);
  }

  bulbs(parent, pts, palette = BULB_COLORS, wire = 0x1f3a26) {
    const mesh = new THREE.InstancedMesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), pts.length);
    const m4 = new THREE.Matrix4();
    const base = [];
    pts.forEach((p, i) => {
      m4.makeTranslation(p.x, p.y, p.z);
      mesh.setMatrixAt(i, m4);
      const c = new THREE.Color(palette[i % palette.length]);
      base.push(c);
      mesh.setColorAt(i, c.clone().multiplyScalar(2.2));
    });
    mesh.frustumCulled = false;
    parent.add(mesh);
    if (wire !== null) {
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map((p) => p.clone().setY(p.y + 0.03))), new THREE.LineBasicMaterial({ color: wire }));
      parent.add(line);
    }
    this.strings.push({ mesh, base, level: base.map(() => 2.2) });
    return mesh;
  }

  buildGarlands() {
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const { walls, partitionTops } = this.room;
    // Arxa divar (lokal x: −8 … 8)
    for (const [a, b] of [[-8, -3], [-3, 3], [3, 8]]) this.lightString(walls.back, V(a, 3.0, 0.2), V(b, 3.0, 0.2), { sag: 0.22 });
    // Yan divarlar (lokal x: −6 … 6)
    for (const w of [walls.left, walls.right]) for (const [a, b] of [[-6, -2], [-2, 2], [2, 6]]) this.lightString(w, V(a, 3.0, 0.2), V(b, 3.0, 0.2), { sag: 0.2 });
    // Şüşə arakəsmələrin üst tiri boyunca
    for (const p of partitionTops) this.lightString(this.scene, V(p.ax, PART_H + 0.05, p.az), V(p.bx, PART_H + 0.05, p.bz), { sag: 0.12, step: 0.22 });
  }

  // ---------- Yolka ----------
  buildTree() {
    const g = new THREE.Group();
    g.position.set(2.4, 0, 4.2);
    this.treePos = g.position;
    // Ətək + gövdə
    const skirt = new THREE.Mesh(new THREE.CircleGeometry(1.05, 40), new THREE.MeshStandardMaterial({ color: 0xb3262e, roughness: 1 }));
    skirt.rotation.x = -Math.PI / 2; skirt.position.y = 0.008;
    const edge = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.05, 40), mat(0xf4f0e6, { roughness: 1 }));
    edge.rotation.x = -Math.PI / 2; edge.position.y = 0.01;
    g.add(skirt, edge, cyl(0.1, 0.12, 0.5, 0x5a3b26, 0, 0.25, 0, 10));
    // Yarusa-yarus konuslar
    const tiers = [[0.95, 1.0, 0.9], [0.78, 0.9, 1.42], [0.6, 0.8, 1.88], [0.4, 0.66, 2.3]];
    const needle = mat(0x1d5232, { roughness: 0.85 });
    for (const [r, h, y] of tiers) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14), needle);
      c.position.y = y;
      c.castShadow = true;
      g.add(c);
    }
    // Konusun səthindəki nöqtə: hündürlük → radius
    const surface = (y) => {
      for (const [r, h, cy] of tiers) {
        const y0 = cy - h / 2, y1 = cy + h / 2;
        if (y >= y0 && y <= y1) return r * (1 - (y - y0) / h);
      }
      return 0;
    };
    // Oyuncaqlar
    const ornCols = [0xc0262e, 0xd9b26f, 0x4a7fd4, 0xe8e8f0, 0x9b6bd6];
    for (let i = 0; i < 34; i++) {
      const y = rand(0.55, 2.45);
      const a = rand(0, Math.PI * 2);
      const r = surface(y) * 0.92 + 0.03;
      if (r < 0.08) continue;
      const o = sphere(0.055 + Math.random() * 0.03, mat(ornCols[i % ornCols.length], { metalness: 0.7, roughness: 0.2 }), Math.cos(a) * r, y, Math.sin(a) * r, 12);
      g.add(o);
    }
    // Spiral işıqlar
    const pts = [];
    for (let k = 0; k < 140; k++) {
      const u = k / 140;
      const y = 0.5 + u * 2.05;
      const a = u * Math.PI * 2 * 6.5;
      const r = surface(y) * 0.9 + 0.04;
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    this.bulbs(g, pts, [0xffd98a, 0xffd98a, 0xff4d4d, 0xffd98a, 0x6fb7ff], null);
    // Ulduz
    this.star = new THREE.Mesh(starGeometry(0.2, 0.09, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.5, 0.55) }));
    this.star.position.y = 2.78;
    g.add(this.star);
    const tl = new THREE.PointLight(0xffb86b, 3.2, 5.5, 1.6);
    tl.position.set(0, 1.6, 0.9);
    g.add(tl);
    this.treeLight = tl;
    // Hədiyyələr
    const gifts = [[0.55, 0.62, 0.3, 0xc0262e, 0xd9b26f], [-0.6, 0.5, 0.26, 0x3f7d3a, 0xc0262e], [0.1, 0.85, 0.34, 0x4a7fd4, 0xf4f0e6], [-0.3, -0.75, 0.22, 0xd9b26f, 0xc0262e], [0.7, -0.2, 0.2, 0x9b6bd6, 0xd9b26f], [-0.85, -0.1, 0.3, 0xf4f0e6, 0xc0262e], [0.95, 0.45, 0.18, 0xc0262e, 0xf4f0e6]];
    for (const [x, z, s, c, rib] of gifts) {
      const gb = new THREE.Group();
      gb.position.set(x, 0, z);
      gb.rotation.y = rand(-0.6, 0.6);
      const hgt = s * rand(0.7, 1.1);
      gb.add(box(s, hgt, s, c, 0, hgt / 2, 0, { roughness: 0.5 }));
      gb.add(box(s + 0.01, hgt + 0.01, 0.04, rib, 0, hgt / 2, 0), box(0.04, hgt + 0.01, s + 0.01, rib, 0, hgt / 2, 0));
      for (const sgn of [-1, 1]) { const bow = sphere(0.04, mat(rib), sgn * 0.04, hgt + 0.03, 0, 8); bow.scale.set(1.3, 0.7, 0.8); gb.add(bow); }
      g.add(gb);
    }
    this.scene.add(g);
  }

  // ---------- Kamin (sağ divarda) + kreslolar ----------
  buildFireplace() {
    const brick = canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#d9cfc2'; g.fillRect(0, 0, w, h);
      const bh = 22, bw = 52;
      for (let r = 0; r * bh < h; r++) {
        for (let c = -1; c * bw < w; c++) {
          const x = c * bw + (r % 2 ? bw / 2 : 0);
          const tone = 120 + ((r * 31 + c * 17) % 40);
          g.fillStyle = `rgb(${tone + 40},${tone - 30},${tone - 50})`;
          g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
        }
      }
    }).texture;
    brick.wrapS = brick.wrapT = THREE.RepeatWrapping;
    brick.repeat.set(2, 3.2);
    const f = new THREE.Group();
    f.position.set(3.2, 0, 0); // sağ divarın lokal x = dünya z
    this.room.walls.right.add(f);
    f.add(box(1.9, 3.2, 0.5, new THREE.MeshStandardMaterial({ map: brick, roughness: 0.9 }), 0, 1.6, 0.35));
    f.add(box(0.95, 0.75, 0.02, 0x0d0a08, 0, 0.5, 0.61));
    f.add(box(1.15, 0.12, 0.08, 0x8f8578, 0, 0.92, 0.62));
    f.add(box(2.1, 0.08, 0.6, 0x8f8578, 0, 0.04, 0.88));
    f.add(box(2.25, 0.1, 0.34, 0x5a3b26, 0, 1.22, 0.74));
    // Odun və alov
    for (const [x, y, rz] of [[-0.12, 0.17, 0.2], [0.14, 0.17, -0.15], [0, 0.27, 0]]) {
      const log = cyl(0.06, 0.06, 0.6, 0x4a2c17, x, y, 0.68, 8);
      log.rotation.z = Math.PI / 2 + rz;
      f.add(log);
    }
    const fireMat = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let k = 0; k < 7; k++) {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.07 + (k % 3) * 0.02, 0.32, 8), fireMat(k % 2 ? new THREE.Color(1.5, 0.45, 0.08) : new THREE.Color(1.6, 0.9, 0.2)));
      flame.position.set(-0.27 + k * 0.09, 0.42, 0.7 + (k % 2) * 0.03);
      f.add(flame);
      this.flames.push({ m: flame, s: Math.random() * 10 });
    }
    const embers = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.12), fireMat(new THREE.Color(1.4, 0.35, 0.05)));
    embers.rotation.x = -Math.PI / 2;
    embers.position.set(0, 0.1, 0.7);
    f.add(embers);
    this.fireLight = new THREE.PointLight(0xff8a3a, 5, 8, 1.5);
    this.fireLight.position.set(0, 0.7, 1.3);
    f.add(this.fireLight);
    // Corablar
    [[-0.62, 0xc0262e], [0, 0x3f7d3a], [0.62, 0xc0262e]].forEach(([x, c]) => {
      f.add(box(0.15, 0.3, 0.06, c, x, 0.98, 0.93), box(0.22, 0.1, 0.06, c, x + 0.04, 0.82, 0.93), box(0.18, 0.08, 0.07, 0xf4f0e6, x, 1.14, 0.93));
    });
    // Rəf üstündə şamlar və yaşıl çələng
    for (const x of [-0.95, 0.95]) {
      f.add(cyl(0.04, 0.04, 0.2, 0xf3ead8, x, 1.37, 0.72, 10));
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.6, 0.5) }));
      fl.position.set(x, 1.5, 0.72);
      f.add(fl);
      this.flames.push({ m: fl, s: Math.random() * 10, small: true });
    }
    for (let k = 0; k < 18; k++) {
      const leaf = sphere(0.06, mat(0x2f6b3a), -0.8 + k * 0.094, 1.3, 0.84 + Math.sin(k) * 0.02, 6);
      leaf.scale.set(1.2, 0.6, 0.8);
      f.add(leaf);
    }
    this.lightString(f, new THREE.Vector3(-1.05, 1.26, 0.92), new THREE.Vector3(1.05, 1.26, 0.92), { sag: 0.14, step: 0.12, palette: [0xffd98a, 0xff4d4d], wire: null });
    // Çələng
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.085, 10, 28), mat(0x2f6b3a, { roughness: 0.9 }));
    wreath.position.set(0, 2.2, 0.62);
    f.add(wreath);
    for (let k = 0; k < 10; k++) { const a = k * 0.63; f.add(sphere(0.025, 0xc0262e, Math.cos(a) * 0.3, 2.2 + Math.sin(a) * 0.3, 0.7, 6)); }
    f.add(box(0.2, 0.1, 0.04, 0xc0262e, 0, 1.92, 0.7));
    // Odun səbəti
    const basket = new THREE.Group();
    basket.position.set(1.45, 0, 0.55);
    basket.add(cyl(0.24, 0.2, 0.3, 0x8a6a40, 0, 0.15, 0, 12));
    for (let k = 0; k < 4; k++) { const l = cyl(0.045, 0.045, 0.5, 0x5a3b26, -0.1 + k * 0.07, 0.34, 0, 6); l.rotation.x = Math.PI / 2; basket.add(l); }
    f.add(basket);

    // Kaminin qarşısında ağ xəz xalça
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1, 36), mat(0xf1ece4, { roughness: 1 }));
    rug.rotation.x = -Math.PI / 2;
    rug.scale.set(1.1, 1.5, 1);
    rug.position.set(6.55, 0.007, 3.2);
    rug.receiveShadow = true;
    this.scene.add(rug);

    // Kreslolar — spot-larla eyni yerdə və istiqamətdə
    const tartan = canvasTexture(128, 128, (g) => {
      g.fillStyle = '#8c1f26'; g.fillRect(0, 0, 128, 128);
      g.fillStyle = 'rgba(20,60,35,.7)'; for (let i = 0; i < 128; i += 32) { g.fillRect(i, 0, 12, 128); g.fillRect(0, i, 128, 12); }
      g.fillStyle = 'rgba(240,210,120,.6)'; for (let i = 8; i < 128; i += 32) { g.fillRect(i + 14, 0, 2, 128); g.fillRect(0, i + 14, 128, 2); }
    }).texture;
    for (const [id, col] of [['chair1', 0x7a2328], ['chair2', 0x2f5a3f]]) {
      const s = SPOTS.find((p) => p.id === id);
      const a = new THREE.Group();
      a.position.set(s.x, 0, s.z);
      a.rotation.y = s.face;
      const dark = new THREE.Color(col).multiplyScalar(0.8).getHex();
      a.add(box(0.82, 0.34, 0.78, col, 0, 0.24, 0.02, { roughness: 0.8 }));
      a.add(box(0.82, 0.85, 0.2, dark, 0, 0.62, -0.38, { roughness: 0.8 }));
      for (const sx of [-1, 1]) a.add(box(0.16, 0.56, 0.78, dark, sx * 0.43, 0.38, 0, { roughness: 0.8 }));
      for (const [lx, lz] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) a.add(cyl(0.03, 0.02, 0.08, 0x3a2618, lx, 0.04, lz, 6));
      if (id === 'chair2') {
        const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.9), new THREE.MeshStandardMaterial({ map: tartan, roughness: 1 }));
        blanket.position.set(0.43, 0.67, 0);
        blanket.rotation.z = -0.25;
        a.add(blanket);
      } else {
        a.add(box(0.36, 0.3, 0.1, new THREE.MeshStandardMaterial({ map: tartan, roughness: 1 }), 0, 0.58, -0.25));
      }
      this.scene.add(a);
    }
  }

  // ---------- Oyun guşəsi (sol divar) ----------
  buildGameCorner() {
    const wall = this.room.walls.left; // lokal x = −dünya z, lokal z otağa doğru
    const lx = -3.1;
    // TV
    this.game = canvasTexture(512, 288);
    this.gameMat = new THREE.MeshBasicMaterial({ map: this.game.texture, color: new THREE.Color(1.2, 1.2, 1.2) });
    const tvFrame = box(2.0, 1.15, 0.07, 0x0c0c0e, lx, 1.45, 0.17);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 1.07), this.gameMat);
    screen.position.set(lx, 1.45, 0.21);
    wall.add(tvFrame, screen);
    // Tumba, konsol, dinamiklər
    wall.add(box(1.8, 0.45, 0.42, 0x4a3426, lx, 0.225, 0.33));
    wall.add(box(1.7, 0.02, 0.38, 0x2b1f17, lx, 0.25, 0.35));
    const console_ = box(0.1, 0.36, 0.3, 0xf2f2f2, lx + 0.55, 0.63, 0.33, { roughness: 0.3 });
    const strip = box(0.11, 0.3, 0.01, 0, lx + 0.55, 0.63, 0.485);
    strip.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.2, 2.6) });
    wall.add(console_, strip);
    for (const s of [-1, 1]) wall.add(box(0.16, 0.5, 0.16, 0x1b1b1b, lx + s * 1.15, 0.7, 0.3));
    // Neon "OYUN" lövhəsi
    const neon = canvasTexture(512, 128, (g, w, h) => {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '800 78px Segoe UI, sans-serif';
      g.shadowColor = '#ff4fd8'; g.shadowBlur = 24; g.fillStyle = '#ffd1f4';
      g.fillText('OYUN', w / 2 - 70, h / 2);
      g.shadowColor = '#4fe3ff'; g.fillStyle = '#d6f8ff';
      g.fillText('▶ ●', w / 2 + 120, h / 2);
    }).texture;
    const nm = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.35), new THREE.MeshBasicMaterial({ map: neon, transparent: true, color: new THREE.Color(2.2, 2.2, 2.2) }));
    nm.position.set(lx, 2.48, 0.16);
    wall.add(nm);
    // TV-nin otağa saldığı mavi işıq
    this.tvLight = new THREE.PointLight(0x7fb2ff, 0.6, 5, 1.6);
    this.tvLight.position.set(-7.2, 1.4, 3.1);
    this.scene.add(this.tvLight);

    // Oyun xalçası
    const rugTex = canvasTexture(256, 256, (g) => {
      g.fillStyle = '#20253a'; g.fillRect(0, 0, 256, 256);
      const shapes = ['#ff4fd8', '#4fe3ff', '#ffd23f', '#5cdb95'];
      for (let i = 0; i < 18; i++) {
        g.strokeStyle = shapes[i % 4]; g.lineWidth = 3; g.globalAlpha = 0.5;
        const x = (i * 71) % 230 + 12, y = (i * 113) % 230 + 12;
        if (i % 3 === 0) { g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.stroke(); }
        else if (i % 3 === 1) g.strokeRect(x - 8, y - 8, 16, 16);
        else { g.beginPath(); g.moveTo(x, y - 10); g.lineTo(x + 10, y + 8); g.lineTo(x - 10, y + 8); g.closePath(); g.stroke(); }
      }
      g.globalAlpha = 1;
    }).texture;
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.8), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(-5.9, 0.005, 3.2); rug.receiveShadow = true;
    this.scene.add(rug);

    // Divan — TV-yə baxır (−x)
    const sofa = new THREE.Group();
    sofa.position.set(-4.75, 0, 3.1);
    sofa.rotation.y = -Math.PI / 2;
    const leather = 0x6b3f2a, leatherDark = 0x55311f;
    sofa.add(box(2.4, 0.36, 0.9, leather, 0, 0.22, 0, { roughness: 0.55 }));
    sofa.add(box(2.4, 0.85, 0.25, leatherDark, 0, 0.55, -0.42, { roughness: 0.55 }));
    for (const s of [-1, 1]) sofa.add(box(0.22, 0.62, 0.95, leatherDark, s * 1.2, 0.33, 0, { roughness: 0.55 }));
    for (const s of [-1, 1]) sofa.add(box(1.06, 0.12, 0.78, leather, s * 0.55, 0.45, 0.04, { roughness: 0.6 }));
    const pillow = (x, c) => { const p = box(0.36, 0.34, 0.1, c, x, 0.68, -0.25); p.rotation.x = -0.25; sofa.add(p); };
    pillow(-0.85, 0xc0262e); pillow(0.85, 0x3f7d3a);
    this.scene.add(sofa);

    // Jurnal masası: popkorn, cola, iki pult
    const t = new THREE.Group();
    t.position.set(-6.6, 0, 3.1);
    t.add(box(0.6, 0.05, 1.1, 0x8b6b4a, 0, 0.38, 0));
    for (const [dx, dz] of [[-0.25, -0.5], [0.25, -0.5], [-0.25, 0.5], [0.25, 0.5]]) t.add(cyl(0.025, 0.025, 0.36, 0x2b2b2b, dx, 0.18, dz, 6));
    t.add(cyl(0.13, 0.09, 0.12, 0xc0262e, 0, 0.47, -0.25, 14));
    for (let k = 0; k < 9; k++) t.add(sphere(0.03, 0xfff4d6, rand(-0.08, 0.08), 0.54, -0.25 + rand(-0.08, 0.08), 6));
    t.add(cyl(0.035, 0.035, 0.12, 0xb3262e, 0.15, 0.47, 0.15, 10), cyl(0.035, 0.035, 0.12, 0x2b6fb3, 0.12, 0.47, 0.32, 10));
    this.pads = [];
    for (const dz of [-0.05, 0.38]) {
      const pad = box(0.16, 0.04, 0.1, 0x1b1b1b, -0.1, 0.43, dz);
      t.add(pad);
      this.pads.push(pad);
    }
    this.scene.add(t);

    // Puf
    const bag = sphere(0.5, 0xd9a35b, -6.7, 0.26, 5.2, 18);
    bag.scale.set(1, 0.55, 1);
    bag.material = mat(0xd9a35b, { roughness: 0.95 });
    this.scene.add(bag);
  }

  // Oyun ekranı: oynayan varsa qarlı yolda yarış, yoxdursa menyu
  drawGame(players, dt) {
    const g = this.game.ctx;
    const w = 512, h = 288;
    const t = performance.now() / 1000;
    if (!players.length) {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#1b1f3a'); grad.addColorStop(1, '#3a1f3a');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.7)';
      for (let i = 0; i < 40; i++) { const x = (i * 97 + t * 12) % w, y = (i * 53 + t * (14 + i % 5 * 4)) % h; g.fillRect(x, y, 2, 2); }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffd1f4'; g.font = '800 40px Segoe UI, sans-serif'; g.fillText('QAR YARIŞI', w / 2, h / 2 - 30);
      if ((t * 1.5 | 0) % 2) { g.fillStyle = '#d6f8ff'; g.font = '600 20px Segoe UI, sans-serif'; g.fillText('▶ başlamaq üçün otur', w / 2, h / 2 + 30); }
      g.textAlign = 'left';
      this.gameMat.color.setScalar(0.9);
    } else {
      this.roadZ = (this.roadZ || 0) + dt * 6;
      g.fillStyle = '#0d1330'; g.fillRect(0, 0, w, h * 0.42);
      g.fillStyle = '#e8eef8'; g.fillRect(0, h * 0.42, w, h);
      // Uzaqda dağlar
      g.fillStyle = '#2c3760';
      g.beginPath(); g.moveTo(0, h * 0.42);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, h * 0.42 - 20 - Math.abs(Math.sin(x * 0.02 + 1)) * 30);
      g.lineTo(w, h * 0.42); g.fill();
      // Psevdo-3D yol
      const hor = h * 0.42;
      for (let y = hor; y < h; y += 4) {
        const k = (y - hor) / (h - hor);
        const half = 20 + k * 240;
        const curve = Math.sin(t * 0.6) * 80 * (1 - k);
        const stripe = Math.floor(1 / (k + 0.05) * 3 + this.roadZ) % 2;
        g.fillStyle = stripe ? '#5a5f70' : '#4f5464';
        g.fillRect(w / 2 - half + curve, y, half * 2, 4);
        g.fillStyle = stripe ? '#c0262e' : '#f4f0e6';
        g.fillRect(w / 2 - half - 10 * k - 4 + curve, y, 10 * k + 4, 4);
        g.fillRect(w / 2 + half + curve, y, 10 * k + 4, 4);
      }
      // Maşınlar — oyunçuların rəngində
      players.forEach((c, i) => {
        const x = w / 2 - 70 + i * 140 + Math.sin(t * 2.2 + i * 2) * 26;
        g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x - 32, h - 34, 64, 10);
        g.fillStyle = hex(c); g.fillRect(x - 30, h - 62, 60, 30);
        g.fillStyle = '#1b1b1b'; g.fillRect(x - 20, h - 74, 40, 14);
        g.fillStyle = '#ffd23f'; g.fillRect(x - 26, h - 40, 10, 5); g.fillRect(x + 16, h - 40, 10, 5);
      });
      // Qar
      g.fillStyle = 'rgba(255,255,255,.8)';
      for (let i = 0; i < 50; i++) { const x = (i * 97 + t * 40) % w, y = (i * 53 + t * 90) % h; g.fillRect(x, y, 2, 2); }
      g.fillStyle = '#fff'; g.font = '700 18px Consolas, monospace';
      g.fillText(`DÖVRƏ ${1 + ((t / 20) | 0) % 3}/3`, 14, 24);
      this.gameMat.color.setScalar(1.25);
    }
    this.game.texture.needsUpdate = true;
  }

  // ---------- Ümumi masa (müvəqqəti agentlər üçün yerlər) ----------
  buildGuestTable() {
    const T = GUEST_TABLE;
    const g = new THREE.Group();
    g.position.set(T.x, 0, T.z);
    g.add(cyl(T.r, T.r, 0.05, 0x8b5e3c, 0, 0.75, 0, 40, { roughness: 0.4 }));
    g.add(cyl(0.07, 0.09, 0.72, 0x3b2a1f, 0, 0.37, 0, 10), cyl(0.38, 0.38, 0.03, 0x3b2a1f, 0, 0.015, 0, 24));
    // Mərkəzdə çələng + üç şam
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const leaf = sphere(0.05, mat(0x2f6b3a), Math.cos(a) * 0.2, 0.8, Math.sin(a) * 0.2, 6);
      leaf.scale.set(1, 0.6, 1);
      g.add(leaf);
      if (k % 4 === 0) g.add(sphere(0.022, 0xc0262e, Math.cos(a) * 0.24, 0.83, Math.sin(a) * 0.24, 6));
    }
    for (const [x, z, hgt] of [[0, -0.07, 0.22], [0.07, 0.05, 0.16], [-0.07, 0.05, 0.12]]) {
      g.add(cyl(0.03, 0.03, hgt, 0xf3ead8, x, 0.78 + hgt / 2, z, 10));
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.05, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.6, 0.5) }));
      fl.position.set(x, 0.8 + hgt + 0.02, z);
      g.add(fl);
      this.flames.push({ m: fl, s: Math.random() * 10, small: true });
    }
    this.scene.add(g);

    // 4 yer: oturacaq + gizli noutbuk (agent gələndə görünür)
    const defs = [
      { a: -Math.PI / 2, face: 0, exit: [{ x: 0, z: 0.35 }, { x: 0, z: CORR }] },
      { a: Math.PI, face: Math.PI / 2, exit: [{ x: -1.9, z: T.z }, { x: -1.9, z: CORR }] },
      { a: 0, face: -Math.PI / 2, exit: [{ x: 1.9, z: T.z }, { x: 1.9, z: CORR }] },
      { a: Math.PI / 2, face: Math.PI, exit: [{ x: 0, z: 4.0 }, { x: -1.9, z: 4.0 }, { x: -1.9, z: CORR }] },
    ];
    this.guestSeats = defs.map((d) => {
      const sx = T.x + Math.cos(d.a) * T.seatR, sz = T.z + Math.sin(d.a) * T.seatR;
      // Taburet
      this.scene.add(cyl(0.22, 0.22, 0.06, 0x7a2328, sx, 0.47, sz, 16), cyl(0.03, 0.03, 0.44, 0x2b2b2b, sx, 0.22, sz, 6), cyl(0.18, 0.18, 0.02, 0x2b2b2b, sx, 0.01, sz, 16));
      // Noutbuk
      const lap = new THREE.Group();
      lap.position.set(T.x + Math.cos(d.a) * 0.45, 0, T.z + Math.sin(d.a) * 0.45);
      lap.rotation.y = d.face + Math.PI;
      lap.add(box(0.36, 0.015, 0.25, 0x9aa3ab, 0, 0.785, 0, { metalness: 0.6, roughness: 0.3 }));
      const lid = new THREE.Group();
      lid.position.set(0, 0.79, -0.12);
      lid.rotation.x = -0.25;
      lid.add(box(0.36, 0.24, 0.012, 0x9aa3ab, 0, 0.12, 0, { metalness: 0.6, roughness: 0.3 }));
      const c = canvasTexture(320, 192);
      const sm = new THREE.MeshBasicMaterial({ map: c.texture, color: new THREE.Color(0.6, 0.6, 0.6) });
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.2), sm);
      scr.position.set(0, 0.12, 0.007);
      lid.add(scr);
      lap.add(lid);
      lap.visible = false;
      this.scene.add(lap);
      return {
        group: lap,
        screens: [{ ...c, mat: sm, lines: makeCodeLines(), scroll: Math.random() * 100, logo: { x: Math.random() * 200, y: Math.random() * 100, vx: 22, vy: 16 } }],
        seat: new THREE.Vector3(sx, 0, sz),
        face: d.face,
        exit: d.exit,
        monitorPos: new THREE.Vector3(lap.position.x, 1.15, lap.position.z),
        occupant: null,
        guest: true,
      };
    });
  }

  // ---------- Qar adam ----------
  buildSnowman() {
    const g = new THREE.Group();
    g.position.set(-3.55, 0, 5.45);
    g.rotation.y = 0.5;
    const snow = mat(0xf6f8fc, { roughness: 0.9 });
    g.add(sphere(0.3, snow, 0, 0.28, 0, 18), sphere(0.22, snow, 0, 0.72, 0, 16), sphere(0.16, snow, 0, 1.04, 0, 14));
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.14, 8), mat(0xff8c1a));
    nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.03, 0.2);
    g.add(nose);
    for (const s of [-1, 1]) g.add(sphere(0.018, 0x1b1b1b, s * 0.055, 1.09, 0.14, 6));
    for (let k = 0; k < 3; k++) g.add(sphere(0.02, 0x1b1b1b, 0, 0.62 + k * 0.1, 0.21, 6));
    g.add(cyl(0.13, 0.13, 0.02, 0x1b1b1b, 0, 1.17, 0, 16), cyl(0.09, 0.09, 0.16, 0x1b1b1b, 0, 1.26, 0, 16));
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 8, 20), mat(0xc0262e));
    scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.9;
    g.add(scarf, box(0.07, 0.22, 0.03, 0xc0262e, 0.1, 0.8, 0.13));
    for (const s of [-1, 1]) { const arm = cyl(0.012, 0.012, 0.4, 0x5a3b26, s * 0.33, 0.85, 0, 5); arm.rotation.z = s * 1.0; g.add(arm); }
    this.scene.add(g);
  }

  // ---------- Giriş ----------
  buildEntrance() {
    const g = new THREE.Group();
    g.position.set(DOOR.x, 0, 6.0);
    g.add(box(0.1, 2.3, 0.14, 0x5a3b26, -0.8, 1.15, 0), box(0.1, 2.3, 0.14, 0x5a3b26, 0.8, 1.15, 0));
    g.add(box(1.7, 0.12, 0.16, 0x5a3b26, 0, 2.3, 0));
    const sign = labelPlane('GİRİŞ', { w: 0.8, h: 0.2, bg: '#2a8f5a', fg: '#eafff2', basic: true });
    sign.position.set(0, 2.5, 0.02);
    g.add(sign);
    this.lightString(g, new THREE.Vector3(-0.85, 2.25, 0.1), new THREE.Vector3(0.85, 2.25, 0.1), { sag: 0.18, step: 0.12 });
    const mt = canvasTexture(512, 280, (c, w, h) => {
      c.fillStyle = '#5a3b26'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#c9a77c'; c.lineWidth = 8; c.strokeRect(14, 14, w - 28, h - 28);
      c.fillStyle = '#f4e2c6'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = 'italic 600 62px Georgia, serif'; c.fillText('Xoş gəldiniz', w / 2, h / 2);
    }).texture;
    const mat_ = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.71), new THREE.MeshStandardMaterial({ map: mt, roughness: 1 }));
    mat_.rotation.x = -Math.PI / 2;
    mat_.position.set(0, 0.009, -0.45);
    g.add(mat_);
    this.scene.add(g);
  }

  // ---------- Kadr ----------
  update(dt, t, players) {
    // Girlandlar: təsadüfi sayrışma + yavaş "nəfəs"
    this.twinkleTimer -= dt;
    if (this.twinkleTimer <= 0) {
      this.twinkleTimer = 0.12;
      const c = new THREE.Color();
      for (const s of this.strings) {
        for (let i = 0; i < s.base.length; i++) {
          if (Math.random() < 0.07) s.level[i] = Math.random() < 0.25 ? 0.35 : rand(1.6, 2.6);
          c.copy(s.base[i]).multiplyScalar(s.level[i] * (0.85 + 0.15 * Math.sin(t * 1.5 + i * 0.3)));
          s.mesh.setColorAt(i, c);
        }
        s.mesh.instanceColor.needsUpdate = true;
      }
    }
    // Alov
    for (const f of this.flames) {
      const k = Math.sin(t * 11 + f.s) * 0.18 + Math.sin(t * 17.3 + f.s * 2) * 0.12;
      f.m.scale.set(1 - k * 0.3, 1 + k, 1 - k * 0.3);
      if (!f.small) f.m.position.y = 0.42 + k * 0.05;
    }
    this.fireLight.intensity = 4.6 + Math.sin(t * 9) * 0.6 + Math.sin(t * 23.1) * 0.4 + Math.random() * 0.3;
    this.star.rotation.y = t * 0.6;
    this.treeLight.intensity = 2.8 + Math.sin(t * 1.3) * 0.4;
    // Oyun ekranı və TV işığı
    this.gameTimer += dt;
    if (this.gameTimer > 0.066) { this.drawGame(players, this.gameTimer); this.gameTimer = 0; }
    const target = players.length ? 1.6 + Math.sin(t * 7) * 0.4 : 0.5;
    this.tvLight.intensity += (target - this.tvLight.intensity) * Math.min(1, dt * 4);
    this.pads.forEach((p, i) => { p.visible = players.length <= i; });
  }
}
