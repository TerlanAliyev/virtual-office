// Virtual Ofis — Claude Code agentlərinin 3D ofisi.
// Agentlər boş vaxtı masada oturur, arabir qəhvəyə/salona gedir;
// hook hadisəsi gələndə işə başlayır (monitor yanır, yazır, başı üstündə alət görünür).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

// ---------- Sabitlər ----------
const AISLE_X = 8.5;           // salon sütunu (masalardan azad dəhliz)
const DOOR = { x: 8.5, z: 7.6 };
const WALK_SPEED = 1.5;        // m/san
const WORK_TIMEOUT_S = 15 * 60;  // hadisəsiz bu qədər keçsə — boş sayılır
const HOT_DESK_LEAVE_S = 6 * 60; // müvəqqəti agent boş qalanda bu qədərdən sonra gedir
const POLL_MS = 1000;

const KNOWN = {
  'claude':              { title: 'Claude', role: 'Komanda rəhbəri', color: 0xd97757 },
  'qa-engineer':         { title: 'QA mühəndisi', role: 'Test ssenariləri', color: 0x4caf7a },
  'security-reviewer':   { title: 'Təhlükəsizlik', role: 'Təhlükəsizlik rəyi', color: 0xd9534f },
  'sql-script-reviewer': { title: 'SQL rəyçisi', role: 'SQL skript rəyi', color: 0x4a7fd4 },
  'business-analyst':    { title: 'Biznes analitik', role: 'Tələb təhlili', color: 0x9b6bd6 },
  'Explore':             { title: 'Kəşfiyyatçı', role: 'Kod axtarışı', color: 0x2bb5a8 },
  'Plan':                { title: 'Memar', role: 'İcra planı', color: 0xe0a83a },
  'general-purpose':     { title: 'Ümumi köməkçi', role: 'Çoxaddımlı tapşırıq', color: 0x8d99a6 },
  'claude-code-guide':   { title: 'Bələdçi', role: 'Claude Code sualları', color: 0xc47aa0 },
};
const FALLBACK_COLORS = [0x6fa8dc, 0xf6b26b, 0x93c47d, 0xe06666, 0x8e7cc3, 0x76a5af];

const TOOL_VERB = {
  Read: 'oxuyur', Grep: 'axtarır', Glob: 'fayl axtarır', Edit: 'redaktə edir', Write: 'yazır',
  MultiEdit: 'redaktə edir', NotebookEdit: 'notebook redaktə edir',
  Bash: 'terminalda işləyir', PowerShell: 'terminalda işləyir',
  WebSearch: 'internetdə axtarır', WebFetch: 'səhifə oxuyur', Skill: 'bacarıq işlədir',
  Agent: 'tapşırıq verir', Task: 'tapşırıq verir', ToolSearch: 'alət axtarır',
};

const $ = (s) => document.querySelector(s);
const nowS = () => Date.now() / 1000;
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const fmtTime = (ts) => new Date(ts * 1000).toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const fmtDur = (s) => s < 60 ? `${Math.round(s)} san` : `${Math.floor(s / 60)} dəq ${Math.round(s % 60)} san`;
const rand = (a, b) => a + Math.random() * (b - a);
const info = (id) => KNOWN[id] || { title: id, role: 'Agent', color: FALLBACK_COLORS[[...id].reduce((h, c) => h + c.charCodeAt(0), 0) % FALLBACK_COLORS.length] };

// ---------- Renderer / səhnə ----------
const host = $('#scene');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
host.appendChild(renderer.domElement);

const labels = new CSS2DRenderer();
labels.setSize(innerWidth, innerHeight);
labels.domElement.style.cssText = 'position:fixed;inset:0;pointer-events:none';
host.appendChild(labels.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 200);
camera.position.set(1, 15, 18.5);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(1.2, 0, -0.5);

// Sağ panel (300px) səhnənin bir hissəsini örtür — kadrın mərkəzini sola sürüşdürürük
const PANEL_SHIFT = 160;
function applyViewOffset() {
  camera.setViewOffset(innerWidth, innerHeight, PANEL_SHIFT, 0, innerWidth, innerHeight);
}
applyViewOffset();
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.46;
controls.minDistance = 6;
controls.maxDistance = 40;

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  applyViewOffset();
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  labels.setSize(innerWidth, innerHeight);
});

// İşıqlar — günün real saatına görə dəyişir
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a7f72, 1.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(14, 18, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14, near: 1, far: 60 });
sun.shadow.bias = -0.0005;
scene.add(sun);
const lampLights = [];

