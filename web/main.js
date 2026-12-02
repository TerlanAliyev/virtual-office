// Virtual Ofis — Claude Code agentlərinin 3D ofisi (orkestrasiya: səhnə, hadisələr, UI, kamera)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Room } from './js/room.js';
import { buildDesk, drawScreen } from './js/desk.js';
import { Character } from './js/character.js';
import { Effects } from './js/effects.js';
import { Cat } from './js/pet.js';
import { Cozy } from './js/cozy.js';
import { DEPTS, DESK_Z, INNER_Z, ROOM_FRONT, CORR } from './js/layout.js';
import { nowS, hex } from './js/util.js';

// ---------- Sabitlər ----------
const GUEST_LEAVE_S = 6 * 60;
const POLL_MS = 1000;
const PANEL_SHIFT = 160;
const HOME = { pos: new THREE.Vector3(-0.6, 11.2, 14.2), target: new THREE.Vector3(-0.5, 0, 0.4) };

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
const info = (id) => KNOWN[id] || { title: id, role: 'Agent', color: FALLBACK_COLORS[[...id].reduce((h, c) => h + c.charCodeAt(0), 0) % FALLBACK_COLORS.length] };

const TOOL_VERB = {
  Read: 'oxuyur', Grep: 'axtarır', Glob: 'fayl axtarır', Edit: 'redaktə edir', Write: 'yazır',
  MultiEdit: 'redaktə edir', NotebookEdit: 'notebook redaktə edir',
  Bash: 'terminalda işləyir', PowerShell: 'terminalda işləyir',
  WebSearch: 'internetdə axtarır', WebFetch: 'səhifə oxuyur', Skill: 'bacarıq işlədir',
  Agent: 'tapşırıq verir', Task: 'tapşırıq verir', ToolSearch: 'alət axtarır',
};

const $ = (s) => document.querySelector(s);
const fmtTime = (ts) => new Date(ts * 1000).toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const fmtDur = (s) => s < 60 ? `${Math.round(s)} san` : `${Math.floor(s / 60)} dəq ${Math.round(s % 60)} san`;

// ---------- Renderer ----------
const host = $('#scene');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
host.appendChild(renderer.domElement);

const labels = new CSS2DRenderer();
labels.setSize(innerWidth, innerHeight);
labels.domElement.style.cssText = 'position:fixed;inset:0;pointer-events:none';
host.appendChild(labels.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 200);
camera.position.set(26, 32, 42);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(HOME.target);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 3;
controls.maxDistance = 30;
controls.autoRotateSpeed = 0.45;

function applyViewOffset() {
  camera.setViewOffset(innerWidth, innerHeight, innerWidth > 900 ? PANEL_SHIFT : 0, 0, innerWidth, innerHeight);
}
applyViewOffset();

// Post-processing: bloom (monitorlar, neon, LED-lər parlayır)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.42, 0.45, 0.96);
composer.addPass(bloom);
composer.addPass(new OutputPass());
let fxOn = localStorage.getItem('office.fx') !== 'off';

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  applyViewOffset();
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  labels.setSize(innerWidth, innerHeight);
});

