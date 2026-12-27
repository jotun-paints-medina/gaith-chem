/* إعدادات الهوية — كل ما يخص العلامة في مكان واحد */
export const BRAND = {
  name: 'أ/ غيث',
  subject: 'الكيمياء',
  fullName: 'أ/ غيث — الكيمياء',
  tagline: 'منصة الكيمياء للثانوية العامة',
  logoLetter: 'غ',
  logoUrl: '', // رابط شعار إن وُجد، وإلا يُستخدم الحرف
  supportPhone: '', // واتساب الدعم إن أردت
  colors: {
    brand: '#0b5fff',
    brandDark: '#063fb0',
    brandSoft: '#e9f1ff',
    accent: '#00b8d9',
  },
  // المرحلة: ثانوي فقط
  grades: [
    { id: 'g1', name: 'الصف الأول الثانوي', short: 'أولى ثانوي' },
    { id: 'g2', name: 'الصف الثاني الثانوي', short: 'تانية ثانوي' },
    { id: 'g3', name: 'الصف الثالث الثانوي', short: 'تالتة ثانوي' },
  ],
};

export function applyBrand(doc = {}) {
  const b = { ...BRAND, ...(doc.brand || {}) };
  const c = { ...BRAND.colors, ...((doc.brand || {}).colors || {}) };
  const root = document.documentElement;
  root.style.setProperty('--brand', c.brand);
  root.style.setProperty('--brand-dark', c.brandDark);
  root.style.setProperty('--brand-soft', c.brandSoft);
  root.style.setProperty('--accent', c.accent);
  root.style.setProperty('--brand-softer', mix(c.brandSoft, '#ffffff', 0.6));
  document.title = `${b.name} — ${b.subject}`;
  document.querySelectorAll('[data-brand-name]').forEach((n) => (n.textContent = b.name));
  document.querySelectorAll('[data-brand-subject]').forEach((n) => (n.textContent = b.subject));
  document.querySelectorAll('[data-brand-tagline]').forEach((n) => (n.textContent = b.tagline));
  document.querySelectorAll('[data-brand-letter]').forEach((n) => (n.textContent = b.logoLetter || 'غ'));
  document.querySelectorAll('[data-brand-logo]').forEach((n) => {
    if (b.logoUrl) { n.innerHTML = `<img src="${b.logoUrl}" alt="">`; n.style.background = '#fff'; }
  });
  return b;
}

function mix(a, b, t) {
  const pa = hex(a), pb = hex(b);
  const out = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${out.join(',')})`;
}
function hex(h) {
  h = (h || '#000').replace('#', '');
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
}

export function gradeName(id, docGrades) {
  const list = (docGrades && docGrades.length ? docGrades : BRAND.grades);
  const g = list.find((x) => x.id === id);
  return g ? g.name : '—';
}