// ---------- Köməkçilər ----------
const matCache = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts }));
  return matCache.get(key);
}
function box(w, h, d, color, x, y, z, opts) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, color, x, y, z, seg = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return { texture: t, canvas: c };
}
function html(cls, text) {
  const d = document.createElement('div');
  d.className = cls;
  if (text) d.textContent = text;
  return d;
}

// ---------- Otaq ----------
function buildRoom() {
  // Döşəmə: taxta zolaqlar
  const floorTex = canvasTexture(512, 512, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#b89a78' : '#b0916e';
      g.fillRect(0, i * h / 8, w, h / 8);
      g.fillStyle = 'rgba(0,0,0,.08)';
      g.fillRect(0, i * h / 8, w, 2);
      g.fillRect(((i * 197) % w), i * h / 8, 2, h / 8);
    }
  }).texture;
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(6, 4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 16), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Xalça — rəhbər masasının altında
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.2), mat(0x3d4f63));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.005, -5.2);
  rug.receiveShadow = true;
  scene.add(rug);

  // Divarlar: arxa və sol (ön və sağ açıqdır — kamera görsün)
  scene.add(box(24, 3.2, 0.2, 0xe9e4da, 0, 1.6, -8.1));
  scene.add(box(0.2, 3.2, 16, 0xe3ddd2, -12.1, 1.6, 0));
  scene.add(box(24, 0.12, 0.25, 0x8a7f72, 0, 0.06, -7.95)); // plintus
  scene.add(box(0.25, 0.12, 16, 0x8a7f72, -11.95, 0.06, 0));

  // Sol divarda pəncərələr (rəngi saata görə yenilənir)
  const windowMat = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, emissive: 0x9fd0ff, emissiveIntensity: 0.6 });
  for (const z of [-5, -1, 3]) {
    const frame = box(0.12, 1.7, 2.4, 0x5b5148, -11.98, 1.7, z);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.5), windowMat);
    glass.rotation.y = Math.PI / 2;
    glass.position.set(-11.9, 1.7, z);
    scene.add(frame, glass);
  }
  buildRoom.windowMat = windowMat;

  // Arxa divarda lövhə
  const sign = canvasTexture(1024, 256, (g, w, h) => {
    g.fillStyle = '#2a2d34'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d97757'; g.fillRect(0, h - 10, w, 10);
    g.fillStyle = '#f3efe7'; g.font = '600 96px Segoe UI, sans-serif'; g.textBaseline = 'middle';
    g.fillText('TEIMS · Virtual Ofis', 48, h / 2 - 6);
  }).texture;
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.25), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.6 }));
  signMesh.position.set(-3, 2.2, -7.99);
  scene.add(signMesh);

  // Divar saatı
  const clock = canvasTexture(256, 256, () => {});
  const clockMesh = new THREE.Mesh(new THREE.CircleGeometry(0.45, 40), new THREE.MeshStandardMaterial({ map: clock.texture, roughness: 0.5 }));
  clockMesh.position.set(3.2, 2.3, -7.99);
  scene.add(clockMesh);
  buildRoom.clock = clock;

  // Ağ lövhə
  scene.add(box(2.6, 1.3, 0.06, 0xf7f7f5, 6.2, 1.7, -7.97));
  scene.add(box(2.7, 0.06, 0.14, 0x9a9a9a, 6.2, 1.02, -7.92));

  // Salon (sağ tərəf): qəhvə maşını, su sərinləşdiricisi, kitab rəfi, divan
  scene.add(box(1.4, 0.9, 0.7, 0x6b5a4a, 10.7, 0.45, -6.5));          // tumba
  scene.add(box(0.45, 0.55, 0.4, 0x2b2b2b, 10.7, 1.18, -6.5));        // qəhvə maşını
  scene.add(box(0.12, 0.12, 0.05, 0xd97757, 10.7, 1.3, -6.29, { emissive: 0xd97757, emissiveIntensity: 0.6 }));
  scene.add(cyl(0.05, 0.04, 0.1, 0xffffff, 11.1, 0.95, -6.4));        // fincan

  scene.add(cyl(0.22, 0.22, 1.0, 0xdcdcdc, 10.8, 0.5, -2.5));          // su sərinləşdiricisi
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.45, 16), new THREE.MeshStandardMaterial({ color: 0x7fc4ff, transparent: true, opacity: 0.6, roughness: 0.1 }));
  bottle.position.set(10.8, 1.25, -2.5);
  scene.add(bottle);

  scene.add(box(0.5, 2.0, 1.8, 0x7a6450, 11.4, 1.0, 1.5));             // kitab rəfi
  const bookColors = [0xd9534f, 0x4a7fd4, 0xe0a83a, 0x4caf7a, 0x9b6bd6, 0x2bb5a8];
  for (let s = 0; s < 3; s++) {
    for (let i = 0; i < 7; i++) {
      scene.add(box(0.3, rand(0.3, 0.42), 0.16, bookColors[(s * 7 + i) % 6], 11.2, 0.42 + s * 0.6, 0.8 + i * 0.2));
    }
  }

  scene.add(box(1.0, 0.45, 2.6, 0x4a5d73, 11.2, 0.3, 4.6));             // divan
  scene.add(box(0.3, 0.9, 2.6, 0x41526a, 11.6, 0.6, 4.6));
  scene.add(box(0.9, 0.6, 0.3, 0x41526a, 11.2, 0.45, 3.3));
  scene.add(box(0.9, 0.6, 0.3, 0x41526a, 11.2, 0.45, 5.9));
  scene.add(box(0.7, 0.35, 1.0, 0x6b5a4a, 10.0, 0.18, 4.6));            // jurnal masası

  // Bitkilər
  for (const [x, z] of [[-11.3, -7.3], [-11.3, 7.2], [7.6, -7.3], [11.3, 7.3], [-7.6, -7.3]]) addPlant(x, z);

  // Tavan lampaları (gecə yanır)
  for (const [x, z] of [[-5, -4], [3, -4], [-5, 2], [3, 2]]) {
    const l = new THREE.PointLight(0xffd9a8, 0, 9, 1.6);
    l.position.set(x, 3.0, z);
    scene.add(l);
    lampLights.push(l);
  }
}

