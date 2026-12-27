/* أُدوات واجهة مشتركة: أيقونات، تنبيهات، نوافذ، توجيه */

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export const money = (n) => `${Number(n || 0).toLocaleString('en-US')} ج.م`;

export function fmtDate(ts, opts = {}) {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  if (isNaN(d)) return '—';
  return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', ...opts });
}
export function fmtDateTime(ts) {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  if (isNaN(d)) return '—';
  return d.toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
export function fmtTime(ts) {
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
}
export function toLocalInput(ts) {
  const d = ts?.toDate ? ts.toDate() : (ts ? new Date(ts) : new Date());
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export function timeAgo(ts) {
  if (!ts) return '';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return 'الآن';
  if (s < 3600) return `قبل ${Math.floor(s / 60)} دقيقة`;
  if (s < 86400) return `قبل ${Math.floor(s / 3600)} ساعة`;
  if (s < 604800) return `قبل ${Math.floor(s / 86400)} يوم`;
  return fmtDate(d);
}
export function countdown(ts) {
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  const diff = d.getTime() - Date.now();
  if (diff <= 0) return { live: true, text: 'بدأت الآن' };
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return { live: false, text: `بعد ${mins} دقيقة` };
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return { live: false, text: `بعد ${hrs} ساعة و${mins % 60} دقيقة` };
  return { live: false, text: `بعد ${Math.floor(hrs / 24)} يوم` };
}

/* ---------------- أيقونات (SVG مضمّنة) ---------------- */
const P = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
export const I = {
  home: P('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>'),
  book: P('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5z"/><path d="M8 3v18"/>'),
  wallet: P('<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/><circle cx="16.5" cy="14.5" r="1.2"/>'),
  user: P('<circle cx="12" cy="8" r="4"/><path d="M4.5 21c1.2-4 4-6 7.5-6s6.3 2 7.5 6"/>'),
  play: P('<path d="M8 5.5v13l11-6.5z"/>'),
  lock: P('<rect x="4.5" y="10" width="15" height="10" rx="2.5"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/>'),
  check: P('<path d="M4.5 12.5 9 17l10.5-10.5"/>'),
  clock: P('<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3.5 2"/>'),
  video: P('<rect x="3" y="6" width="13" height="12" rx="3"/><path d="M16 10.5 21 8v8l-5-2.5z"/>'),
  quiz: P('<path d="M9 9a3 3 0 1 1 4.2 2.7c-.8.4-1.2 1-1.2 1.8v.5"/><circle cx="12" cy="17.5" r="1"/><rect x="3.5" y="3.5" width="17" height="17" rx="4"/>'),
  chart: P('<path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 16v-4"/><path d="M12.5 16V8"/><path d="M17 16v-6"/>'),
  users: P('<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c1-3.5 3.4-5.4 6.5-5.4s5.5 1.9 6.5 5.4"/><path d="M17 5.2a3.2 3.2 0 0 1 0 6.2"/><path d="M18.5 14.6c2 .6 3.3 2.4 4 5.4"/>'),
  tag: P('<path d="M12.6 3.5H20V11l-9 9-8-8z"/><circle cx="16.5" cy="7.5" r="1.2"/>'),
  bell: P('<path d="M18 15.5V10a6 6 0 1 0-12 0v5.5L4 18h16z"/><path d="M9.5 21h5"/>'),
  settings: P('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.5-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10.2 3a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.5l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4z"/>'),
  plus: P('<path d="M12 5v14"/><path d="M5 12h14"/>'),
  edit: P('<path d="M4 20h4L20 8l-4-4L4 16z"/><path d="M14.5 5.5 18.5 9.5"/>'),
  trash: P('<path d="M4 7h16"/><path d="M9.5 7V5h5v2"/><path d="M6.5 7l1 13h9l1-13"/>'),
  logout: P('<path d="M15 4h3.5A2.5 2.5 0 0 1 21 6.5v11A2.5 2.5 0 0 1 18.5 20H15"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h9"/>'),
  search: P('<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21"/>'),
  chevron: P('<path d="M9 5l7 7-7 7"/>'),
  back: P('<path d="M15 5l-7 7 7 7"/>'),
  download: P('<path d="M12 4v10"/><path d="M8 10.5 12 14.5 16 10.5"/><path d="M5 19h14"/>'),
  link: P('<path d="M10.5 13.5a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1"/><path d="M13.5 10.5a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1"/>'),
  card: P('<rect x="2.5" y="5.5" width="19" height="13" rx="3"/><path d="M2.5 10h19"/><path d="M6 14.5h4"/>'),
  gift: P('<rect x="3.5" y="8.5" width="17" height="12" rx="2.5"/><path d="M3.5 13h17"/><path d="M12 8.5V20.5"/><path d="M8.5 8.5a2.5 2.5 0 1 1 3.5-3.5 2.5 2.5 0 1 1 3.5 3.5"/>'),
  shield: P('<path d="M12 3.5 19.5 6v6c0 4.5-3 7.6-7.5 9-4.5-1.4-7.5-4.5-7.5-9V6z"/><path d="M9 12l2 2 4-4"/>'),
  devices: P('<rect x="2.5" y="5" width="13" height="10" rx="2"/><path d="M6 19h7"/><rect x="17" y="9" width="4.5" height="10" rx="1.5"/>'),
  calendar: P('<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17"/><path d="M8 3.5V7"/><path d="M16 3.5V7"/>'),
  close: P('<path d="M6 6l12 12"/><path d="M18 6 6 18"/>'),
  eye: P('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'),
  filter: P('<path d="M4 6h16"/><path d="M7 12h10"/><path d="M10 18h4"/>'),
  flash: P('<path d="M13 2.5 5 13.5h5.5L11 21.5l8-11h-5.5z"/>'),
  atom: P('<circle cx="12" cy="12" r="2.2"/><ellipse cx="12" cy="12" rx="9" ry="4.2"/><ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(120 12 12)"/>'),
  grid: P('<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>'),
};

/* ---------------- تنبيهات ---------------- */
export function toast(msg, type = '') {
  let box = $('#toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 320); }, 3200);
}

/* ---------------- نافذة سفلية ---------------- */
export function sheet({ title = '', body = '', actions = '', onMount } = {}) {
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<div class="modal">
      <div class="modal-head"><h3>${esc(title)}</h3>
        <button class="iconbtn" data-close>${I.close}</button></div>
      <div class="modal-body">${body}</div>
      ${actions ? `<div class="modal-actions" style="margin-top:14px;display:flex;gap:8px">${actions}</div>` : ''}
    </div>`;
  const close = () => back.remove();
  back.addEventListener('click', (e) => { if (e.target === back || e.target.closest('[data-close]')) close(); });
  document.body.appendChild(back);
  if (onMount) onMount(back.querySelector('.modal'), close);
  return { el: back, close };
}

export function confirmSheet(text, { ok = 'تأكيد', danger = false } = {}) {
  return new Promise((resolve) => {
    const { close } = sheet({
      title: 'تأكيد',
      body: `<p class="muted">${esc(text)}</p>`,
      actions: `<button class="btn ghost grow" data-no>إلغاء</button>
                <button class="btn ${danger ? 'danger' : ''} grow" data-yes>${esc(ok)}</button>`,
      onMount(el, close) {
        el.querySelector('[data-no]').onclick = () => { close(); resolve(false); };
        el.querySelector('[data-yes]').onclick = () => { close(); resolve(true); };
      },
    });
  });
}

/* ---------------- توجيه بسيط ---------------- */
export class Router {
  constructor(onRoute) { this.routes = []; this.onRoute = onRoute; }
  add(pattern, handler) {
    const keys = [];
    const rx = new RegExp('^' + pattern.replace(/:[^/]+/g, (m) => { keys.push(m.slice(1)); return '([^/]+)'; }) + '$');
    this.routes.push({ rx, keys, handler });
    return this;
  }
  start() {
    window.addEventListener('hashchange', () => this.resolve());
    this.resolve();
  }
  resolve() {
    const path = (location.hash.replace(/^#/, '') || '/').split('?')[0];
    for (const r of this.routes) {
      const m = path.match(r.rx);
      if (m) {
        const params = {};
        r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
        window.scrollTo(0, 0);
        return this.onRoute(r.handler, params, path);
      }
    }
    location.hash = '#/';
  }
}
export const go = (path) => { location.hash = '#' + path; };

export function setActiveNav(path) {
  $$('[data-nav]').forEach((a) => {
    const target = a.getAttribute('data-nav');
    a.classList.toggle('active', path === target || (target !== '/' && path.startsWith(target)));
  });
}

export function loading(el, text = 'جارٍ التحميل…') {
  el.innerHTML = `<div class="empty"><div class="spinner dark" style="margin:0 auto 12px"></div><p class="small">${esc(text)}</p></div>`;
}
export function emptyState(icon, title, text = '') {
  return `<div class="empty"><div class="ico">${icon}</div><h4>${esc(title)}</h4>${text ? `<p>${esc(text)}</p>` : ''}</div>`;
}
