// Otaq: döşəmə zonaları, divarlar + pəncərələr (şəhər mənzərəsi), neon lövhə, canlı TV,
// kanban lövhəsi, server şkafı, mətbəx, salon, görüş masası, asma lampalar, günəş ləkələri.
import * as THREE from 'three';
import { mat, box, cyl, sphere, addAll, canvasTexture, labelPlane, rand, roundRect, hex } from './util.js';

const W = 24, D = 16, WALL_H = 3.2;

export class Room {
  constructor(scene) {
    this.scene = scene;
    this.walls = {};
    this.bulbs = [];
    this.lampLights = [];
    this.deskLampBulbs = [];
    this.sunPatches = [];
    this.lastSkyDay = -1;
    this.buildFloor();
    this.buildWalls();
    this.buildBackWall();
    this.buildServerRack();
    this.buildKitchen();
    this.buildLounge();
    this.buildMeetingArea();
    this.buildLamps();
    this.buildEntrance();
    this.buildPlants();
    this.buildDust();
  }

  add(...o) { addAll(this.scene, ...o); }

  // ---------- Döşəmə ----------
  buildFloor() {
    const wood = canvasTexture(1024, 1024, (g, w, h) => {
      const rows = 16;
      for (let i = 0; i < rows; i++) {
        let x = -((i * 173) % 300);
        while (x < w) {
          const len = 260 + ((i * 37 + x) % 180);
          const tone = 150 + ((i * 53 + x * 7) % 30);
          g.fillStyle = `rgb(${tone + 30},${tone + 6},${tone - 28})`;
          g.fillRect(x, i * h / rows, len, h / rows);
          // damarlar
          g.strokeStyle = 'rgba(90,55,25,.10)';
          for (let k = 0; k < 4; k++) {
            g.beginPath();
            const yy = i * h / rows + 8 + k * 14;
            g.moveTo(x, yy);
            g.bezierCurveTo(x + len * .3, yy + 6, x + len * .6, yy - 6, x + len, yy + 2);
            g.stroke();
          }
          g.fillStyle = 'rgba(40,25,10,.25)';
          g.fillRect(x, i * h / rows, 2, h / rows);
          x += len;
        }
        g.fillStyle = 'rgba(40,25,10,.22)';
        g.fillRect(0, i * h / rows, w, 2);
      }
    }).texture;
    wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
    wood.repeat.set(4, 2.6);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55, metalness: 0.02 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.add(floor);

    // Xalçalar
    const carpet = (w, d, x, z, c1, c2, y = 0.004) => {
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
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      m.receiveShadow = true;
      this.add(m);
    };
    carpet(15.5, 3.6, 0, -1.1, '#55606e', '#5b6775');   // rol masaları
    carpet(14, 3.4, 0, 4.0, '#606a63', '#66706a');      // müvəqqəti masalar

    // Rəhbər xalçası — haşiyəli
    const leadRug = canvasTexture(512, 320, (g, w, h) => {
      g.fillStyle = '#2f4258'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d9b26f'; g.lineWidth = 10; g.strokeRect(22, 22, w - 44, h - 44);
      g.lineWidth = 3; g.strokeRect(42, 42, w - 84, h - 84);
      g.fillStyle = 'rgba(217,178,111,.25)';
      for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w / 2, h / 2, 30 + i * 16, 0, Math.PI * 2); g.lineWidth = 2; g.strokeStyle = 'rgba(217,178,111,.18)'; g.stroke(); }
    }).texture;
    const lr = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.2), new THREE.MeshStandardMaterial({ map: leadRug, roughness: 1 }));
    lr.rotation.x = -Math.PI / 2; lr.position.set(0, 0.006, -5.3); lr.receiveShadow = true;
    this.add(lr);

    // Mətbəx kafeli
    const tiles = canvasTexture(256, 256, (g) => {
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        g.fillStyle = (i + j) % 2 ? '#e8e4dc' : '#3b3f46';
        g.fillRect(i * 32, j * 32, 32, 32);
      }
    }).texture;
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
    tiles.repeat.set(1.5, 1.4);
    const kf = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.9), new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.35 }));
    kf.rotation.x = -Math.PI / 2; kf.position.set(10.4, 0.005, -6.55); kf.receiveShadow = true;
    this.add(kf);

    // Salonun dairəvi xalçası
    const round = canvasTexture(512, 512, (g, w) => {
      const c = w / 2;
      const cols = ['#b5654a', '#e3c9a4', '#7f9c8c', '#e3c9a4', '#b5654a', '#d9a35b'];
      cols.forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, c - i * 38, 0, Math.PI * 2); g.fill(); });
    }).texture;
    const rr = new THREE.Mesh(new THREE.CircleGeometry(1.9, 48), new THREE.MeshStandardMaterial({ map: round, roughness: 1 }));
    rr.rotation.x = -Math.PI / 2; rr.position.set(10.3, 0.006, 4.6); rr.receiveShadow = true;
    this.add(rr);
  }

  // ---------- Divarlar və pəncərələr ----------
  buildWalls() {
    // Pəncərədən görünən mənzərə (bütün pəncərələr üçün bir tekstura)
    this.sky = canvasTexture(512, 320);
    this.skyMat = new THREE.MeshBasicMaterial({ map: this.sky.texture });
    this.buildings = [];
    let x = 0;
    while (x < 512) {
      const w = 28 + Math.random() * 46;
      const h = 60 + Math.random() * 170;
      const lit = [];
      for (let yy = 320 - h + 10; yy < 310; yy += 14) for (let xx = x + 6; xx < x + w - 8; xx += 11) lit.push([xx, yy, Math.random()]);
      this.buildings.push({ x, w, h, lit, tone: 50 + Math.random() * 40 });
      x += w + 2;
    }
    this.stars = Array.from({ length: 70 }, () => [Math.random() * 512, Math.random() * 180, Math.random()]);

    const wallMat = mat(0xece6db);
    const panelMat = mat(0x8a7f72);

    const makeWall = (len, rotY, pos, windows) => {
      const g = new THREE.Group();
      g.position.copy(pos);
      g.rotation.y = rotY;
      const wall = box(len, WALL_H, 0.2, wallMat, 0, WALL_H / 2, 0);
      wall.castShadow = false;
      g.add(wall);
      // Aşağı taxta panel + üst karniz
      g.add(box(len, 0.9, 0.04, 0xd7cfc2, 0, 0.45, 0.12));
      g.add(box(len, 0.05, 0.07, panelMat, 0, 0.92, 0.13));
      g.add(box(len, 0.14, 0.08, panelMat, 0, 0.07, 0.13));
      g.add(box(len, 0.1, 0.1, 0xf6f2ea, 0, WALL_H - 0.05, 0.12));
      for (const wx of windows) g.add(this.makeWindow(wx));
      g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      this.scene.add(g);
      return g;
    };
    this.walls.back = makeWall(W, 0, new THREE.Vector3(0, 0, -D / 2 - 0.1), []);
    this.walls.left = makeWall(D, Math.PI / 2, new THREE.Vector3(-W / 2 - 0.1, 0, 0), [5, 1, -3]);
    this.walls.right = makeWall(D, -Math.PI / 2, new THREE.Vector3(W / 2 + 0.1, 0, 0), [4.3, -2.0]);

    // Günəş ləkələri — sol pəncərələrdən döşəməyə
    const patchTex = canvasTexture(256, 160, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, 'rgba(255,236,200,.95)');
      grad.addColorStop(1, 'rgba(255,236,200,.0)');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,1)';
      g.globalCompositeOperation = 'destination-out';
      g.fillRect(w / 2 - 4, 0, 8, h); g.fillRect(0, h / 2 - 4, w, 8);
    }).texture;
    for (const z of [-5, -1, 3]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.0), new THREE.MeshBasicMaterial({ map: patchTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(-10.2, 0.012, z + 0.4);
      this.sunPatches.push(m);
      this.add(m);
    }
  }

  makeWindow(x) {
    const g = new THREE.Group();
    g.position.set(x, 1.75, 0.11);
    const frame = 0x4e463f;
    g.add(box(2.4, 0.08, 0.1, frame, 0, 0.8, 0), box(2.4, 0.08, 0.1, frame, 0, -0.8, 0));
    g.add(box(0.08, 1.68, 0.1, frame, -1.16, 0, 0), box(0.08, 1.68, 0.1, frame, 1.16, 0, 0));
    g.add(box(0.05, 1.6, 0.06, frame, 0, 0, 0.01), box(2.3, 0.05, 0.06, frame, 0, 0, 0.01));
    g.add(box(2.6, 0.06, 0.24, 0xf4efe6, 0, -0.86, 0.08)); // pəncərə altı
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 1.52), this.skyMat);
    glass.position.z = -0.01;
    g.add(glass);
    // Pərdələr
    for (const s of [-1, 1]) g.add(box(0.3, 1.9, 0.05, 0xb5654a, s * 1.38, -0.05, 0.08));
    g.add(box(3.2, 0.05, 0.05, 0x333333, 0, 1.02, 0.08));
    return g;
  }

  drawSky(day, date) {
    const { ctx: g } = this.sky;
    const w = 512, h = 320;
    const top = new THREE.Color(0x0b1226).lerp(new THREE.Color(0x5aa0e6), day);
    const bottom = new THREE.Color(0x1d2742).lerp(new THREE.Color(0xd8ecff), day);
    const dusk = 1 - Math.abs(day - 0.5) * 2; // sübh/axşam çalarları
    if (day > 0 && day < 1) bottom.lerp(new THREE.Color(0xffa36b), dusk * 0.6);
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#' + top.getHexString());
    grad.addColorStop(1, '#' + bottom.getHexString());
    g.fillStyle = grad; g.fillRect(0, 0, w, h);

    if (day < 0.5) {
      for (const [x, y, b] of this.stars) {
        g.fillStyle = `rgba(255,255,255,${(0.5 - day) * 1.6 * b})`;
        g.fillRect(x, y, b > 0.8 ? 2 : 1, b > 0.8 ? 2 : 1);
      }
      g.fillStyle = `rgba(245,240,220,${1 - day * 2})`;
      g.beginPath(); g.arc(400, 60, 16, 0, Math.PI * 2); g.fill();
    } else {
      g.fillStyle = 'rgba(255,250,225,.95)';
      g.beginPath(); g.arc(110, 70 + (1 - day) * 80, 20, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,.55)';
      for (const [cx, cy] of [[260, 60], [330, 90], [60, 130]]) {
        for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(cx + k * 18, cy + (k % 2) * 6, 26, 12, 0, 0, Math.PI * 2); g.fill(); }
      }
    }
    // Göydələnlər
    for (const b of this.buildings) {
      const t = b.tone * (0.35 + day * 0.65);
      g.fillStyle = `rgb(${t | 0},${(t + 8) | 0},${(t + 22) | 0})`;
      g.fillRect(b.x, h - b.h, b.w, b.h);
      for (const [x, y, r] of b.lit) {
        const on = day < 0.6 ? r > 0.45 : r > 0.93;
        g.fillStyle = on ? (day < 0.6 ? '#ffd98a' : 'rgba(255,255,255,.5)') : `rgba(0,0,0,${0.15 + day * 0.1})`;
        g.fillRect(x, y, 6, 8);
      }
    }
    this.sky.texture.needsUpdate = true;
  }

  // ---------- Arxa divar: neon, saat, TV, kanban, posterlər ----------
  buildBackWall() {
    const z = -D / 2 + 0.02;
    const back = this.walls.back; // qrup — divarla birlikdə gizlənsin
    const local = (o, x, y) => { o.position.set(x, y, 0.13); back.add(o); return o; };

    // Neon lövhə
    const neon = canvasTexture(1024, 300, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.shadowColor = '#ff8a5c'; g.shadowBlur = 28;
      g.fillStyle = '#ffd2bd';
      g.font = '800 150px Segoe UI, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('TEIMS', w / 2, h / 2 - 30);
      g.shadowColor = '#7fd3ff'; g.fillStyle = '#d8f2ff';
      g.font = '500 58px Segoe UI, sans-serif';
      g.fillText('v i r t u a l   o f i s', w / 2, h / 2 + 84);
    }).texture;
    this.neonMat = new THREE.MeshBasicMaterial({ map: neon, transparent: true, color: new THREE.Color(2.6, 2.6, 2.6), toneMapped: true });
    const neonMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.3), this.neonMat);
    local(neonMesh, -3.6, 2.3).position.z = 0.17;
    local(box(4.6, 1.45, 0.04, 0x1e2026), -3.6, 2.3).position.z = 0.11;

    // Divar saatı
    this.clock = canvasTexture(256, 256);
    local(new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), new THREE.MeshStandardMaterial({ map: this.clock.texture, roughness: 0.4 })), 0.9, 2.45).position.z = 0.17;
    local(cyl(0.46, 0.46, 0.05, 0x2a2d34, 0, 0, 0, 40), 0.9, 2.45).rotation.x = Math.PI / 2;

    // Canlı TV — statistika
    this.tv = canvasTexture(1024, 576);
    this.tvMat = new THREE.MeshBasicMaterial({ map: this.tv.texture, color: new THREE.Color(1.15, 1.15, 1.15) });
    local(box(3.3, 1.92, 0.08, 0x111111), 4.9, 1.95);
    local(new THREE.Mesh(new THREE.PlaneGeometry(3.16, 1.78), this.tvMat), 4.9, 1.95).position.z = 0.18;
    local(box(1.6, 0.08, 0.3, 0x2b2b2b), 4.9, 0.55); // TV altı konsol
    local(box(1.6, 0.5, 0.35, 0x6b5a4a), 4.9, 0.25);

    // Kanban lövhəsi
    this.board = canvasTexture(1024, 560);
    local(box(2.9, 1.65, 0.06, 0xb8bcc2), -8.4, 1.75);
    local(new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.53), new THREE.MeshStandardMaterial({ map: this.board.texture, roughness: 0.35 })), -8.4, 1.75).position.z = 0.17;
    local(box(2.9, 0.05, 0.16, 0x9a9a9a), -8.4, 0.9);
    for (const [c, dx] of [[0xd9534f, -0.2], [0x4a7fd4, 0], [0x4caf7a, 0.2]]) local(cyl(0.02, 0.02, 0.13, c, 0, 0, 0, 8), -8.4 + dx, 0.95).rotation.z = Math.PI / 2;

    // Posterlər (abstrakt)
    const poster = (seed, x, y, w, h, parent, pz = 0.13) => {
      const t = canvasTexture(256, 340, (g, cw, ch) => {
        const pal = [['#f2e8cf', '#386641', '#6a994e', '#bc4749'], ['#0d1b2a', '#e0e1dd', '#778da9', '#d97757'], ['#fefae0', '#dda15e', '#bc6c25', '#283618']][seed];
        g.fillStyle = pal[0]; g.fillRect(0, 0, cw, ch);
        for (let i = 0; i < 7; i++) {
          g.fillStyle = pal[1 + (i % 3)];
          g.globalAlpha = 0.85;
          if (i % 2) { g.beginPath(); g.arc(40 + (i * 61) % 180, 60 + (i * 97) % 240, 18 + i * 7, 0, Math.PI * 2); g.fill(); }
          else g.fillRect((i * 43) % 160, (i * 71) % 260, 60 + i * 6, 14 + i * 3);
        }
      }).texture;
      const fr = box(w + 0.1, h + 0.1, 0.04, 0x2a2420);
      fr.position.set(x, y, pz - 0.02);
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }));
      pm.position.set(x, y, pz + 0.005);
      parent.add(fr, pm);
    };
    poster(0, 7.9, 2.05, 0.8, 1.05, back);
    poster(2, -6.2, 2.05, 0.9, 1.2, this.walls.left);
    poster(1, 6.6, 2.05, 0.8, 1.05, this.walls.right);
    void z;
  }

  // ---------- Server şkafı (yanıb-sönən LED-lər) ----------
  buildServerRack() {
    const g = new THREE.Group();
    g.position.set(-11.15, 0, -7.2);
    g.add(box(0.9, 2.1, 0.9, 0x1d1f24, 0, 1.05, 0));
    g.add(box(0.8, 1.9, 0.02, 0x2a2e36, 0.46, 1.05, 0, { metalness: 0.6, roughness: 0.35 })).rotation;
    const n = 7 * 8;
    const leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.025, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
    const m4 = new THREE.Matrix4();
    let i = 0;
    for (let r = 0; r < 7; r++) {
      g.add(box(0.02, 0.2, 0.8, 0x111317, 0.47, 0.25 + r * 0.25, 0));
      for (let c = 0; c < 8; c++) {
        m4.makeTranslation(0.49, 0.3 + r * 0.25, -0.3 + c * 0.08);
        leds.setMatrixAt(i, m4);
        leds.setColorAt(i, new THREE.Color(0x33ff88));
        i++;
      }
    }
    g.add(leds);
    this.leds = leds;
    this.ledTimer = 0;
    // Kabellər
    for (let k = 0; k < 3; k++) g.add(cyl(0.025, 0.025, 1.2, [0x4a7fd4, 0xe0a83a, 0xd9534f][k], 0.2 + k * 0.08, 2.4, -0.3 + k * 0.2, 6));
    this.scene.add(g);
  }

  // ---------- Mətbəx ----------
  buildKitchen() {
    const g = new THREE.Group();
    // Tezgah
    g.add(box(2.2, 0.88, 0.7, 0x5b4a3c, 10.1, 0.44, -7.55));
    g.add(box(2.3, 0.05, 0.75, 0xe8e4dc, 10.1, 0.9, -7.55, { roughness: 0.25 }));
    for (const dx of [-0.75, 0, 0.75]) g.add(box(0.03, 0.2, 0.02, 0xbbbbbb, 10.1 + dx, 0.7, -7.19));
    // Üst şkaflar
    g.add(box(2.2, 0.7, 0.4, 0x6b5a4a, 10.1, 2.35, -7.75));
    // Qəhvə maşını
    g.add(box(0.45, 0.55, 0.4, 0x1f1f1f, 9.85, 1.2, -7.55, { metalness: 0.5, roughness: 0.3 }));
    g.add(box(0.3, 0.1, 0.3, 0x444444, 9.85, 0.98, -7.45));
    g.add(box(0.1, 0.06, 0.02, 0xff7a3d, 9.85, 1.35, -7.34, { emissive: 0xff7a3d, emissiveIntensity: 2 }));
    g.add(cyl(0.05, 0.04, 0.09, 0xf5f1ea, 9.85, 0.97, -7.45, 12));
    // Mikrodalğa, meyvə qabı, fincanlar
    g.add(box(0.55, 0.32, 0.38, 0xdcdcdc, 10.75, 1.09, -7.6));
    g.add(box(0.36, 0.22, 0.02, 0x222831, 10.7, 1.09, -7.4));
    g.add(cyl(0.2, 0.12, 0.1, 0xe6e0d4, 9.2, 0.98, -7.45, 16));
    for (const [c, dx, dz] of [[0xd9534f, -0.06, 0], [0xe0a83a, 0.07, 0.04], [0x6a994e, 0, -0.07], [0xd9534f, 0.05, -0.05]]) g.add(sphere(0.06, c, 9.2 + dx, 1.06, -7.45 + dz, 10));
    for (let k = 0; k < 3; k++) g.add(cyl(0.04, 0.035, 0.08, [0xffffff, 0xd97757, 0x4a7fd4][k], 10.35 + k * 0.11, 0.96, -7.3, 10));
    // Soyuducu
    g.add(box(0.75, 2.0, 0.7, 0xe9edf0, 11.55, 1.0, -6.4, { roughness: 0.3, metalness: 0.1 }));
    g.add(box(0.02, 0.5, 0.04, 0x9aa3ab, 11.16, 1.3, -6.15));
    g.add(box(0.02, 0.3, 0.04, 0x9aa3ab, 11.16, 0.55, -6.15));
    g.add(box(0.74, 0.01, 0.69, 0xb0b8bf, 11.55, 1.2, -6.4));
    // Su sərinləşdiricisi
    g.add(box(0.42, 1.0, 0.42, 0xdcdcdc, 11.55, 0.5, -3.6));
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.46, 18), new THREE.MeshPhysicalMaterial({ color: 0x8fd0ff, transmission: 0.6, roughness: 0.05, thickness: 0.2, transparent: true, opacity: 0.75 }));
    bottle.position.set(11.55, 1.24, -3.6);
    g.add(bottle);
    g.add(box(0.06, 0.06, 0.04, 0x4a7fd4, 11.32, 0.8, -3.6), box(0.06, 0.06, 0.04, 0xd9534f, 11.32, 0.8, -3.48));
    this.scene.add(g);
    this.steamSource = new THREE.Vector3(9.85, 1.05, -7.4);
  }

  // ---------- Salon ----------
  buildLounge() {
    const g = new THREE.Group();
    // Kitab rəfi (sağ divara söykənir)
    g.add(box(0.45, 2.1, 1.9, 0x7a6450, 11.65, 1.05, 0.5));
    const bookColors = [0xd9534f, 0x4a7fd4, 0xe0a83a, 0x4caf7a, 0x9b6bd6, 0x2bb5a8, 0xf2e8cf, 0x3b3f46];
    for (let s = 0; s < 4; s++) {
      g.add(box(0.42, 0.03, 1.84, 0x5e4c3b, 11.62, 0.3 + s * 0.5, 0.5));
      let zz = -0.35;
      while (zz < 1.3) {
        const t = rand(0.05, 0.1);
        const h = rand(0.28, 0.42);
        const b = box(0.3, h, t, bookColors[(Math.random() * bookColors.length) | 0], 11.55, 0.32 + s * 0.5 + h / 2, zz + t / 2);
        if (Math.random() < 0.12) b.rotation.x = 0.25;
        g.add(b);
        zz += t + 0.008;
      }
    }
    // Divan
    const sofa = 0x3f566f, sofaDark = 0x354a61;
    g.add(box(1.0, 0.42, 2.8, sofa, 11.25, 0.32, 4.3));
    g.add(box(0.3, 0.95, 2.8, sofaDark, 11.65, 0.62, 4.3));
    g.add(box(1.0, 0.65, 0.28, sofaDark, 11.25, 0.48, 2.85));
    g.add(box(1.0, 0.65, 0.28, sofaDark, 11.25, 0.48, 5.75));
    for (const dz of [-0.65, 0.65]) g.add(box(0.85, 0.14, 1.25, 0x4b6584, 11.2, 0.6, 4.3 + dz));
    g.add(box(0.12, 0.38, 0.38, 0xe0a83a, 11.45, 0.85, 3.4)).rotation;
    g.add(box(0.12, 0.38, 0.38, 0xd97757, 11.45, 0.85, 5.2));
    // Jurnal masası + jurnallar + fincan
    g.add(box(0.8, 0.05, 1.2, 0x8b6b4a, 10.05, 0.42, 4.3));
    for (const [dx, dz] of [[-0.3, -0.5], [0.3, -0.5], [-0.3, 0.5], [0.3, 0.5]]) g.add(cyl(0.025, 0.025, 0.4, 0x3b3f46, 10.05 + dx, 0.2, 4.3 + dz, 6));
    g.add(box(0.3, 0.015, 0.22, 0xd9534f, 10.0, 0.455, 4.0), box(0.3, 0.015, 0.22, 0xf2e8cf, 10.05, 0.47, 4.05));
    g.add(cyl(0.045, 0.04, 0.09, 0xffffff, 10.15, 0.49, 4.7, 10));
    // Kreslo
    const ac = new THREE.Group();
    ac.position.set(10.3, 0, 6.6);
    ac.rotation.y = -Math.PI * 0.85;
    ac.add(box(0.85, 0.4, 0.8, 0xb5654a, 0, 0.3, 0), box(0.85, 0.7, 0.18, 0xa0583f, 0, 0.6, -0.35));
    ac.add(box(0.15, 0.5, 0.8, 0xa0583f, -0.42, 0.45, 0), box(0.15, 0.5, 0.8, 0xa0583f, 0.42, 0.45, 0));
    g.add(ac);
    // Döşəmə lampası
    g.add(cyl(0.18, 0.2, 0.04, 0x2b2b2b, 11.55, 0.02, 6.8), cyl(0.02, 0.02, 1.6, 0x2b2b2b, 11.55, 0.82, 6.8, 6));
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.32, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xf2e3c6, side: THREE.DoubleSide, emissive: 0xffd9a0, emissiveIntensity: 0 }));
    shade.position.set(11.55, 1.7, 6.8);
    g.add(shade);
    this.bulbs.push(shade.material);
    this.scene.add(g);
  }

  // ---------- Görüş guşəsi + printer ----------
  buildMeetingArea() {
    const g = new THREE.Group();
    g.add(cyl(0.95, 0.95, 0.05, 0xe9e2d4, -10.0, 0.76, 5.0, 36, { roughness: 0.3 }));
    g.add(cyl(0.06, 0.08, 0.74, 0x3b3f46, -10.0, 0.38, 5.0, 10), cyl(0.4, 0.4, 0.03, 0x3b3f46, -10.0, 0.015, 5.0, 24));
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      const ch = new THREE.Group();
      ch.position.set(-10.0 + Math.cos(a) * 1.25, 0, 5.0 + Math.sin(a) * 1.25);
      ch.rotation.y = -a - Math.PI / 2;
      ch.add(box(0.48, 0.06, 0.48, [0x4caf7a, 0xe0a83a, 0x4a7fd4, 0xd9534f][k], 0, 0.46, 0));
      ch.add(box(0.48, 0.45, 0.06, [0x3f9468, 0xc79232, 0x3f6db8, 0xbd4743][k], 0, 0.72, 0.22));
      for (const [dx, dz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) ch.add(cyl(0.018, 0.018, 0.44, 0x2b2b2b, dx, 0.22, dz, 6));
      g.add(ch);
    }
    // Masada noutbuk və kağızlar
    g.add(box(0.45, 0.02, 0.3, 0x9aa3ab, -10.1, 0.79, 4.8, { metalness: 0.6, roughness: 0.3 }));
    g.add(box(0.21, 0.005, 0.3, 0xffffff, -9.6, 0.79, 5.3));
    // Printer
    g.add(box(0.8, 0.75, 0.6, 0xd6d8db, -11.3, 0.375, 1.0));
    g.add(box(0.7, 0.25, 0.55, 0xeceef0, -11.3, 0.88, 1.0));
    g.add(box(0.05, 0.03, 0.03, 0x4caf7a, -10.92, 0.95, 0.8, { emissive: 0x4caf7a, emissiveIntensity: 2 }));
    g.add(box(0.3, 0.01, 0.42, 0xffffff, -11.1, 1.01, 1.0));
    this.scene.add(g);
  }

  // ---------- Asma lampalar ----------
  buildLamps() {
    const spots = [[0, -5.3, true], [-3.6, -1.4, true], [3.6, -1.4, true], [10.2, 4.4, true], [-10, 5, true], [10.1, -6.6, false]];
    for (const [x, z, light] of spots) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.add(cyl(0.006, 0.006, 0.6, 0x222222, 0, 3.1, 0, 4));
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.3, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xe9dcc4, side: THREE.DoubleSide, roughness: 0.5 }));
      shade.position.y = 2.75;
      g.add(shade);
      const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffd28a, emissiveIntensity: 0.2 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), bulbMat);
      bulb.position.y = 2.6;
      g.add(bulb);
      this.bulbs.push(bulbMat);
      if (light) {
        const l = new THREE.PointLight(0xffcf94, 0, 10, 1.5);
        l.position.y = 2.5;
        g.add(l);
        this.lampLights.push(l);
      }
      this.scene.add(g);
    }
  }

  // ---------- Giriş ----------
  buildEntrance() {
    const g = new THREE.Group();
    g.position.set(8.5, 0, 7.95);
    g.add(box(0.08, 2.2, 0.12, 0x8b6b4a, -0.8, 1.1, 0), box(0.08, 2.2, 0.12, 0x8b6b4a, 0.8, 1.1, 0));
    g.add(box(1.68, 0.1, 0.14, 0x8b6b4a, 0, 2.2, 0));
    const sign = labelPlane('GİRİŞ', { w: 0.9, h: 0.22, bg: '#2a8f5a', fg: '#eafff2', basic: true });
    sign.material.color = new THREE.Color(1.15, 1.15, 1.15);
    sign.position.set(0, 2.42, 0.02);
    g.add(sign);
    const mat_ = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), mat(0x3b3f46, { roughness: 1 }));
    mat_.rotation.x = -Math.PI / 2;
    mat_.position.set(0, 0.008, -0.5);
    g.add(mat_);
    this.scene.add(g);
  }

  // ---------- Bitkilər ----------
  buildPlants() {
    const leafGeo = new THREE.SphereGeometry(0.2, 8, 6);
    leafGeo.scale(0.5, 0.12, 1.4);
    leafGeo.translate(0, 0, 0.24);
    const plant = (x, z, size = 1, kind = 0) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.scale.setScalar(size);
      const potColor = [0xb5654a, 0xe8e4dc, 0x3b3f46][kind % 3];
      g.add(cyl(0.26, 0.2, 0.48, potColor, 0, 0.24, 0, 16));
      g.add(cyl(0.24, 0.24, 0.03, 0x3d2b1f, 0, 0.47, 0, 16));
      const leafMat = mat([0x3f7d3a, 0x4f8a4b, 0x5a9a52][kind % 3], { roughness: 0.6 });
      const n = 14;
      for (let i = 0; i < n; i++) {
        const stem = new THREE.Group();
        stem.position.y = 0.5 + Math.random() * 0.15;
        stem.rotation.y = (i / n) * Math.PI * 2 + Math.random() * 0.4;
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        leaf.castShadow = true;
        leaf.rotation.x = -0.3 - Math.random() * 0.9;
        leaf.position.y = Math.random() * 0.7;
        leaf.scale.setScalar(0.8 + Math.random() * 0.8);
        stem.add(leaf);
        g.add(stem);
      }
      this.scene.add(g);
      return g;
    };
    plant(-11.3, -5.9, 1.2, 0);
    plant(-11.3, 7.2, 1.3, 1);
    plant(7.4, -7.3, 1.1, 2);
    plant(-7.0, -7.3, 1.0, 1);
    plant(11.5, 2.0, 1.25, 0);
    plant(-6.9, 7.2, 0.9, 2);
    plant(11.4, -1.2, 0.9, 1);
    this.plants = true;
  }

  // ---------- Günəş şüasında toz ----------
  buildDust() {
    const n = 260;
    const pos = new Float32Array(n * 3);
    this.dustSeeds = [];
    for (let i = 0; i < n; i++) {
      const z = [-5, -1, 3][i % 3] + rand(-1.4, 1.4);
      pos.set([rand(-11.8, -8.4), rand(0.1, 2.6), z], i * 3);
      this.dustSeeds.push(Math.random() * 10);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dot = canvasTexture(32, 32, (g) => {
      const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    }).texture;
    this.dust = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.05, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffe8c0, opacity: 0.6 }));
    this.scene.add(this.dust);
  }

  // ---------- Gün işığı ----------
  setDaylight(day) {
    if (Math.abs(day - this.lastSkyDay) > 0.01) {
      this.drawSky(day);
      this.lastSkyDay = day;
    }
    const night = 1 - day;
    for (const l of this.lampLights) l.intensity = night * 9 + 0.8;
    for (const b of this.bulbs) b.emissiveIntensity = 0.25 + night * 1.6;
    for (const p of this.sunPatches) p.material.opacity = day * 0.4;
    this.dust.material.opacity = day * 0.7;
    this.skyMat.color.setScalar(0.7 + day * 0.2);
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
    // Toz zərrəcikləri yavaş süzülür
    const p = this.dust.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const s = this.dustSeeds[i];
      let y = p.getY(i) + dt * 0.04 * Math.sin(t * 0.3 + s);
      if (y > 2.7) y = 0.1;
      if (y < 0.05) y = 2.6;
      p.setY(i, y);
      p.setX(i, p.getX(i) + Math.sin(t * 0.2 + s * 3) * dt * 0.02);
    }
    p.needsUpdate = true;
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
    hand((d.getSeconds() / 60) * Math.PI * 2, 100, 3, '#d97757');
    g.fillStyle = '#d97757'; g.beginPath(); g.arc(R, R, 8, 0, Math.PI * 2); g.fill();
    this.clock.texture.needsUpdate = true;
  }

  // ---------- TV: canlı statistika ----------
  drawTV({ team, lastEvent, date }) {
    const g = this.tv.ctx;
    const w = 1024, h = 576;
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#141821'); bg.addColorStop(1, '#1d2433');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8e6e1'; g.font = '600 40px Segoe UI, sans-serif'; g.textBaseline = 'top';
    g.fillText('Komanda paneli', 40, 32);
    g.fillStyle = '#9aa3b5'; g.font = '400 26px Segoe UI, sans-serif';
    const ds = date.toLocaleDateString('az-AZ', { day: 'numeric', month: 'long' }) + ' · ' + date.toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit' });
    g.textAlign = 'right'; g.fillText(ds, w - 40, 40); g.textAlign = 'left';

    const working = team.filter((m) => m.working).length;
    const totalCalls = team.reduce((s, m) => s + (m.id === 'claude' ? 0 : m.calls), 0);
    const tiles = [['İşdə', `${working}/${team.length}`], ['Bu gün çağırış', String(totalCalls)], ['Alət çağırışı', String(team.reduce((s, m) => s + m.tools, 0))]];
    tiles.forEach(([label, val], i) => {
      const x = 40 + i * 320;
      g.fillStyle = 'rgba(255,255,255,.06)'; roundRect(g, x, 100, 300, 110, 14); g.fill();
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

    // Aşağıda son hadisə — "bəgüşə" zolağı
    g.fillStyle = '#d97757'; g.fillRect(0, h - 56, w, 56);
    g.fillStyle = '#1b1b1b'; g.font = '600 24px Segoe UI, sans-serif';
    g.fillText(lastEvent ? '● ' + lastEvent : '● Ofis sakitdir — agentlər dincəlir', 30, h - 42);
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
        const words = m.title.split(' ');
        words.slice(0, 2).forEach((wd, k) => g.fillText(wd, 0, -30 + k * 26));
        if (m.note) { g.font = '400 16px Segoe UI, sans-serif'; g.fillStyle = '#555'; g.fillText(m.note, 0, 30); }
        g.restore(); g.textAlign = 'left';
      });
    });
    this.board.texture.needsUpdate = true;
  }
}