function addPlant(x, z) {
  scene.add(cyl(0.25, 0.2, 0.45, 0xb5654a, x, 0.22, z));
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), mat(0x4f8a4b, { flatShading: true }));
  leaves.position.set(x, 0.85, z);
  leaves.castShadow = true;
  scene.add(leaves);
}

// ---------- Masa ----------
function buildDesk(x, z, { wide = false } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const w = wide ? 2.4 : 1.6;
  g.add(box(w, 0.06, 0.8, 0xc9a77c, 0, 0.75, 0));
  for (const sx of [-1, 1]) g.add(box(0.06, 0.72, 0.7, 0x55493e, sx * (w / 2 - 0.08), 0.36, 0));

  const screenMats = [];
  const monitors = wide ? [-0.45, 0.45] : [0];
  for (const mx of monitors) {
    g.add(box(0.08, 0.3, 0.08, 0x333333, mx, 0.93, -0.22));
    g.add(box(0.74, 0.46, 0.04, 0x1d1d1d, mx, 1.28, -0.24));
    const sm = new THREE.MeshStandardMaterial({ color: 0x111418, emissive: 0x2a3a55, emissiveIntensity: 0.25 });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.4), sm);
    screen.position.set(mx, 1.28, -0.215);
    g.add(screen);
    screenMats.push(sm);
  }
  g.add(box(0.5, 0.03, 0.16, 0x2e2e2e, 0, 0.795, 0.12)); // klaviatura
  g.add(cyl(0.05, 0.045, 0.1, 0xf1ede4, w / 2 - 0.25, 0.83, 0.1)); // fincan

  // Stul (masaya baxır, oturacaq +z tərəfdə)
  const chair = new THREE.Group();
  chair.position.set(0, 0, 0.9);
  chair.add(box(0.55, 0.08, 0.55, 0x2f3540, 0, 0.47, 0));
  chair.add(box(0.55, 0.6, 0.08, 0x2f3540, 0, 0.82, 0.27));
  chair.add(cyl(0.04, 0.04, 0.42, 0x777777, 0, 0.22, 0, 8));
  chair.add(cyl(0.28, 0.28, 0.04, 0x444444, 0, 0.03, 0, 12));
  g.add(chair);

  scene.add(g);
  return { group: g, screenMats, seat: new THREE.Vector3(x, 0, z + 0.9), corrZ: null };
}