// İşıqlar — ofis həmişə gecədir: zəif isti ümumi işıq + yuxarıdan kölgə salan yumşaq işıq;
// əsas əhval-ruhiyyəni lampalar, kamin, yolka və girlandlar verir
scene.background = new THREE.Color(0x0b0e16);
scene.environmentIntensity = 0.1;
renderer.toneMappingExposure = 1.0;
const hemi = new THREE.HemisphereLight(0xffe2c0, 0x3a2a20, 0.38);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd9b0, 0.32);
sun.position.set(3, 16, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 9, bottom: -9, near: 1, far: 40 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
sun.shadow.radius = 4;
scene.add(sun);

// ---------- Dünya ----------
const room = new Room(scene);
const cozy = new Cozy(scene, room);
const effects = new Effects(scene);
effects.addSteam(room.steamSource);
const cat = new Cat(scene);
const guestSeats = cozy.guestSeats;

const characters = new Map();
const allDesks = [];

function makeDesk(x, z, opts, dept) {
  const d = buildDesk(scene, x, z, opts);
  d.lampMat.emissiveIntensity = 1.6; // gecədir — stolüstü lampalar yanır
  // Oturacaqdan otaq qapısına, oradan dəhlizə
  d.exit = [{ x: d.seat.x, z: INNER_Z }, { x: dept.cx, z: INNER_Z }, { x: dept.cx, z: ROOM_FRONT }, { x: dept.cx, z: CORR }];
  allDesks.push(d);
  return d;
}

function deskXs(dept, n) {
  if (dept.id === 'lead') return [-0.8];
  if (n <= 1) return [dept.cx];
  if (n === 2) return [dept.cx - 1.25, dept.cx + 1.25];
  return [dept.cx - 1.6, dept.cx, dept.cx + 1.6];
}

// Departamentlərə bölgü: məlum agentlər öz otağına, digər rol agentləri ən boş otağa (maks. 3),
// yer qalmasa ümumi masaya
function layoutOffice(roster) {
  const members = new Map(DEPTS.map((d) => [d.id, []]));
  const names = ['claude', ...roster.map((a) => a.name).filter((n) => n !== 'claude')];
  const overflow = [];
  for (const name of names) {
    const dept = DEPTS.find((d) => d.members.includes(name));
    if (dept) { members.get(dept.id).push(name); continue; }
    const free = DEPTS.filter((d) => d.id !== 'lead' && members.get(d.id).length < 3)
      .sort((a, b) => members.get(a.id).length - members.get(b.id).length)[0];
    if (free) members.get(free.id).push(name); else overflow.push(name);
  }
  for (const dept of DEPTS) {
    const ids = members.get(dept.id);
    const xs = deskXs(dept, ids.length);
    ids.forEach((id, i) => {
      const inf = info(id);
      const d = makeDesk(xs[i], DESK_Z, { wide: id === 'claude', title: id === 'claude' ? 'Claude · rəhbər' : inf.title, color: inf.color, id }, dept);
      const c = new Character(scene, id, inf, d, { effects });
      c.meta = id === 'claude'
        ? { description: 'Əsas sessiya: tapşırığı alır, kodu yazır, rol agentlərinə iş paylayır.' }
        : roster.find((a) => a.name === id) || {};
      characters.set(id, c);
      if (id === 'claude') effects.addSteam(new THREE.Vector3(d.seat.x + 1.08, 0.9, DESK_Z + 0.18)); // rəhbərin fincanı
    });
  }
  for (const name of overflow) {
    const seat = guestSeats.find((g) => !g.occupant);
    if (!seat) break;
    const c = new Character(scene, name, info(name), seat, { effects });
    c.meta = roster.find((a) => a.name === name) || {};
    seat.occupant = c;
    seat.group.visible = true;
    characters.set(name, c);
  }
}

// Tanınmayan agent (məs. Explore, Plan) gələndə ümumi masada noutbukla oturur
function characterFor(id, { live }) {
  if (characters.has(id)) return characters.get(id);
  let seat = guestSeats.find((d) => !d.occupant);
  if (!seat) {
    const idle = guestSeats
      .filter((d) => d.occupant.temporary && !d.occupant.working)
      .sort((a, b) => a.occupant.idleSince - b.occupant.idleSince)[0];
    if (!idle) return null;
    removeTemp(idle.occupant);
    seat = idle;
  }
  const c = new Character(scene, id, info(id), seat, { temporary: true, effects });
  seat.occupant = c;
  seat.group.visible = true;
  characters.set(id, c);
  if (live) c.arriveFromDoor();
  renderTeam();
  return c;
}

function removeTemp(c) {
  if (c.desk.occupant === c) { c.desk.occupant = null; c.desk.group.visible = false; }
  characters.delete(c.id);
  c.dispose();
  renderTeam();
}

// ---------- Statistika, lent, komanda ----------
const stats = new Map();
const starts = new Map();
const done = [];
let lastEventText = '';
const today = new Date(); today.setHours(0, 0, 0, 0);
const todayS = today.getTime() / 1000;

function stat(id) {
  if (!stats.has(id)) stats.set(id, { calls: 0, seconds: 0, tools: 0 });
  return stats.get(id);
}

function teamSnapshot() {
  return [...characters.values()].map((c) => {
    const s = stats.get(c.id) || { calls: 0, seconds: 0, tools: 0 };
    return { id: c.id, title: c.info.title, color: c.info.color, working: c.working, away: !!c.away, ...s };
  });
}

function renderStats() {
  const rows = [...stats.entries()].sort((a, b) => b[1].calls - a[1].calls || b[1].tools - a[1].tools);
  const tbody = $('#stats tbody');
  if (!rows.length) { tbody.innerHTML = '<tr><td class="muted">Hələ fəaliyyət yoxdur</td></tr>'; return; }
  tbody.innerHTML = rows.map(([id, s]) => {
    const i = info(id);
    const right = id === 'claude' ? `${s.tools} alət` : `${s.calls} çağırış · ${fmtDur(s.seconds)}`;
    return `<tr><td><span class="swatch" style="background:${hex(i.color)}"></span>${i.title}</td><td class="num">${right}</td></tr>`;
  }).join('');
}

function renderTeam() {
  const ul = $('#team');
  ul.innerHTML = '';
  [...characters.values()].forEach((c, idx) => {
    const li = document.createElement('li');
    const state = c.working ? 'işləyir' : c.away ? 'fasilədə' : c.mode === 'walk' ? 'yoldadır' : 'masasında';
    li.className = c.working ? 'working' : '';
    li.innerHTML = `<span class="key">${idx + 1}</span><span class="swatch" style="background:${hex(c.info.color)}"></span><span class="name"></span><span class="state">${state}</span>`;
    li.querySelector('.name').textContent = c.info.title;
    li.onclick = () => { focusOn(c); showCard(c); };
    ul.appendChild(li);
  });
}

const feedEl = $('#feed');
function feed(ts, text, color) {
  feedEl.querySelector('.empty')?.remove();
  const li = document.createElement('li');
  if (color !== undefined) li.style.setProperty('--c', hex(color));
  const time = document.createElement('time');
  time.textContent = fmtTime(ts);
  li.append(time, document.createTextNode(text));
  feedEl.prepend(li);
  while (feedEl.children.length > 60) feedEl.lastChild.remove();
  lastEventText = text;
}

function activityText(ev) {
  const verb = TOOL_VERB[ev.tool] || ev.tool;
  if (ev.tool === 'Agent' || ev.tool === 'Task') return `${verb} → ${info(ev.target).title}`;
  return ev.target ? `${verb}: ${ev.target}` : verb;
}

// ---------- Hadisələr ----------
function handle(ev, live) {
  const ts = ev.ts || nowS();
  const counts = ts >= todayS;
  const who = ev.agent || 'claude';
  const lead = characters.get('claude');

  switch (ev.event) {
    case 'SessionStart':
      if (live) feed(ts, `Yeni sessiya${ev.project ? ': ' + ev.project : ''}`);
      break;
    case 'UserPromptSubmit':
      lead?.setWorking(true, ts);
      if (live) lead?.say('📩 yeni tapşırıq', 4);
      break;
    case 'Stop':
    case 'SessionEnd':
      if (who === 'claude') {
        if (live && lead?.working) lead.say('✓ hazırdır', 4);
        lead?.setWorking(false, ts);
      }
      break;
    case 'SubagentStart': {
      const c = characterFor(ev.agent, { live });
      starts.set(ev.agentId || ev.agent, ts);
      if (counts) stat(ev.agent).calls++;
      if (c) {
        c.setWorking(true, ts);
        if (live) {
          c.say('🚀 işə başladı', 4);
          if (lead) effects.envelope(lead.desk.seat, c.desk.seat, c.info.color);
        }
      }
      feed(ts, `${info(ev.agent).title} işə başladı`, info(ev.agent).color);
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
        if (live) { c.say('✓ bitirdi', 5); c.celebrate(); }
      }
      done.unshift({ title: info(ev.agent).title, color: info(ev.agent).color, note: fmtTime(ts).slice(0, 5) });
      done.length = Math.min(done.length, 8);
      feed(ts, `${info(ev.agent).title} bitirdi${dur ? ' (' + fmtDur(dur) + ')' : ''}`, info(ev.agent).color);
      break;
    }
    case 'PreToolUse': {
      const c = who === 'claude' ? lead : characterFor(who, { live });
      if (counts) stat(who).tools++;
      if (!c) break;
      c.setWorking(true, ts);
      const text = activityText(ev);
      if (live) c.say(text, 6);
      if (who !== 'claude' || ev.tool === 'Agent' || ev.tool === 'Task') feed(ts, `${c.info.title}: ${text}`, c.info.color);
      else lastEventText = `${c.info.title}: ${text}`;
      break;
    }
  }
}

