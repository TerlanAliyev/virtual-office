// İş masası: monitor(lar) canlı kətan ekranı ilə, stul, ad lövhəsi, stolüstü lampa, rola uyğun əşyalar
import * as THREE from 'three';
import { mat, box, cyl, sphere, canvasTexture, labelPlane, hex } from './util.js';

const CODE_COLORS = ['#c792ea', '#82aaff', '#c3e88d', '#ffcb6b', '#f78c6c', '#89ddff', '#eeffff'];

export function buildDesk(scene, x, z, { wide = false, title = '', color = 0x888888, id = '' } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const w = wide ? 2.6 : 1.7;

  // Masa: taxta üst, metal ayaqlar, arxa panel
  g.add(box(w, 0.06, 0.85, 0xc9a77c, 0, 0.75, 0, { roughness: 0.45 }));
  g.add(box(w - 0.02, 0.012, 0.83, 0xb38f63, 0, 0.716, 0));
  for (const sx of [-1, 1]) {
    g.add(box(0.05, 0.72, 0.05, 0x3b3f46, sx * (w / 2 - 0.1), 0.36, -0.35, { metalness: 0.6, roughness: 0.35 }));
    g.add(box(0.05, 0.72, 0.05, 0x3b3f46, sx * (w / 2 - 0.1), 0.36, 0.35, { metalness: 0.6, roughness: 0.35 }));
  }
  g.add(box(w - 0.2, 0.4, 0.03, 0x55493e, 0, 0.5, -0.38));
  // Tumba
  g.add(box(0.42, 0.62, 0.7, 0x6b5a4a, -w / 2 + 0.32, 0.33, 0));
  for (let k = 0; k < 3; k++) g.add(box(0.18, 0.02, 0.02, 0xbbbbbb, -w / 2 + 0.32, 0.18 + k * 0.2, 0.36));

  // Monitorlar — hər birinin öz kətanı
  const screens = [];
  const monitorXs = wide ? [-0.52, 0.52] : [0];
  for (const mx of monitorXs) {
    const tilt = wide ? (mx < 0 ? 0.18 : -0.18) : 0;
    const mon = new THREE.Group();
    mon.position.set(mx, 0, -0.22);
    mon.rotation.y = tilt;
    mon.add(cyl(0.12, 0.14, 0.02, 0x2b2b2b, 0, 0.79, 0, 20));
    mon.add(box(0.05, 0.36, 0.05, 0x2b2b2b, 0, 0.97, -0.02));
    mon.add(box(0.8, 0.5, 0.045, 0x15171a, 0, 1.3, 0, { metalness: 0.4, roughness: 0.4 }));
    const c = canvasTexture(320, 192);
    const sm = new THREE.MeshBasicMaterial({ map: c.texture, color: new THREE.Color(0.6, 0.6, 0.6) });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.44), sm);
    screen.position.set(0, 1.3, 0.024);
    mon.add(screen);
    g.add(mon);
    screens.push({ ...c, mat: sm, lines: makeCodeLines(), scroll: Math.random() * 100, logo: { x: Math.random() * 200, y: Math.random() * 100, vx: 22, vy: 16 } });
  }

  // Klaviatura, siçan, fincan
  const kb = box(0.5, 0.025, 0.17, 0x2e2e2e, 0, 0.79, 0.14);
  g.add(kb);
  for (let r = 0; r < 3; r++) g.add(box(0.46, 0.006, 0.035, 0x4a4a4a, 0, 0.805, 0.09 + r * 0.045));
  g.add(box(0.06, 0.025, 0.1, 0x2e2e2e, 0.36, 0.79, 0.15));
  g.add(cyl(0.045, 0.04, 0.1, 0xf1ede4, w / 2 - 0.22, 0.83, 0.18, 14));
  g.add(cyl(0.035, 0.035, 0.01, 0x4a2c17, w / 2 - 0.22, 0.875, 0.18, 14));

  // Stolüstü lampa (gecə yanır)
  const lx = w / 2 - 0.2;
  g.add(cyl(0.08, 0.09, 0.02, 0x2b2b2b, lx, 0.79, -0.25, 16));
  const arm1 = box(0.02, 0.42, 0.02, 0x2b2b2b, lx, 0.99, -0.27);
  arm1.rotation.x = 0.25;
  g.add(arm1);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.14, 16, 1, true), new THREE.MeshStandardMaterial({ color: hex(color), side: THREE.DoubleSide, roughness: 0.4 }));
  head.position.set(lx, 1.18, -0.16);
  head.rotation.x = 0.6;
  g.add(head);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffd28a, emissiveIntensity: 0.2 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), lampMat);
  bulb.position.set(lx, 1.14, -0.12);
  g.add(bulb);

  // Ad lövhəsi
  if (title) {
    const plate = labelPlane(title, { w: 0.5, h: 0.12, px: 320, bg: '#2a2d34', fg: '#f3efe7' });
    plate.position.set(-0.25, 0.83, 0.34);
    plate.rotation.x = -0.5;
    g.add(plate);
    g.add(box(0.52, 0.04, 0.06, 0x2a2d34, -0.25, 0.79, 0.35));
  }

  addRoleProps(g, id, w);

  // Stul: oturacaq, söykənəcək, dirsəklik, 5 təkərli ayaq
  const chair = new THREE.Group();
  chair.position.set(0, 0, 0.92);
  const seatColor = id === 'claude' ? 0x6b2f22 : 0x2f3540;
  chair.add(box(0.56, 0.09, 0.54, seatColor, 0, 0.48, 0, { roughness: 0.6 }));
  chair.add(box(0.52, 0.66, 0.08, seatColor, 0, 0.88, 0.27, { roughness: 0.6 }));
  if (id === 'claude') chair.add(box(0.44, 0.2, 0.08, seatColor, 0, 1.3, 0.28));
  for (const s of [-1, 1]) chair.add(box(0.05, 0.05, 0.36, 0x222222, s * 0.3, 0.66, 0.02), box(0.04, 0.18, 0.04, 0x222222, s * 0.3, 0.57, 0.1));
  chair.add(cyl(0.035, 0.035, 0.38, 0x888888, 0, 0.25, 0, 8, { metalness: 0.8, roughness: 0.3 }));
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const leg = box(0.3, 0.03, 0.04, 0x2b2b2b, Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15);
    leg.rotation.y = -a;
    chair.add(leg, sphere(0.03, 0x111111, Math.cos(a) * 0.3, 0.03, Math.sin(a) * 0.3, 6));
  }
  g.add(chair);

  scene.add(g);
  const seat = new THREE.Vector3(x, 0, z + 0.92);
  return {
    group: g, screens, seat, corrZ: null, lampMat, chair,
    monitorPos: new THREE.Vector3(x, 1.65, z - 0.2),
  };
}