// ---------- Personaj ----------
class Character {
  constructor(id, desk, { temporary = false } = {}) {
    this.id = id;
    this.info = info(id);
    this.desk = desk;
    this.temporary = temporary;
    this.working = false;
    this.lastActivity = 0;
    this.idleSince = nowS();
    this.mode = 'sit';
    this.path = [];
    this.onArrive = null;
    this.sitAmt = 1;
    this.sitTarget = 1;
    this.phase = Math.random() * 10;
    this.nextWander = nowS() + rand(20, 70);
    this.build();
    this.placeAtSeat();
  }

  build() {
    const color = this.info.color;
    const g = this.root = new THREE.Group();
    const body = this.body = new THREE.Group(); // oturanda aşağı enən hissə
    g.add(body);
    const skin = mat(0xf0c8a0);
    const pants = mat(0x34383f);

    const limb = (len, r, m) => {
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len - 2 * r, 4, 8), m);
      mesh.position.y = -len / 2;
      mesh.castShadow = true;
      pivot.add(mesh);
      return pivot;
    };
    this.legs = [-1, 1].map((s) => {
      const thigh = limb(0.46, 0.09, pants);
      thigh.position.set(s * 0.12, 0.9, 0);
      const shin = limb(0.46, 0.08, pants);
      shin.position.y = -0.46;
      thigh.add(shin);
      body.add(thigh);
      return { thigh, shin };
    });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.42, 4, 12), mat(color));
    torso.position.y = 1.22;
    torso.castShadow = true;
    body.add(torso);
    this.torso = torso;

    this.arms = [-1, 1].map((s) => {
      const arm = limb(0.55, 0.075, mat(color));
      arm.position.set(s * 0.33, 1.5, 0);
      arm.rotation.z = s * 0.12;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), skin);
      hand.position.y = -0.56;
      arm.add(hand);
      body.add(arm);
      return arm;
    });

    const head = this.head = new THREE.Group();
    head.position.y = 1.76;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 16), skin);
    skull.castShadow = true;
    head.add(skull);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.235, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(0x3a2a20));
    hair.rotation.x = -0.25;
    head.add(hair);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), mat(0x1b1b1b));
      eye.position.set(s * 0.08, 0.02, 0.2);
      head.add(eye);
    }
    body.add(head);

    // Rəhbərin fərqi — qulaqlıq
    if (this.id === 'claude') {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.025, 8, 24, Math.PI), mat(0x222222));
      head.add(band);
      for (const s of [-1, 1]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12), mat(0xd97757));
        cup.rotation.z = Math.PI / 2;
        cup.position.set(s * 0.24, 0, 0);
        head.add(cup);
      }
    }

    // Klik üçün görünməz "hitbox"
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.0, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 1.0;
    hit.userData.character = this;
    g.add(hit);
    this.hit = hit;

    // Etiketlər
    this.tagEl = html('tag');
    this.tagEl.innerHTML = `<span class="dot"></span>${this.info.title}`;
    const tag = new CSS2DObject(this.tagEl);
    tag.position.y = 2.25;
    g.add(tag);

    this.bubbleEl = html('bubble hide');
    const bubble = new CSS2DObject(this.bubbleEl);
    bubble.position.y = 2.6;
    g.add(bubble);
    this.bubbleUntil = 0;

    scene.add(g);
  }

  placeAtSeat() {
    this.root.position.copy(this.desk.seat);
    this.root.rotation.y = Math.PI;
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
    if (on && this.mode !== 'sit') this.returnToSeat();
  }

  // --- Yeriş ---
  walk(points, onArrive) {
    this.path = points.map((p) => new THREE.Vector3(p.x, 0, p.z));
    this.onArrive = onArrive;
    this.mode = 'walk';
    this.sitTarget = 0;
  }

  seatChain() {
    const s = this.desk.seat;
    return [{ x: s.x, z: s.z + 0.55 }, { x: s.x, z: this.desk.corrZ }];
  }

  routeTo(target) {
    const chain = this.seatChain();
    return [...chain, { x: AISLE_X, z: this.desk.corrZ }, { x: AISLE_X, z: target.z }, target];
  }

  routeFrom(from) {
    const chain = this.seatChain().reverse();
    const seat = { x: this.desk.seat.x, z: this.desk.seat.z };
    // Hələ salon sütununa çatmayıbsa (öz masasının yanında / dəhlizdədir) — birbaşa geri qayıt
    if (from.x < AISLE_X - 0.3) return [{ x: from.x, z: this.desk.corrZ }, ...chain, seat];
    return [{ x: AISLE_X, z: from.z }, { x: AISLE_X, z: this.desk.corrZ }, ...chain, seat];
  }

  wander() {
    const spots = [
      { x: 9.8 + rand(-0.2, 0.2), z: -6.5 + rand(-0.3, 0.3), face: Math.PI / 2, say: '☕ qəhvə fasiləsi' },
      { x: 10.2 + rand(-0.2, 0.2), z: -2.5 + rand(-0.3, 0.3), face: Math.PI / 2, say: '💧 su içir' },
      { x: 10.6, z: 1.5 + rand(-0.6, 0.6), face: Math.PI / 2, say: '📚 kitablara baxır' },
      { x: 9.4 + rand(-0.2, 0.2), z: 4.6 + rand(-0.8, 0.8), face: Math.PI / 2, say: '🛋️ dincəlir' },
    ];
    const spot = spots[Math.floor(Math.random() * spots.length)];
    this.away = spot;
    this.walk(this.routeTo(spot), () => {
      this.mode = 'stand';
      this.root.rotation.y = spot.face;
      this.say(spot.say, 4);
      this.returnAt = nowS() + rand(6, 14);
    });
  }

  returnToSeat() {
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

  // --- Kadr yeniləməsi ---
  update(dt, t) {
    const now = nowS();

    if (this.working && now - this.lastActivity > WORK_TIMEOUT_S) this.setWorking(false, now);
    if (this.bubbleUntil && now > this.bubbleUntil && !this.working) {
      this.bubbleEl.classList.add('hide');
      this.bubbleUntil = 0;
    }

    if (this.mode === 'sit' && !this.working && !this.leaving && now > this.nextWander) this.wander();
    if (this.mode === 'stand' && (now > this.returnAt || this.working)) this.returnToSeat();

    let moving = false;
    if (this.mode === 'walk' && this.path.length) {
      // Ayağa qalxmamış yerimir
      if (this.sitAmt < 0.1) {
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
            if (this.mode === 'walk') this.mode = 'stand';
            cb?.();
          }
        } else {
          p.addScaledVector(d.normalize(), step);
          const yaw = Math.atan2(d.x, d.z);
          this.root.rotation.y += shortestAngle(this.root.rotation.y, yaw) * Math.min(1, dt * 10);
          moving = true;
        }
      }
    }

    // Duruş: oturmaq ↔ durmaq yumşaq keçidlə
    this.sitAmt += (this.sitTarget - this.sitAmt) * Math.min(1, dt * 5);
    const s = this.sitAmt;
    const swing = moving ? Math.sin(t * 9 + this.phase) * 0.6 : 0;
    this.legs.forEach(({ thigh, shin }, i) => {
      const dir = i ? 1 : -1;
      thigh.rotation.x = THREE.MathUtils.lerp(swing * dir, -Math.PI / 2, s);
      shin.rotation.x = THREE.MathUtils.lerp(moving ? Math.max(0, -swing * dir) * 0.8 : 0, Math.PI / 2, s);
    });
    this.body.position.y = THREE.MathUtils.lerp(moving ? Math.abs(Math.sin(t * 9 + this.phase)) * 0.04 : 0, -0.4, s);

    // Qollar
    this.arms.forEach((arm, i) => {
      const dir = i ? 1 : -1;
      let target;
      if (this.working && this.mode === 'sit') target = -1.15 + Math.sin(t * 18 + i * 1.7) * 0.08; // yazır
      else if (moving) target = -swing * dir * 0.8;
      else if (this.mode === 'stand' && this.away) target = i ? -0.9 : 0; // fincan tutur
      else target = this.mode === 'sit' ? -0.5 : 0;
      arm.rotation.x += (target - arm.rotation.x) * Math.min(1, dt * 8);
    });

    // Baş: boş oturanda ətrafa baxır, işdə ekrana
    const look = this.working ? Math.sin(t * 0.7) * 0.06 : Math.sin(t * 0.35 + this.phase) * 0.45;
    this.head.rotation.y += (look - this.head.rotation.y) * Math.min(1, dt * 3);
    this.head.rotation.x = this.working ? 0.12 : Math.sin(t * 0.5 + this.phase) * 0.05;
    this.torso.scale.y = 1 + Math.sin(t * 2 + this.phase) * 0.015; // nəfəs

    // Monitor
    for (const sm of this.desk.screenMats) {
      const want = this.working ? 1.3 + Math.sin(t * 6) * 0.08 : 0.25;
      sm.emissiveIntensity += (want - sm.emissiveIntensity) * Math.min(1, dt * 4);
      sm.emissive.setHex(this.working ? this.info.color : 0x2a3a55);
    }
  }

  dispose() {
    scene.remove(this.root);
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

// ---------- Ofis tərtibatı ----------
const characters = new Map();
const hotDesks = [];

function layoutOffice(roster) {
  const lead = buildDesk(0, -5.5, { wide: true });
  lead.corrZ = -3.2;
  characters.set('claude', new Character('claude', lead));

  const roles = roster.filter((a) => a.name !== 'claude');
  const n = Math.max(roles.length, 1);
  const span = Math.min(14, (n - 1) * 3.6);
  roles.forEach((a, i) => {
    const x = n === 1 ? 0 : -span / 2 + (span * i) / (n - 1);
    const d = buildDesk(x, -1.5);
    d.corrZ = 1.5;
    const c = new Character(a.name, d);
    c.meta = a;
    characters.set(a.name, c);
  });

  // Müvəqqəti masalar — daxili agentlər (Explore, Plan, ...) üçün
  for (const x of [-5.4, -1.8, 1.8, 5.4]) {
    const d = buildDesk(x, 3.6);
    d.corrZ = 6.2;
    d.occupant = null;
    hotDesks.push(d);
  }
  const hotSign = canvasTexture(512, 96, (g, w, h) => {
    g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#6b5f52'; g.font = '600 44px Segoe UI, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Müvəqqəti masalar', w / 2, h / 2);
  }).texture;
  const hs = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.6), new THREE.MeshBasicMaterial({ map: hotSign, transparent: true }));
  hs.rotation.x = -Math.PI / 2;
  hs.position.set(0, 0.01, 5.7);
  scene.add(hs);
}