let offset = -1;
let firstLoad = true;
async function poll() {
  try {
    const r = await fetch(`/api/events?since=${offset}`, { cache: 'no-store' });
    const data = await r.json();
    const live = !firstLoad;
    for (const ev of data.events) handle(ev, live);
    if (data.events.length || firstLoad) { renderStats(); renderTeam(); }
    offset = data.offset;
    if (firstLoad) {
      for (const c of [...characters.values()]) {
        if (c.temporary && !c.working && nowS() - c.idleSince > GUEST_LEAVE_S) removeTemp(c);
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

// ---------- Saat ----------
function updateClock() {
  const d = new Date();
  $('#clock').textContent = d.toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit' });
  room.drawClock(d);
}

// ---------- Kamera: giriş uçuşu, fokus, kino ----------
let tween = null;
function flyTo(pos, target, seconds = 1.2) {
  tween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos.clone(), t1: target.clone(), k: 0, dur: seconds };
}
function focusOn(c) {
  const p = c.root.position.clone();
  const target = p.clone().setY(1.1);
  const back = c.mode === 'sit' ? 1 : -1; // oturanda arxadan-yuxarıdan, masanı da görək
  flyTo(new THREE.Vector3(p.x + 2.2, 3.6, p.z + 3.4 * back), target, 1.1);
  controls.autoRotate = false;
  setCinema(false);
}
function overview() { flyTo(HOME.pos, HOME.target, 1.3); setCinema(false); }
function setCinema(on) {
  controls.autoRotate = on;
  $('#btn-cinema').classList.toggle('active', on);
}
function updateTween(dt) {
  if (!tween) return;
  tween.k = Math.min(1, tween.k + dt / tween.dur);
  const e = 1 - Math.pow(1 - tween.k, 3);
  camera.position.lerpVectors(tween.p0, tween.p1, e);
  controls.target.lerpVectors(tween.t0, tween.t1, e);
  if (tween.k >= 1) tween = null;
}

$('#btn-overview').onclick = overview;
$('#btn-cinema').onclick = () => setCinema(!controls.autoRotate);
$('#btn-fx').onclick = () => {
  fxOn = !fxOn;
  localStorage.setItem('office.fx', fxOn ? 'on' : 'off');
  $('#btn-fx').classList.toggle('active', fxOn);
};
$('#btn-fx').classList.toggle('active', fxOn);
addEventListener('keydown', (e) => {
  if (e.target.closest('input,textarea')) return;
  if (e.key === '0' || e.key === 'Escape') { overview(); $('#card').hidden = true; }
  else if (e.key === 'k' || e.key === 'K') setCinema(!controls.autoRotate);
  else if (/^[1-9]$/.test(e.key)) {
    const c = [...characters.values()][+e.key - 1];
    if (c) { focusOn(c); showCard(c); }
  }
});

// ---------- Klik: kart / sığallamaq ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downAt = null;
function pickAt(e) {
  // setViewOffset sürüşməni proyeksiya matrisinə özü daxil edir — ekran NDC-si birbaşa düzgündür
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const targets = [...[...characters.values()].map((c) => c.hit), cat.hit];
  return raycaster.intersectObjects(targets)[0]?.object.userData;
}
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;
  const hit = pickAt(e);
  if (hit?.character) showCard(hit.character);
  else if (hit?.pet) { hit.pet.pet(); showCatCard(); }
});
renderer.domElement.addEventListener('dblclick', (e) => {
  const hit = pickAt(e);
  if (hit?.character) focusOn(hit.character);
  else if (hit?.pet) flyTo(cat.root.position.clone().add(new THREE.Vector3(1.4, 1.6, 2)), cat.root.position.clone().setY(0.3));
});
$('#card-close').onclick = () => { $('#card').hidden = true; };

function showCard(c) {
  const s = stats.get(c.id) || { calls: 0, seconds: 0, tools: 0 };
  const body = $('#card-body');
  body.innerHTML = '';
  const h3 = document.createElement('h3');
  h3.innerHTML = `<span class="swatch" style="background:${hex(c.info.color)}"></span>`;
  h3.append(c.info.title);
  const state = c.working ? 'işləyir' : c.away ? 'fasilədədir' : 'masasında';
  const sub = document.createElement('div');
  sub.className = 'sub';
  sub.textContent = `${c.id}${c.meta?.model ? ' · ' + c.meta.model : ''} · ${state}`;
  const desc = document.createElement('p');
  desc.textContent = c.meta?.description || c.info.role;
  const st = document.createElement('div');
  st.className = 'kpis';
  const kpi = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  st.innerHTML = c.id === 'claude'
    ? kpi(s.tools, 'alət çağırışı')
    : kpi(s.calls, 'çağırış') + kpi(fmtDur(s.seconds), 'iş vaxtı') + kpi(s.tools, 'alət');
  body.append(h3, sub, desc, st);
  $('#card').hidden = false;
}

function showCatCard() {
  const body = $('#card-body');
  body.innerHTML = '<h3><span class="swatch" style="background:#e08a3c"></span>Pələng</h3><div class="sub">ofis pişiyi · ' + cat.status + '</div><p>Heç bir commit etmir, amma komandanın əhvalına cavabdehdir. Ən çox kaminin qarşısındakı xəz xalçada, bir də isti server şkafının yanında yatmağı sevir.</p>';
  $('#card').hidden = false;
}

// ---------- TV, lövhə, ekranlar ----------
let boardSig = '';
function refreshBoards() {
  const team = teamSnapshot();
  room.drawTV({ team, lastEvent: lastEventText, date: new Date() });
  const sig = team.map((m) => m.id + m.working).join() + done.map((d) => d.title + d.note).join();
  if (sig !== boardSig) { room.drawBoard({ team, done }); boardSig = sig; }
}

let screenAcc = 0;
function updateScreens(dt) {
  screenAcc += dt;
  if (screenAcc < 0.1) return;
  for (const c of characters.values()) {
    for (const s of c.desk.screens) drawScreen(s, { working: c.working, color: c.info.color, title: c.info.title, dt: screenAcc });
  }
  screenAcc = 0;
}

// ---------- Başlanğıc ----------
async function init() {
  let roster = [];
  try {
    roster = (await (await fetch('/api/roster', { cache: 'no-store' })).json()).agents;
  } catch { /* server yoxdursa yalnız Claude oturur */ }
  layoutOffice(roster);
  const qs = new URLSearchParams(location.search);
  updateClock();
  setInterval(updateClock, 1000);
  setInterval(() => { refreshBoards(); renderTeamStates(); }, 1000);
  feedEl.innerHTML = '<li class="empty">Hələ hadisə yoxdur — agentlər dincəlir</li>';
  refreshBoards();
  renderTeam();
  poll();

  // Giriş uçuşu
  flyTo(HOME.pos, HOME.target, 2.6);
  requestAnimationFrame(() => $('#loading').classList.add('done'));
  if (qs.get('demo') === '1') startDemo();
  if (qs.get('wander') === '1') for (const c of characters.values()) c.nextWander = nowS() + 1 + Math.random() * 3; // test: tez gəzintiyə çıxsınlar
  if (qs.get('cam') === 'home') flyTo(HOME.pos, HOME.target, 0.01);
  if (qs.get('cam') === 'close') flyTo(new THREE.Vector3(3, 4.2, 3.6), new THREE.Vector3(-0.5, 0.9, -3), 0.01);
  if (qs.get('cam') === 'cozy') flyTo(new THREE.Vector3(0.5, 3.6, 7.5), new THREE.Vector3(4.5, 1.0, 3.0), 0.01);
  if (qs.get('cam') === 'game') flyTo(new THREE.Vector3(-2.2, 3.4, 6.2), new THREE.Vector3(-6.2, 1.0, 3.0), 0.01);

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = clock.elapsedTime;
    const now = nowS();
    let busy = false;
    for (const c of [...characters.values()]) {
      c.update(dt, t);
      busy ||= c.working;
      if (c.temporary && !c.working && !c.leaving && c.mode === 'sit' && now - c.idleSince > GUEST_LEAVE_S) {
        c.leave(() => removeTemp(c));
      }
    }
    const players = [...characters.values()].filter((c) => c.gesture === 'game').map((c) => c.info.color);
    cat.update(dt, t, effects, true);
    room.update(dt, t, busy);
    cozy.update(dt, t, players);
    effects.update(dt);
    updateScreens(dt);
    updateTween(dt);
    controls.update();
    room.updateWallVisibility(camera);
    if (fxOn) composer.render(); else renderer.render(scene, camera);
    labels.render(scene, camera);
  });
}