function addRoleProps(g, id, w) {
  const left = -w / 2 + 0.3;
  switch (id) {
    case 'claude': {
      // Sukkulent, noutbuk, kubok
      g.add(cyl(0.07, 0.06, 0.09, 0xe8e4dc, left + 0.1, 0.83, 0.25, 12));
      for (let k = 0; k < 6; k++) {
        const s = sphere(0.035, 0x6a994e, left + 0.1 + Math.cos(k) * 0.035, 0.9, 0.25 + Math.sin(k) * 0.035, 8);
        s.scale.set(1, 1.6, 1);
        g.add(s);
      }
      g.add(cyl(0.05, 0.035, 0.09, 0xd9b26f, left + 0.35, 0.86, -0.25, 12, { metalness: 0.8, roughness: 0.25 }));
      g.add(cyl(0.03, 0.03, 0.07, 0xd9b26f, left + 0.35, 0.8, -0.25, 12, { metalness: 0.8, roughness: 0.25 }));
      break;
    }
    case 'qa-engineer': {
      // Uğur böcəyi (bug!) + yoxlama siyahısı
      const bug = sphere(0.07, 0xd9534f, left + 0.15, 0.79, 0.2, 14);
      bug.scale.set(1, 0.6, 1.2);
      g.add(bug, sphere(0.04, 0x1b1b1b, left + 0.15, 0.81, 0.29, 10));
      for (const [dx, dz] of [[-0.03, 0.18], [0.035, 0.22], [0, 0.14]]) g.add(sphere(0.012, 0x1b1b1b, left + 0.15 + dx, 0.83, dz, 6));
      g.add(box(0.22, 0.01, 0.3, 0x8b6b4a, left + 0.45, 0.785, 0.15));
      g.add(box(0.19, 0.005, 0.26, 0xffffff, left + 0.45, 0.792, 0.16));
      for (let k = 0; k < 4; k++) g.add(box(0.03, 0.006, 0.03, 0x4caf7a, left + 0.38, 0.797, 0.07 + k * 0.055), box(0.1, 0.006, 0.01, 0x999999, left + 0.48, 0.797, 0.07 + k * 0.055));
      break;
    }
    case 'security-reviewer': {
      // Asma qıfıl + qalxan
      g.add(box(0.12, 0.1, 0.05, 0xd9b26f, left + 0.15, 0.83, 0.2, { metalness: 0.8, roughness: 0.25 }));
      const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 8, 16, Math.PI), mat(0xbbbbbb, { metalness: 0.9, roughness: 0.2 }));
      shackle.position.set(left + 0.15, 0.88, 0.2);
      g.add(shackle);
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.06, 0.02, 6), mat(0x2a3f66, { metalness: 0.5 }));
      shield.position.set(left + 0.42, 0.9, -0.2);
      shield.rotation.x = Math.PI / 2;
      g.add(shield, box(0.02, 0.12, 0.02, 0x2b2b2b, left + 0.42, 0.8, -0.22));
      break;
    }
    case 'sql-script-reviewer': {
      // Verilənlər bazası "yığını" + rezin ördək
      for (let k = 0; k < 3; k++) g.add(cyl(0.08, 0.08, 0.05, 0x4a7fd4, left + 0.15, 0.8 + k * 0.06, 0.2, 18, { roughness: 0.3 }));
      g.add(cyl(0.081, 0.081, 0.006, 0x9cc0ff, left + 0.15, 0.83, 0.2, 18), cyl(0.081, 0.081, 0.006, 0x9cc0ff, left + 0.15, 0.89, 0.2, 18));
      const duck = sphere(0.06, 0xffd23f, left + 0.45, 0.82, 0.22, 12);
      duck.scale.set(1, 0.8, 1.2);
      g.add(duck, sphere(0.04, 0xffd23f, left + 0.45, 0.89, 0.27, 10));
      const beak = box(0.03, 0.015, 0.04, 0xff8c1a, left + 0.45, 0.885, 0.315);
      g.add(beak);
      break;
    }
    case 'business-analyst': {
      // Rəngli stikerlər, bloknot, qələm
      const cols = [0xfff3a3, 0xffd1dc, 0xc9f2d0, 0xcfe6ff];
      cols.forEach((c, k) => {
        const n = box(0.08, 0.08, 0.004, c, (k < 2 ? -0.45 : 0.45), 1.15 + (k % 2) * 0.1, -0.19);
        n.rotation.z = (k - 1.5) * 0.12;
        g.add(n);
      });
      g.add(box(0.2, 0.015, 0.27, 0x9b6bd6, left + 0.25, 0.79, 0.15));
      g.add(box(0.18, 0.005, 0.25, 0xfafafa, left + 0.26, 0.8, 0.15));
      const pen = cyl(0.008, 0.008, 0.15, 0x2b2b2b, left + 0.42, 0.79, 0.15, 6);
      pen.rotation.z = Math.PI / 2;
      pen.rotation.y = 0.5;
      g.add(pen);
      break;
    }
    default: {
      // Müvəqqəti masa: noutbuk
      g.add(box(0.36, 0.015, 0.25, 0x9aa3ab, left + 0.25, 0.79, 0.15, { metalness: 0.6, roughness: 0.3 }));
    }
  }
}