// Hadisədəki agent üçün personajı tap və ya müvəqqəti masaya yerləşdir
function characterFor(id, { live }) {
  if (characters.has(id)) return characters.get(id);
  let desk = hotDesks.find((d) => !d.occupant);
  if (!desk) {
    // Hamısı doludursa, ən çox boş qalanı yola sal
    const idle = hotDesks.filter((d) => !d.occupant.working).sort((a, b) => a.occupant.idleSince - b.occupant.idleSince)[0];
    if (!idle) return null;
    removeTemp(idle.occupant);
    desk = idle;
  }
  const c = new Character(id, desk, { temporary: true });
  desk.occupant = c;
  characters.set(id, c);
  if (live) c.arriveFromDoor();
  return c;
}

function removeTemp(c) {
  if (c.desk.occupant === c) c.desk.occupant = null;
  characters.delete(c.id);
  c.dispose();
}

// ---------- Tapşırıq zərfi (Claude → agent) ----------
const envelopes = [];
function sendEnvelope(fromDesk, toDesk, color) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.2), mat(0xfaf6ee, { emissive: color, emissiveIntensity: 0.3 }));
  scene.add(m);
  envelopes.push({ m, a: fromDesk.seat.clone().setY(1.2), b: toDesk.seat.clone().setY(1.2), t: 0 });
}
function updateEnvelopes(dt) {
  for (let i = envelopes.length - 1; i >= 0; i--) {
    const e = envelopes[i];
    e.t += dt / 1.3;
    const k = Math.min(1, e.t);
    e.m.position.lerpVectors(e.a, e.b, k);
    e.m.position.y += Math.sin(k * Math.PI) * 2.2;
    e.m.rotation.y += dt * 6;
    if (k >= 1) { scene.remove(e.m); envelopes.splice(i, 1); }
  }
}

