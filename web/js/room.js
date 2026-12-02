// Otaq: döşəmə, xarici divarlar + qarlı gecə pəncərələri, departament otaqları (şüşə arakəsmələr),
// arxa divar dekoru (neon, saat, TV paneli, kanban, ER lövhəsi), server şkafı, mətbəx barı, lampalar.
// Ofis həmişə gecə rejimindədir.
import * as THREE from 'three';
import { mat, box, cyl, addAll, canvasTexture, labelPlane, rand, roundRect, hex } from './util.js';
import { W, D, WALL_H, PART_H, ROOM_FRONT, CORR, DEPTS } from './layout.js';

export class Room {
  constructor(scene) {
    this.scene = scene;
    this.walls = {};
    this.bulbs = [];
    this.lampLights = [];
    this.skyTimer = 0;
    this.buildFloor();
    this.buildWalls();
    this.buildPartitions();
    this.buildBackWall();
    this.buildServerRack();
    this.buildKitchen();
    this.buildLamps();
    this.buildPlants();
    this.drawSky(0);
  }

  add(...o) { addAll(this.scene, ...o); }

  // ---------- Döşəmə və xalçalar ----------
  buildFloor() {
    const wood = canvasTexture(1024, 1024, (g, w, h) => {
      const rows = 16;
      for (let i = 0; i < rows; i++) {
        let x = -((i * 173) % 300);
        while (x < w) {
          const len = 260 + ((i * 37 + x) % 180);
          const tone = 128 + ((i * 53 + x * 7) % 28);
          g.fillStyle = `rgb(${tone + 34},${tone + 4},${tone - 34})`;
          g.fillRect(x, i * h / rows, len, h / rows);
          g.strokeStyle = 'rgba(90,50,20,.12)';
          for (let k = 0; k < 4; k++) {
            g.beginPath();
            const yy = i * h / rows + 8 + k * 14;
            g.moveTo(x, yy);
            g.bezierCurveTo(x + len * .3, yy + 6, x + len * .6, yy - 6, x + len, yy + 2);
            g.stroke();
          }
          g.fillStyle = 'rgba(40,20,8,.28)';
          g.fillRect(x, i * h / rows, 2, h / rows);
          x += len;
        }
        g.fillStyle = 'rgba(40,20,8,.25)';
        g.fillRect(0, i * h / rows, w, 2);
      }
    }).texture;
    wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
    wood.repeat.set(2.8, 2.1);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.5, metalness: 0.02 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.add(floor);

    // Departament xalçaları — hər otaq öz rəngində
    const tint = (c, k) => '#' + new THREE.Color(c).lerp(new THREE.Color(0x2a2622), k).getHexString();
    for (const d of DEPTS) {
      if (d.id === 'lead') continue;
      this.rug(d.x1 - d.x0 - 0.9, 3.4, d.cx, -3.8, tint(d.color, 0.72), tint(d.color, 0.66));
    }
    // Rəhbər xalçası — qızılı haşiyəli
    const leadRug = canvasTexture(512, 320, (g, w, h) => {
      g.fillStyle = '#5a2a22'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d9b26f'; g.lineWidth = 10; g.strokeRect(22, 22, w - 44, h - 44);
      g.lineWidth = 3; g.strokeRect(42, 42, w - 84, h - 84);
      for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w / 2, h / 2, 30 + i * 16, 0, Math.PI * 2); g.lineWidth = 2; g.strokeStyle = 'rgba(217,178,111,.22)'; g.stroke(); }
    }).texture;
    this.plane(4.6, 3.3, 0, -3.8, new THREE.MeshStandardMaterial({ map: leadRug, roughness: 1 }), 0.006);

    // Dəhliz xalısı — tünd qırmızı, qızılı kənar (bayram ab-havası)
    const runner = canvasTexture(1024, 64, (g, w, h) => {
      g.fillStyle = '#7a2328'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#d9b26f'; g.fillRect(0, 4, w, 3); g.fillRect(0, h - 7, w, 3);
      g.fillStyle = 'rgba(255,255,255,.08)';
      for (let x = 20; x < w; x += 40) { g.beginPath(); g.moveTo(x, h / 2 - 8); g.lineTo(x + 8, h / 2); g.lineTo(x, h / 2 + 8); g.lineTo(x - 8, h / 2); g.fill(); }
    }).texture;
    this.plane(14.6, 0.95, 0, CORR, new THREE.MeshStandardMaterial({ map: runner, roughness: 1 }), 0.005);

    // Ümumi masanın dairəvi xalçası
    const round = canvasTexture(512, 512, (g, w) => {
      const c = w / 2;
      ['#8c3b2e', '#e8d6b5', '#3f6b4f', '#e8d6b5', '#8c3b2e', '#d9a35b'].forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, c - i * 38, 0, Math.PI * 2); g.fill(); });
    }).texture;
    const rr = new THREE.Mesh(new THREE.CircleGeometry(2.0, 48), new THREE.MeshStandardMaterial({ map: round, roughness: 1 }));
    rr.rotation.x = -Math.PI / 2; rr.position.set(0, 0.006, 2.2); rr.receiveShadow = true;
    this.add(rr);
  }

  plane(w, d, x, z, material, y = 0.004) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    this.add(m);
    return m;
  }

  rug(w, d, x, z, c1, c2, y = 0.004) {
    const t = canvasTexture(256, 256, (g) => {
      g.fillStyle = c1; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        g.fillStyle = (i + j) % 2 ? c1 : c2;
        g.fillRect(i * 64 + 1, j * 64 + 1, 62, 62);
      }
      for (let n = 0; n < 1600; n++) {
        g.fillStyle = `rgba(255,255,255,${Math.random() * .05})`;
        g.fillRect(Math.random() * 256, Math.random() * 256, 1, 1);
      }
    }).texture;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(w / 2.4, d / 2.4);
    return this.plane(w, d, x, z, new THREE.MeshStandardMaterial({ map: t, roughness: 1 }), y);
  }

  // ---------- Xarici divarlar və pəncərələr ----------
  buildWalls() {
    // Pəncərədən görünən qarlı gecə şəhəri (bütün pəncərələr üçün bir tekstura, canlı)
    this.sky = canvasTexture(512, 320);
    this.skyMat = new THREE.MeshBasicMaterial({ map: this.sky.texture, color: new THREE.Color(0.85, 0.85, 0.85) });
    this.buildings = [];
    let x = 0;
    while (x < 512) {
      const w = 28 + Math.random() * 46;
      const h = 60 + Math.random() * 160;
      const lit = [];
      for (let yy = 320 - h + 12; yy < 300; yy += 14) for (let xx = x + 6; xx < x + w - 8; xx += 11) lit.push([xx, yy, Math.random()]);
      this.buildings.push({ x, w, h, lit, tone: 34 + Math.random() * 26, garland: Math.random() < 0.35 });
      x += w + 2;
    }
    this.stars = Array.from({ length: 70 }, () => [Math.random() * 512, Math.random() * 150, Math.random()]);
    this.flakes = Array.from({ length: 150 }, () => ({ x: Math.random() * 512, y: Math.random() * 320, r: rand(0.8, 2.4), v: rand(14, 34), s: Math.random() * 10 }));

    const wallMat = mat(0xe6dccb);
    const trim = mat(0x6b5240);
    const makeWall = (len, rotY, pos, windows) => {
      const g = new THREE.Group();
      g.position.copy(pos);
      g.rotation.y = rotY;
      g.add(box(len, WALL_H, 0.2, wallMat, 0, WALL_H / 2, 0));
      // Aşağıda taxta panel, üstdə karniz
      g.add(box(len, 0.9, 0.04, 0x8a6a50, 0, 0.45, 0.12));
      g.add(box(len, 0.05, 0.07, trim, 0, 0.92, 0.13));
      g.add(box(len, 0.14, 0.08, trim, 0, 0.07, 0.13));
      g.add(box(len, 0.1, 0.1, 0xf3ece0, 0, WALL_H - 0.05, 0.12));
      for (const wx of windows) g.add(this.makeWindow(wx));
      g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      this.scene.add(g);
      return g;
    };
    this.walls.back = makeWall(W + 0.4, 0, new THREE.Vector3(0, 0, -D / 2 - 0.1), []);
    // Sol divarın lokal x oxu dünya −z istiqamətindədir, sağınkı +z
    this.walls.left = makeWall(D, Math.PI / 2, new THREE.Vector3(-W / 2 - 0.1, 0, 0), [3.8, -0.4]);
    this.walls.right = makeWall(D, -Math.PI / 2, new THREE.Vector3(W / 2 + 0.1, 0, 0), [-3.8]);
  }

  makeWindow(x) {
    const g = new THREE.Group();
    g.position.set(x, 1.75, 0.11);
    const frame = 0x4e3a2c;
    g.add(box(2.4, 0.08, 0.1, frame, 0, 0.8, 0), box(2.4, 0.08, 0.1, frame, 0, -0.8, 0));
    g.add(box(0.08, 1.68, 0.1, frame, -1.16, 0, 0), box(0.08, 1.68, 0.1, frame, 1.16, 0, 0));
    g.add(box(0.05, 1.6, 0.06, frame, 0, 0, 0.01), box(2.3, 0.05, 0.06, frame, 0, 0, 0.01));
    g.add(box(2.6, 0.06, 0.24, 0xf4efe6, 0, -0.86, 0.08));
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 1.52), this.skyMat);
    glass.position.z = -0.01;
    g.add(glass);
    // Pərdələr — tünd qırmızı məxmər
    for (const s of [-1, 1]) g.add(box(0.3, 1.9, 0.05, 0x7a2328, s * 1.38, -0.05, 0.08));
    g.add(box(3.2, 0.05, 0.05, 0x2b2b2b, 0, 1.02, 0.08));
    // Pəncərədə asılı kağız ulduz-fənər + altında şam
    const star = new THREE.Mesh(starGeometry(0.13, 0.06, 0.03), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.7) }));
    star.position.set(0.55, 0.3, 0.06);
    g.add(star, box(0.005, 0.45, 0.005, 0x333333, 0.55, 0.58, 0.06));
    g.add(cyl(0.035, 0.035, 0.12, 0xf3ead8, -0.6, -0.77, 0.1, 10));
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.6, 0.5) }));
    flame.position.set(-0.6, -0.68, 0.1);
    g.add(flame);
    (this.candleFlames ||= []).push(flame);
    return g;
  }

  // Qarlı gecə mənzərəsi: ulduzlar, ay, işıqlı pəncərələr, damlarda qar, yağan qar
  drawSky(dt) {
    const { ctx: g } = this.sky;
    const w = 512, h = 320;
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#070c1c'); grad.addColorStop(0.6, '#16203a'); grad.addColorStop(1, '#2a3350');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    for (const [x, y, b] of this.stars) {
      g.fillStyle = `rgba(255,255,255,${0.35 + b * 0.5})`;
      g.fillRect(x, y, b > 0.8 ? 2 : 1, b > 0.8 ? 2 : 1);
    }
    const moon = g.createRadialGradient(400, 58, 6, 400, 58, 46);
    moon.addColorStop(0, 'rgba(255,250,230,.35)'); moon.addColorStop(1, 'rgba(255,250,230,0)');
    g.fillStyle = moon; g.fillRect(340, 0, 120, 120);
    g.fillStyle = '#f5f0dc'; g.beginPath(); g.arc(400, 58, 15, 0, Math.PI * 2); g.fill();

    const t = performance.now() / 1000;
    for (const b of this.buildings) {
      const tn = b.tone;
      g.fillStyle = `rgb(${tn | 0},${(tn + 6) | 0},${(tn + 20) | 0})`;
      g.fillRect(b.x, h - b.h, b.w, b.h);
      g.fillStyle = '#e9eef7'; g.fillRect(b.x - 1, h - b.h - 3, b.w + 2, 4); // damda qar
      for (const [x, y, r] of b.lit) {
        g.fillStyle = r > 0.45 ? (r > 0.9 ? '#ffb46b' : '#ffd98a') : 'rgba(0,0,0,.25)';
        g.fillRect(x, y, 6, 8);
      }
      // Bəzi binalarda bayram işıqları
      if (b.garland) {
        const cols = ['#ff5a5a', '#ffd23f', '#5cdb95', '#6fb7ff'];
        for (let k = 0; k < b.w / 6; k++) {
          const on = (Math.floor(t * 2) + k) % 3 !== 0;
          g.fillStyle = on ? cols[k % 4] : 'rgba(0,0,0,0)';
          g.fillRect(b.x + 2 + k * 6, h - b.h + 3 + Math.sin(k * 0.9) * 2, 2, 2);
        }
      }
    }
    // Yerdə qar
    g.fillStyle = '#dfe6f2'; g.fillRect(0, h - 10, w, 10);
    // Yağan qar
    g.fillStyle = 'rgba(255,255,255,.9)';
    for (const f of this.flakes) {
      f.y += f.v * dt;
      f.x += Math.sin(t * 0.8 + f.s) * 8 * dt;
      if (f.y > h) { f.y = -4; f.x = Math.random() * w; }
      g.beginPath(); g.arc(f.x, f.y, f.r, 0, Math.PI * 2); g.fill();
    }
    // Şüşənin künclərində buz naxışı
    for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) {
      const fr = g.createRadialGradient(cx, cy, 0, cx, cy, 120);
      fr.addColorStop(0, 'rgba(225,238,255,.45)'); fr.addColorStop(1, 'rgba(225,238,255,0)');
      g.fillStyle = fr; g.fillRect(0, 0, w, h);
    }
    this.sky.texture.needsUpdate = true;
  }

  // ---------- Departament otaqları: şüşə arakəsmələr, qapılar, lövhələr ----------
  buildPartitions() {
    const glass = new THREE.MeshStandardMaterial({ color: 0xcfe6f0, transparent: true, opacity: 0.13, roughness: 0.05, depthWrite: false });
    const wood = mat(0x6b4a33, { roughness: 0.6 });
    this.partitionTops = [];

    // a → b xətti boyunca arakəsmə (x və ya z oxuna paralel)
    const segment = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.05) return;
      const g = new THREE.Group();
      g.position.set((ax + bx) / 2, 0, (az + bz) / 2);
      g.rotation.y = Math.atan2(-(bz - az), bx - ax);
      g.add(box(len, 0.9, 0.08, wood, 0, 0.45, 0));          // aşağı taxta panel
      g.add(box(len, 0.05, 0.12, 0x4e3524, 0, 0.92, 0));
      const pane = new THREE.Mesh(new THREE.BoxGeometry(len, PART_H - 0.95, 0.02), glass);
      pane.position.y = 0.95 + (PART_H - 0.95) / 2;
      pane.castShadow = false;
      g.add(pane);
      g.add(box(len, 0.07, 0.1, wood, 0, PART_H, 0));         // üst tir
      const posts = Math.max(1, Math.round(len / 1.4));
      for (let k = 0; k <= posts; k++) g.add(box(0.06, PART_H, 0.1, wood, -len / 2 + (len * k) / posts, PART_H / 2, 0));
      this.scene.add(g);
      this.partitionTops.push({ ax, az, bx, bz });
    };

    for (const d of DEPTS) {
      const door = 0.65;
      segment(d.x0 + 0.05, ROOM_FRONT, d.cx - door, ROOM_FRONT);
      segment(d.cx + door, ROOM_FRONT, d.x1 - 0.05, ROOM_FRONT);
      // Qapı başlığı + departament lövhəsi
      const header = box(door * 2 + 0.1, 0.4, 0.1, wood, d.cx, PART_H - 0.17, ROOM_FRONT);
      this.add(header);
      const sign = labelPlane(d.title, { w: 1.9, h: 0.26, px: 640, bg: '#2a201a', fg: '#f6e7cf', basic: true });
      sign.position.set(d.cx, PART_H + 0.24, ROOM_FRONT + 0.02);
      sign.material.color = new THREE.Color(1.1, 1.1, 1.1);
      this.add(sign);
      const strip = box(1.9, 0.035, 0.02, 0, d.cx, PART_H + 0.08, ROOM_FRONT + 0.03);
      strip.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(d.color).multiplyScalar(2.2) });
      this.add(strip, box(0.04, 0.5, 0.04, 0x2a201a, d.cx - 0.85, PART_H + 0.1, ROOM_FRONT), box(0.04, 0.5, 0.04, 0x2a201a, d.cx + 0.85, PART_H + 0.1, ROOM_FRONT));
      // Qapının üstündə ökseotu (bayram)
      const mist = new THREE.Group();
      mist.position.set(d.cx, PART_H - 0.45, ROOM_FRONT + 0.12);
      for (let k = 0; k < 5; k++) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), mat(0x3f7d3a));
        leaf.scale.set(0.6, 0.25, 1.4);
        leaf.position.set(Math.cos(k * 1.3) * 0.06, -0.02 * k, Math.sin(k * 1.3) * 0.04);
        leaf.rotation.y = k * 1.3;
        mist.add(leaf);
      }
      for (let k = 0; k < 3; k++) mist.add(new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), mat(0xf4f0e6)).translateX(-0.03 + k * 0.03).translateY(-0.08));
      mist.add(box(0.12, 0.05, 0.02, 0xb3262e, 0, 0.04, 0));
      this.add(mist);
    }
    // Otaqlar arasındakı yan arakəsmələr
    for (const d of DEPTS.slice(1)) segment(d.x0, -D / 2 + 0.02, d.x0, ROOM_FRONT);
  }

  // ---------- Arxa divar: neon, saat, TV paneli, kanban, ER lövhəsi ----------
  buildBackWall() {
    const back = this.walls.back;
    const local = (o, x, y, z = 0.13) => { o.position.set(x, y, z); back.add(o); return o; };

    // Neon lövhə — rəhbər masasının üstündə
    const neon = canvasTexture(1024, 300, (g, w, h) => {
      g.shadowColor = '#ff8a5c'; g.shadowBlur = 28;
      g.fillStyle = '#ffd2bd';
      g.font = '800 150px Segoe UI, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('TEIMS', w / 2, h / 2 - 30);
      g.shadowColor = '#7fd3ff'; g.fillStyle = '#d8f2ff';
      g.font = '500 58px Segoe UI, sans-serif';
      g.fillText('❄  v i r t u a l   o f i s  ❄', w / 2, h / 2 + 84);
    }).texture;
    this.neonMat = new THREE.MeshBasicMaterial({ map: neon, transparent: true, color: new THREE.Color(2.4, 2.4, 2.4) });
    local(new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.86), this.neonMat), -0.8, 2.55, 0.17);
    local(box(3.05, 0.98, 0.04, 0x1e2026), -0.8, 2.55, 0.11);

    // Canlı TV paneli + konsol
    this.tv = canvasTexture(1024, 576);
    this.tvMat = new THREE.MeshBasicMaterial({ map: this.tv.texture, color: new THREE.Color(1.1, 1.1, 1.1) });
    local(box(1.98, 1.15, 0.07, 0x111111), 1.85, 1.45);
    local(new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.07), this.tvMat), 1.85, 1.45, 0.17);
    local(box(1.2, 0.5, 0.35, 0x5a4636), 1.85, 0.25, 0.3);

    // Divar saatı
    this.clock = canvasTexture(256, 256);
    local(new THREE.Mesh(new THREE.CircleGeometry(0.28, 40), new THREE.MeshStandardMaterial({ map: this.clock.texture, roughness: 0.4 })), 1.85, 2.62, 0.17);
    local(cyl(0.31, 0.31, 0.05, 0x2a2d34, 0, 0, 0, 40), 1.85, 2.62).rotation.x = Math.PI / 2;

    // Kanban lövhəsi — Keyfiyyət otağında
    const qa = DEPTS.find((d) => d.id === 'qa');
    this.board = canvasTexture(1024, 560);
    local(box(2.4, 1.36, 0.06, 0xb8bcc2), qa.cx, 2.2);
    local(new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.26), new THREE.MeshStandardMaterial({ map: this.board.texture, roughness: 0.35 })), qa.cx, 2.2, 0.17);
    local(box(2.4, 0.05, 0.16, 0x9a9a9a), qa.cx, 1.48);

    // ER diaqramı lövhəsi — Data otağında
    const data = DEPTS.find((d) => d.id === 'data');
    const er = canvasTexture(768, 420, (g, w, h) => {
      g.fillStyle = '#f8f8f6'; g.fillRect(0, 0, w, h);
      const ent = (x, y, name, cols, c) => {
        g.fillStyle = c; g.fillRect(x, y, 170, 30);
        g.fillStyle = '#fff'; g.font = '700 18px Segoe UI'; g.fillText(name, x + 10, y + 21);
        g.strokeStyle = '#555'; g.lineWidth = 2; g.strokeRect(x, y, 170, 30 + cols.length * 24);
        g.fillStyle = '#333'; g.font = '15px Consolas';
        cols.forEach((col, i) => g.fillText(col, x + 10, y + 50 + i * 24));
      };
      ent(30, 30, 'Exams', ['Id PK', 'SubjectId', 'Status', 'InstitutionId'], '#4a7fd4');
      ent(300, 150, 'StudentExamResult', ['Id PK', 'ExamId FK', 'Score'], '#9b6bd6');
      ent(560, 40, 'Kursant', ['Id PK', 'FinKod', 'GroupId'], '#4caf7a');
      g.strokeStyle = '#d9534f'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(200, 80); g.bezierCurveTo(260, 80, 240, 190, 300, 190); g.stroke();
      g.beginPath(); g.moveTo(560, 90); g.bezierCurveTo(500, 90, 520, 200, 470, 200); g.stroke();
      g.fillStyle = '#d9534f'; g.font = '700 22px Segoe Print, Comic Sans MS'; g.fillText('index lazımdır?!', 470, 360);
    }).texture;
    local(box(2.2, 1.24, 0.05, 0xb8bcc2), data.cx - 0.4, 2.2);
    local(new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.15), new THREE.MeshStandardMaterial({ map: er, roughness: 0.35 })), data.cx - 0.4, 2.2, 0.165);
  }

  // ---------- Server şkafı (Data otağının küncündə) ----------
  buildServerRack() {
    const g = new THREE.Group();
    g.position.set(7.45, 0, -5.45);
    g.rotation.y = -Math.PI / 2; // LED-li ön üz otağa (+z) baxır
    g.add(box(0.8, 2.0, 0.8, 0x1d1f24, 0, 1.0, 0));
    g.add(box(0.7, 1.82, 0.02, 0x2a2e36, 0.41, 1.0, 0, { metalness: 0.6, roughness: 0.35 }));
    const n = 7 * 8;
    const leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.025, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
    const m4 = new THREE.Matrix4();
    let i = 0;
    for (let r = 0; r < 7; r++) {
      g.add(box(0.02, 0.2, 0.7, 0x111317, 0.42, 0.25 + r * 0.24, 0));
      for (let c = 0; c < 8; c++) {
        m4.makeTranslation(0.44, 0.3 + r * 0.24, -0.27 + c * 0.075);
        leds.setMatrixAt(i, m4);
        leds.setColorAt(i, new THREE.Color(0x33ff88));
        i++;
      }
    }
    g.add(leds);
    this.leds = leds;
    this.ledTimer = 0;
    // Şkafın üstündə Şaxta babanın papağı :)
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 16), mat(0xc0262e));
    hat.position.set(0, 2.18, 0);
    hat.rotation.z = 0.35;
    g.add(hat, cyl(0.17, 0.17, 0.06, 0xf4f0e6, 0, 2.03, 0, 16));
    this.scene.add(g);
  }

  // ---------- Mətbəx barı (sağ divar, dəhlizin yanında) ----------
  buildKitchen() {
    const g = new THREE.Group();
    // Tezgah
    g.add(box(0.7, 0.88, 1.8, 0x5b4a3c, 7.65, 0.44, 1.0));
    g.add(box(0.75, 0.05, 1.9, 0xe8e4dc, 7.63, 0.9, 1.0, { roughness: 0.25 }));
    g.add(box(0.4, 0.6, 1.8, 0x6b5a4a, 7.8, 2.3, 1.0)); // üst şkaf
    // Qəhvə maşını
    g.add(box(0.4, 0.55, 0.45, 0x1f1f1f, 7.7, 1.2, 0.6, { metalness: 0.5, roughness: 0.3 }));
    g.add(box(0.3, 0.1, 0.3, 0x444444, 7.6, 0.98, 0.6));
    const led = box(0.02, 0.06, 0.1, 0xff7a3d, 7.49, 1.35, 0.6);
    led.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.2, 0.5) });
    g.add(led);
    g.add(cyl(0.05, 0.04, 0.09, 0xf5f1ea, 7.6, 0.97, 0.6, 12));
    // Fincanlar, peçenye qabı, zəncəfilli ev
    for (let k = 0; k < 3; k++) g.add(cyl(0.04, 0.035, 0.08, [0xffffff, 0xc0262e, 0x3f7d3a][k], 7.45, 0.96, 0.95 + k * 0.1, 10));
    g.add(cyl(0.1, 0.1, 0.18, 0xdfe8ee, 7.7, 1.02, 1.25, 16, { transparent: true, opacity: 0.6 }));
    for (let k = 0; k < 4; k++) g.add(cyl(0.035, 0.035, 0.012, 0xb07a45, 7.7, 0.95 + k * 0.03, 1.25, 10));
    const gb = new THREE.Group();
    gb.position.set(7.65, 0.93, 1.6);
    gb.add(box(0.26, 0.16, 0.2, 0xa8683a, 0, 0.08, 0));
    for (const s of [-1, 1]) { const r = box(0.16, 0.02, 0.24, 0xf4f0e6, s * 0.065, 0.2, 0); r.rotation.z = -s * 0.75; gb.add(r); }
    gb.add(box(0.05, 0.08, 0.01, 0xffd98a, 0, 0.06, 0.101), box(0.04, 0.04, 0.01, 0xe0a83a, 0.08, 0.1, 0.101));
    g.add(gb);
    // Soyuducu (maqnitlər, uşaq rəsmi)
    g.add(box(0.7, 1.9, 0.7, 0xe9edf0, 7.6, 0.95, -0.4, { roughness: 0.3, metalness: 0.1 }));
    g.add(box(0.02, 0.4, 0.04, 0x9aa3ab, 7.24, 1.3, -0.15), box(0.02, 0.25, 0.04, 0x9aa3ab, 7.24, 0.55, -0.15));
    g.add(box(0.69, 0.01, 0.69, 0xb0b8bf, 7.6, 1.15, -0.4));
    for (const [c, y, z] of [[0xc0262e, 1.6, -0.55], [0x3f7d3a, 1.45, -0.3], [0xe0a83a, 1.7, -0.25]]) g.add(box(0.01, 0.07, 0.07, c, 7.245, y, z));
    g.add(box(0.005, 0.22, 0.18, 0xfafafa, 7.243, 0.85, -0.45));
    this.scene.add(g);
    this.steamSource = new THREE.Vector3(7.6, 1.05, 0.6);
  }

  // ---------- Asma lampalar (hər otağa bir, ümumi masaya bir) ----------
  buildLamps() {
    const spots = DEPTS.map((d) => [d.id === 'lead' ? -0.8 : d.cx, -3.4]).concat([[0, 2.2]]);
    for (const [x, z] of spots) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.add(cyl(0.006, 0.006, 0.5, 0x222222, 0, 2.95, 0, 4));
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.28, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xc9a77c, side: THREE.DoubleSide, roughness: 0.5 }));
      shade.position.y = 2.68;
      g.add(shade);
      const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffc27a, emissiveIntensity: 1.7 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), bulbMat);
      bulb.position.y = 2.55;
      g.add(bulb);
      this.bulbs.push(bulbMat);
      const l = new THREE.PointLight(0xffc489, 7.5, 8, 1.5);
      l.position.y = 2.45;
      g.add(l);
      this.lampLights.push(l);
      this.scene.add(g);
    }
  }

  // ---------- Bitkilər (bayram üçün bir neçəsi Milad ulduzu — qırmızı yarpaqlı) ----------
  buildPlants() {
    const leafGeo = new THREE.SphereGeometry(0.2, 8, 6);
    leafGeo.scale(0.5, 0.12, 1.4);
    leafGeo.translate(0, 0, 0.24);
    const plant = (x, z, size = 1, kind = 0) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.scale.setScalar(size);
      const potColor = [0xb5654a, 0xe8e4dc, 0x3b3f46, 0xc0262e][kind % 4];
      g.add(cyl(0.26, 0.2, 0.48, potColor, 0, 0.24, 0, 16));
      g.add(cyl(0.24, 0.24, 0.03, 0x3d2b1f, 0, 0.47, 0, 16));
      const poinsettia = kind === 3;
      const n = poinsettia ? 16 : 14;
      for (let i = 0; i < n; i++) {
        const stem = new THREE.Group();
        stem.position.y = 0.5 + Math.random() * (poinsettia ? 0.08 : 0.15);
        stem.rotation.y = (i / n) * Math.PI * 2 + Math.random() * 0.4;
        const red = poinsettia && i % 2 === 0;
        const leaf = new THREE.Mesh(leafGeo, mat(red ? 0xc0262e : [0x3f7d3a, 0x4f8a4b, 0x5a9a52][kind % 3], { roughness: 0.6 }));
        leaf.castShadow = true;
        leaf.rotation.x = poinsettia ? -0.2 - Math.random() * 0.5 : -0.3 - Math.random() * 0.9;
        leaf.position.y = poinsettia ? (red ? 0.38 : 0.3) : Math.random() * 0.7;
        leaf.scale.setScalar(0.8 + Math.random() * 0.6);
        stem.add(leaf);
        g.add(stem);
      }
      if (poinsettia) for (let k = 0; k < 5; k++) g.add(new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), mat(0xffd23f)).translateY(0.92).translateX(Math.cos(k) * 0.04).translateZ(Math.sin(k) * 0.04));
      this.scene.add(g);
      return g;
    };
    plant(-7.45, -2.15, 0.9, 3);
    plant(-3.45, -5.5, 0.9, 0);
    plant(2.6, -2.15, 0.85, 3);
    plant(3.45, -5.5, 0.9, 1);
    plant(7.5, -2.15, 0.85, 2);
    plant(7.5, 5.55, 1.05, 3);
    plant(-7.5, -0.95, 0.75, 1);
  }

  // Kamera divarın arxasına keçəndə həmin divarı gizlət
  updateWallVisibility(cam) {
    this.walls.back.visible = cam.position.z > -D / 2;
    this.walls.left.visible = cam.position.x > -W / 2;
    this.walls.right.visible = cam.position.x < W / 2;
  }

  update(dt, t, busy) {
    // Server LED-ləri — agentlər işləyəndə daha çox "trafik"
    this.ledTimer -= dt;
    if (this.ledTimer <= 0) {
      this.ledTimer = busy ? 0.06 : 0.25;
      const c = new THREE.Color();
      for (let i = 0; i < this.leds.count; i++) {
        const r = Math.random();
        if (r < (busy ? 0.35 : 0.12)) {
          c.setHex(r < 0.02 ? 0xff9a3c : (Math.random() < 0.5 ? 0x33ff88 : 0x112a1a));
          c.multiplyScalar(Math.random() < 0.5 ? 2 : 0.3);
          this.leds.setColorAt(i, c);
        }
      }
      this.leds.instanceColor.needsUpdate = true;
    }
    // Pəncərədə qar yağır (~12 kadr/san kifayətdir)
    this.skyTimer += dt;
    if (this.skyTimer > 0.08) { this.drawSky(this.skyTimer); this.skyTimer = 0; }
    // Pəncərə şamları titrəyir
    for (const [k, f] of (this.candleFlames || []).entries()) f.scale.y = 0.8 + Math.sin(t * 13 + k * 2.1) * 0.15 + Math.sin(t * 7.3 + k) * 0.1;
  }

  // ---------- Saat ----------
  drawClock(d) {
    const g = this.clock.ctx;
    const R = 128;
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = '#fbfaf7'; g.beginPath(); g.arc(R, R, 126, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const big = i % 5 === 0;
      g.strokeStyle = '#2a2d34'; g.lineWidth = big ? 6 : 2;
      g.beginPath();
      g.moveTo(R + Math.sin(a) * (big ? 96 : 106), R - Math.cos(a) * (big ? 96 : 106));
      g.lineTo(R + Math.sin(a) * 116, R - Math.cos(a) * 116);
      g.stroke();
    }
    const h = d.getHours() % 12 + d.getMinutes() / 60;
    const hand = (a, len, w, c) => {
      g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round';
      g.beginPath(); g.moveTo(R, R); g.lineTo(R + Math.sin(a) * len, R - Math.cos(a) * len); g.stroke();
    };
    hand((h / 12) * Math.PI * 2, 58, 11, '#2a2d34');
    hand(((d.getMinutes() + d.getSeconds() / 60) / 60) * Math.PI * 2, 88, 7, '#2a2d34');
    hand((d.getSeconds() / 60) * Math.PI * 2, 100, 3, '#c0262e');
    g.fillStyle = '#c0262e'; g.beginPath(); g.arc(R, R, 8, 0, Math.PI * 2); g.fill();
    this.clock.texture.needsUpdate = true;
  }

  // ---------- TV: canlı statistika + Yeni il geri sayımı ----------
  drawTV({ team, lastEvent, date }) {
    const g = this.tv.ctx;
    const w = 1024, h = 576;
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#1a1420'); bg.addColorStop(1, '#1d2433');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8e6e1'; g.font = '600 40px Segoe UI, sans-serif'; g.textBaseline = 'top';
    g.fillText('Komanda paneli', 40, 32);
    g.fillStyle = '#9aa3b5'; g.font = '400 26px Segoe UI, sans-serif';
    const ds = date.toLocaleDateString('az-AZ', { day: 'numeric', month: 'long' }) + ' · ' + date.toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit' });
    g.textAlign = 'right'; g.fillText(ds, w - 40, 40); g.textAlign = 'left';

    const working = team.filter((m) => m.working).length;
    const totalCalls = team.reduce((s, m) => s + (m.id === 'claude' ? 0 : m.calls), 0);
    const tiles = [['İşdə', `${working}/${team.length}`], ['Bu gün çağırış', String(totalCalls)], ['🎄 Yeni ilə', newYearText(date)]];
    tiles.forEach(([label, val], i) => {
      const x = 40 + i * 320;
      g.fillStyle = i === 2 ? 'rgba(192,38,46,.28)' : 'rgba(255,255,255,.06)'; roundRect(g, x, 100, 300, 110, 14); g.fill();
      g.fillStyle = '#9aa3b5'; g.font = '400 22px Segoe UI, sans-serif'; g.fillText(label, x + 20, 116);
      g.fillStyle = '#ffffff'; g.font = '700 52px Segoe UI, sans-serif'; g.fillText(val, x + 20, 144);
    });

    const maxCalls = Math.max(1, ...team.map((m) => (m.id === 'claude' ? m.tools / 10 : m.calls)));
    team.slice(0, 6).forEach((m, i) => {
      const y = 236 + i * 46;
      g.fillStyle = hex(m.color); g.beginPath(); g.arc(52, y + 16, 8, 0, Math.PI * 2); g.fill();
      if (m.working) { g.strokeStyle = '#5cff9d'; g.lineWidth = 3; g.beginPath(); g.arc(52, y + 16, 13, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = '#e8e6e1'; g.font = '500 24px Segoe UI, sans-serif'; g.fillText(m.title, 76, y + 2);
      const v = m.id === 'claude' ? m.tools / 10 : m.calls;
      g.fillStyle = 'rgba(255,255,255,.07)'; roundRect(g, 330, y + 6, 520, 20, 10); g.fill();
      g.fillStyle = hex(m.color); roundRect(g, 330, y + 6, Math.max(20, 520 * (v / maxCalls)), 20, 10); g.fill();
      g.fillStyle = '#9aa3b5'; g.font = '400 20px Segoe UI, sans-serif'; g.textAlign = 'right';
      g.fillText(m.id === 'claude' ? `${m.tools} alət` : `${m.calls}×`, w - 40, y + 4); g.textAlign = 'left';
    });

    g.fillStyle = '#b3262e'; g.fillRect(0, h - 56, w, 56);
    g.fillStyle = '#fff4e6'; g.font = '600 24px Segoe UI, sans-serif';
    g.fillText(lastEvent ? '● ' + lastEvent : '❄ Ofis sakitdir — agentlər kamin başında dincəlir', 30, h - 42);
    this.tv.texture.needsUpdate = true;
  }

  // ---------- Kanban lövhəsi ----------
  drawBoard({ team, done }) {
    const g = this.board.ctx;
    const w = 1024, h = 560;
    g.fillStyle = '#f8f8f6'; g.fillRect(0, 0, w, h);
    const cols = [['Gözləyir', team.filter((m) => !m.working && m.id !== 'claude')], ['İşdə', team.filter((m) => m.working)], ['Bitdi', done.slice(0, 5)]];
    cols.forEach(([title, items], ci) => {
      const x = 20 + ci * 335;
      g.fillStyle = '#3b3f46'; g.font = '700 34px Segoe Print, Comic Sans MS, sans-serif'; g.textBaseline = 'top';
      g.fillText(title, x + 10, 18);
      g.strokeStyle = '#c4c4c4'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 330, 20); g.lineTo(x + 330, h - 20); g.stroke();
      items.slice(0, 5).forEach((m, i) => {
        const nx = x + 14 + (i % 2) * 150, ny = 76 + Math.floor(i / 2) * 150;
        const tilt = ((m.title.length * 7 + i * 13) % 9 - 4) * 0.01;
        g.save(); g.translate(nx + 66, ny + 62); g.rotate(tilt);
        g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(-62, -56, 132, 124);
        g.fillStyle = ['#fff3a3', '#ffd1dc', '#c9f2d0', '#cfe6ff', '#ffe0b8'][(m.title.length + i) % 5];
        g.fillRect(-66, -62, 132, 124);
        g.fillStyle = hex(m.color); g.fillRect(-66, -62, 132, 10);
        g.fillStyle = '#2a2a2a'; g.font = '600 20px Segoe Print, Comic Sans MS, sans-serif'; g.textAlign = 'center';
        m.title.split(' ').slice(0, 2).forEach((wd, k) => g.fillText(wd, 0, -30 + k * 26));
        if (m.note) { g.font = '400 16px Segoe UI, sans-serif'; g.fillStyle = '#555'; g.fillText(m.note, 0, 30); }
        g.restore(); g.textAlign = 'left';
      });
    });
    this.board.texture.needsUpdate = true;
  }
}

function newYearText(date) {
  const ny = new Date(date.getFullYear() + 1, 0, 1);
  const days = Math.ceil((ny - date) / 86400000);
  if (date.getMonth() === 0 && date.getDate() <= 7) return 'Mübarək!';
  return `${days} gün`;
}

// Beşguşəli ulduz (pəncərə fənərləri, yolkanın təpəsi)
export function starGeometry(outer, inner, depth) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const p = [Math.cos(a) * r, Math.sin(a) * r];
    if (i === 0) s.moveTo(...p); else s.lineTo(...p);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: depth * 0.4, bevelSegments: 1 });
  g.center();
  return g;
}