// ---------- Ekran kətanı ----------
export function makeCodeLines() {
  return Array.from({ length: 40 }, () => ({
    indent: Math.floor(Math.random() * 4),
    segs: Array.from({ length: 1 + Math.floor(Math.random() * 4) }, () => [20 + Math.random() * 60, CODE_COLORS[(Math.random() * CODE_COLORS.length) | 0]]),
  }));
}

export function drawScreen(s, { working, color, title, dt }) {
  const g = s.ctx;
  const W = 320, H = 192;
  if (working) {
    g.fillStyle = '#0f1420'; g.fillRect(0, 0, W, H);
    // Başlıq zolağı
    g.fillStyle = '#1b2233'; g.fillRect(0, 0, W, 18);
    g.fillStyle = hex(color); g.fillRect(8, 6, 40, 6);
    for (const [k, c] of [[0, '#ff5f57'], [1, '#febc2e'], [2, '#28c840']]) { g.fillStyle = c; g.beginPath(); g.arc(W - 40 + k * 12, 9, 3.5, 0, Math.PI * 2); g.fill(); }
    // Sürüşən kod
    s.scroll += dt * 26;
    const lh = 11;
    const first = Math.floor(s.scroll / lh);
    const off = s.scroll % lh;
    for (let i = 0; i < 16; i++) {
      const line = s.lines[(first + i) % s.lines.length];
      let x = 26 + line.indent * 14;
      const y = 24 + i * lh - off;
      g.fillStyle = '#3a4560'; g.font = '8px monospace'; g.fillText(String((first + i) % 999).padStart(3, ' '), 4, y + 7);
      for (const [len, c] of line.segs) { g.fillStyle = c; g.fillRect(x, y + 1, len, 5); x += len + 6; }
    }
    // Kursor
    if ((performance.now() / 500 | 0) % 2) { g.fillStyle = '#ffffff'; g.fillRect(26, H - 16, 6, 9); }
    s.mat.color.setScalar(1.55);
  } else {
    // Ekran qoruyucusu: yavaş üzən agent loqosu
    const grad = g.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#10151f'); grad.addColorStop(1, '#1a2130');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    const L = s.logo;
    L.x += L.vx * dt; L.y += L.vy * dt;
    if (L.x < 0 || L.x > W - 120) L.vx *= -1;
    if (L.y < 0 || L.y > H - 40) L.vy *= -1;
    g.fillStyle = hex(color); g.globalAlpha = 0.85;
    g.beginPath(); g.arc(L.x + 14, L.y + 18, 11, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
    g.fillStyle = '#c9cfdb'; g.font = '600 15px Segoe UI, sans-serif'; g.textBaseline = 'middle';
    g.fillText(title.split(' ')[0], L.x + 32, L.y + 19);
    s.mat.color.setScalar(0.55);
  }
  s.texture.needsUpdate = true;
}