// ---------- Panel: statistika və hadisələr ----------
const stats = new Map(); // agent → { calls, seconds, tools }
const starts = new Map(); // agentId|agent → ts
const today = new Date(); today.setHours(0, 0, 0, 0);
const todayS = today.getTime() / 1000;

function stat(id) {
  if (!stats.has(id)) stats.set(id, { calls: 0, seconds: 0, tools: 0 });
  return stats.get(id);
}

function renderStats() {
  const rows = [...stats.entries()].sort((a, b) => b[1].calls - a[1].calls || b[1].tools - a[1].tools);
  const tbody = $('#stats tbody');
  if (!rows.length) {
    tbody.innerHTML = '<tr><td class="num" style="text-align:left">Hələ fəaliyyət yoxdur</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map(([id, s]) => {
    const i = info(id);
    const right = id === 'claude' ? `${s.tools} alət` : `${s.calls} çağırış · ${fmtDur(s.seconds)}`;
    return `<tr><td><span class="swatch" style="background:${hex(i.color)}"></span>${i.title}</td><td class="num">${right}</td></tr>`;
  }).join('');
}

const feedEl = $('#feed');
function feed(ts, text) {
  feedEl.querySelector('.empty')?.remove();
  const li = document.createElement('li');
  const time = document.createElement('time');
  time.textContent = fmtTime(ts);
  li.append(time, document.createTextNode(text));
  feedEl.prepend(li);
  while (feedEl.children.length > 60) feedEl.lastChild.remove();
}

