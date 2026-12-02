// Ofisin planı — bütün modullar (otaq, personaj, pişik, səhnə) eyni ölçülərdən istifadə edir.
// Koordinatlar: x sol→sağ, z arxa divar (−) → giriş (+). Kamera ön tərəfdən baxır.

export const W = 16;          // en (x: −8 … 8)
export const D = 12;          // dərinlik (z: −6 … 6)
export const WALL_H = 3.2;
export const PART_H = 2.6;    // otaq arakəsmələrinin hündürlüyü

export const ROOM_BACK = -D / 2;
export const ROOM_FRONT = -1.6;   // departament otaqlarının ön (şüşə) divarı
export const CORR = -0.8;         // otaqların qarşısındakı dəhliz
export const INNER_Z = -2.85;     // otaq daxilində stulların arxasındakı keçid
export const DESK_Z = -4.5;
export const DOOR = { x: -2.4, z: 6.6 };

// Departamentlər — hər birinin ayrıca şüşə otağı var
export const DEPTS = [
  { id: 'qa', title: 'Keyfiyyət və Təhlükəsizlik', x0: -8, x1: -3, color: 0x4caf7a, members: ['qa-engineer', 'security-reviewer'] },
  { id: 'lead', title: 'Rəhbərlik', x0: -3, x1: 3, color: 0xd97757, members: ['claude'] },
  { id: 'data', title: 'Analitika və Data', x0: 3, x1: 8, color: 0x4a7fd4, members: ['sql-script-reviewer', 'business-analyst'] },
].map((d) => ({ ...d, cx: (d.x0 + d.x1) / 2 }));

// Ümumi masa — tanınmayan (müvəqqəti) agentlər buraya noutbukla oturur
export const GUEST_TABLE = { x: 0, z: 2.2, r: 0.85, seatR: 1.25 };

// Boş vaxt gedilən yerlər. via — dəhlizdən sonra keçilən ara nöqtələr (mebelin içindən keçməmək üçün)
const PS_VIA = (z) => [{ x: -3.9, z: 1.2 }, { x: -5.8, z: 1.2 }, { x: -5.8, z }];
export const SPOTS = [
  { id: 'coffee', x: 6.85, z: 0.85, face: Math.PI / 2, say: '☕ qəhvə hazırlayır', gesture: 'sip' },
  { id: 'chair1', x: 5.75, z: 2.4, face: 1.14, sit: true, say: '☕ kamin yanında kakao içir', gesture: 'sip', via: [{ x: 4.6, z: 2.4 }], stay: [12, 22] },
  { id: 'chair2', x: 5.75, z: 4.0, face: 2.0, sit: true, say: '📖 kamin yanında dincəlir', gesture: 'phone', via: [{ x: 4.6, z: 4.0 }], stay: [12, 22] },
  { id: 'fire', x: 6.85, z: 3.2, face: Math.PI / 2, say: '🔥 əllərini isidir', gesture: 'warm', via: [{ x: 4.6, z: 3.2 }] },
  { id: 'tree', x: 3.55, z: 3.25, face: -0.9, say: '🎄 yolkanı bəzəyir', gesture: 'stretch' },
  { id: 'ps1', x: -5.0, z: 2.55, face: -Math.PI / 2, sit: true, say: '🎮 oyun oynayır', gesture: 'game', via: PS_VIA(2.55), stay: [16, 30] },
  { id: 'ps2', x: -5.0, z: 3.65, face: -Math.PI / 2, sit: true, say: '🎮 revanş istəyir', gesture: 'game', via: PS_VIA(3.65), stay: [16, 30] },
  { id: 'window', x: -7.25, z: 0.4, face: -Math.PI / 2, say: '❄️ qar yağışına baxır' },
];