// ---------- Demo rejimi (?demo=1): saxta hadisələrlə ofisi "iş başında" göstərir ----------
const DEMO_FILES = ['domain.md', 'ExamService.cs', 'ImportKursants.cs', 'nginx.conf', 'grading.sql', 'App.tsx', 'Exam.Behavior.cs'];
const DEMO_TOOLS = ['Read', 'Grep', 'Read', 'Glob', 'Bash', 'Read'];
function startDemo() {
  const roles = () => [...characters.keys()].filter((id) => id !== 'claude');
  const push = (ev) => handle({ ts: nowS(), agentId: ev.agent + '-demo', ...ev }, true);
  const tick = () => {
    const ids = roles();
    const free = ids.filter((id) => !characters.get(id).working);
    if (free.length && Math.random() < 0.6) {
      const id = free[(Math.random() * free.length) | 0];
      push({ event: 'PreToolUse', agent: 'claude', tool: 'Agent', target: id });
      push({ event: 'SubagentStart', agent: id });
      setTimeout(() => push({ event: 'SubagentStop', agent: id }), 9000 + Math.random() * 12000);
    }
    for (const id of ids) {
      if (characters.get(id)?.working) push({ event: 'PreToolUse', agent: id, tool: DEMO_TOOLS[(Math.random() * DEMO_TOOLS.length) | 0], target: DEMO_FILES[(Math.random() * DEMO_FILES.length) | 0] });
    }
    renderStats(); renderTeam();
    setTimeout(tick, 2500);
  };
  push({ event: 'UserPromptSubmit', agent: 'claude' });
  tick();
}

// Komanda siyahısında yalnız status mətnini yenilə (DOM-u hər saniyə yenidən qurmadan)
function renderTeamStates() {
  const items = $('#team').children;
  [...characters.values()].forEach((c, i) => {
    const li = items[i];
    if (!li) return;
    const state = c.working ? 'işləyir' : c.away ? 'fasilədə' : c.mode === 'walk' ? 'yoldadır' : 'masasında';
    li.className = c.working ? 'working' : '';
    li.querySelector('.state').textContent = state;
  });
}

init();