function activityText(ev) {
  const verb = TOOL_VERB[ev.tool] || ev.tool;
  if (ev.tool === 'Agent' || ev.tool === 'Task') return `${verb} → ${info(ev.target).title}`;
  return ev.target ? `${verb}: ${ev.target}` : verb;
}

// ---------- Hadisələrin emalı ----------
function handle(ev, live) {
  const ts = ev.ts || nowS();
  const counts = ts >= todayS;
  const who = ev.agent || 'claude';

  switch (ev.event) {
    case 'SessionStart':
      if (live) feed(ts, `Yeni sessiya${ev.project ? ': ' + ev.project : ''}`);
      break;
    case 'UserPromptSubmit':
      characters.get('claude')?.setWorking(true, ts);
      if (live) characters.get('claude')?.say('yeni tapşırıq aldı', 4);
      break;
    case 'Stop':
    case 'SessionEnd':
      if (who === 'claude') characters.get('claude')?.setWorking(false, ts);
      break;
    case 'SubagentStart': {
      const c = characterFor(ev.agent, { live });
      starts.set(ev.agentId || ev.agent, ts);
      if (counts) stat(ev.agent).calls++;
      if (c) {
        c.setWorking(true, ts);
        if (live) {
          c.say('işə başladı', 4);
          const lead = characters.get('claude');
          if (lead) sendEnvelope(lead.desk, c.desk, c.info.color);
        }
      }
      feed(ts, `${info(ev.agent).title} işə başladı`);
      break;
    }
    case 'SubagentStop': {
      const key = ev.agentId || ev.agent;
      const started = starts.get(key);
      starts.delete(key);
      const dur = started ? ts - started : 0;
      if (counts && started) stat(ev.agent).seconds += dur;
      const c = characters.get(ev.agent);
      if (c) {
        c.setWorking(false, ts);
        if (live) c.say('✓ bitirdi', 5);
      }
      feed(ts, `${info(ev.agent).title} bitirdi${dur ? ' (' + fmtDur(dur) + ')' : ''}`);
      break;
    }
    case 'PreToolUse': {
      const c = who === 'claude' ? characters.get('claude') : characterFor(who, { live });
      if (counts) stat(who).tools++;
      if (!c) break;
      c.setWorking(true, ts);
      const text = activityText(ev);
      if (live) c.say(text, 6);
      // Rəhbərin hər alət çağırışı lent üçün çoxdur — yalnız tapşırıq verməni yazırıq
      if (who !== 'claude' || ev.tool === 'Agent' || ev.tool === 'Task') feed(ts, `${c.info.title}: ${text}`);
      break;
    }
  }
}

// ---------- Hadisə axını ----------
let offset = -1;
let firstLoad = true;
async function poll() {
  try {
    const r = await fetch(`/api/events?since=${offset}`, { cache: 'no-store' });
    const data = await r.json();
    const live = !firstLoad;
    for (const ev of data.events) handle(ev, live);
    if (data.events.length || firstLoad) renderStats();
    offset = data.offset;
    if (firstLoad) {
      // Tarixçədən qalmış, çoxdan boş olan müvəqqəti agentləri gəzdirmədən yığışdır
      for (const c of [...characters.values()]) {
        if (c.temporary && !c.working && nowS() - c.idleSince > HOT_DESK_LEAVE_S) removeTemp(c);
      }
    }
    firstLoad = false;
    setConn(true);
  } catch {
    setConn(false);
  }
  setTimeout(poll, POLL_MS);
}
function setConn(ok) {
  const el = $('#conn');
  el.className = 'conn ' + (ok ? 'on' : 'off');
  el.textContent = ok ? 'canlı' : 'server cavab vermir';
}

// ---------- Saat və gün işığı ----------
function updateDaylight() {
  const d = new Date();
  const h = d.getHours() + d.getMinutes() / 60;
  $('#clock').textContent = d.toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit' });

  // 0 = gecə, 1 = gündüz; 6-8 səhər, 18-20 axşam keçidləri
  const day = THREE.MathUtils.clamp(Math.min((h - 6) / 2, (20 - h) / 2), 0, 1);
  const skyDay = new THREE.Color(0xdfe8ef), skyNight = new THREE.Color(0x141a26);
  scene.background = skyNight.clone().lerp(skyDay, day);
  sun.intensity = 0.25 + day * 2.0;
  sun.color.set(day < 1 && day > 0 ? 0xffc89a : 0xffffff);
  hemi.intensity = 0.35 + day * 0.65;
  for (const l of lampLights) l.intensity = (1 - day) * 18;
  const wm = buildRoom.windowMat;
  wm.emissive.set(day > 0.5 ? 0x9fd0ff : 0x1c2a4a);
  wm.emissiveIntensity = 0.25 + day * 0.5;

  // Divar saatı
  const { canvas, texture } = buildRoom.clock;
  const g = canvas.getContext('2d');
  const R = 128;
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = '#fbfaf7'; g.beginPath(); g.arc(R, R, 124, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#2a2d34'; g.lineWidth = 8; g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.fillStyle = '#2a2d34';
    g.fillRect(R + Math.sin(a) * 100 - 3, R - Math.cos(a) * 100 - 3, 6, 6);
  }
  const hand = (a, len, w, c) => {
    g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round';
    g.beginPath(); g.moveTo(R, R); g.lineTo(R + Math.sin(a) * len, R - Math.cos(a) * len); g.stroke();
  };
  hand(((h % 12) / 12) * Math.PI * 2, 60, 10, '#2a2d34');
  hand((d.getMinutes() / 60) * Math.PI * 2, 90, 6, '#2a2d34');
  hand((d.getSeconds() / 60) * Math.PI * 2, 96, 2, '#d97757');
  texture.needsUpdate = true;
}

// ---------- Klik: personaj kartı ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downAt = null;
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return; // sürüşdürmə idi
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects([...characters.values()].map((c) => c.hit));
  if (hits.length) showCard(hits[0].object.userData.character);
});
$('#card-close').onclick = () => { $('#card').hidden = true; };

function showCard(c) {
  const s = stats.get(c.id) || { calls: 0, seconds: 0, tools: 0 };
  const body = $('#card-body');
  body.innerHTML = '';
  const h3 = document.createElement('h3');
  h3.innerHTML = `<span class="swatch" style="background:${hex(c.info.color)}"></span>`;
  h3.append(c.info.title);
  const sub = html('sub', `${c.id}${c.meta?.model ? ' · ' + c.meta.model : ''} · ${c.working ? 'işləyir' : c.away ? 'fasilədədir' : 'masasında'}`);
  const desc = document.createElement('p');
  desc.textContent = c.meta?.description || c.info.role;
  const st = document.createElement('p');
  st.textContent = c.id === 'claude' ? `Bu gün: ${s.tools} alət çağırışı` : `Bu gün: ${s.calls} çağırış · ${fmtDur(s.seconds)} · ${s.tools} alət`;
  body.append(h3, sub, desc, st);
  $('#card').hidden = false;
}

// ---------- Başlanğıc ----------
async function init() {
  buildRoom();
  let roster = [];
  try {
    roster = (await (await fetch('/api/roster', { cache: 'no-store' })).json()).agents;
  } catch { /* server yoxdursa yalnız Claude oturur */ }
  layoutOffice(roster);
  updateDaylight();
  setInterval(updateDaylight, 1000);
  feedEl.innerHTML = '<li class="empty">Hələ hadisə yoxdur — agentlər dincəlir</li>';
  poll();

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = clock.elapsedTime;
    const now = nowS();
    for (const c of [...characters.values()]) {
      c.update(dt, t);
      // Müvəqqəti agent uzun müddət boşdursa, qapıdan çıxıb gedir
      if (c.temporary && !c.working && !c.leaving && c.mode === 'sit' && now - c.idleSince > HOT_DESK_LEAVE_S) {
        c.leave(() => removeTemp(c));
      }
    }
    updateEnvelopes(dt);
    controls.update();
    renderer.render(scene, camera);
    labels.render(scene, camera);
  });
}

init();
