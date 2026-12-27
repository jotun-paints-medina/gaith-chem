/* تطبيق الطالب */
import {
  auth, onAuthStateChanged, signOut, signInWithPhoneNumber, RecaptchaVerifier, doc, getDoc, setDoc, serverTimestamp,
} from './firebase.js';
import { BRAND, applyBrand, gradeName } from './config.js';
import { $, esc, money, fmtDate, fmtDateTime, countdown, toast, sheet, confirmSheet, Router, go, setActiveNav, I, loading, emptyState, toLocalInput } from './ui.js';
import * as DB from './db.js';

const app = $('#app');
let cfg = {};
let me = null;          // مستند الطالب
let myUid = null;
let isAdmin = false;
const DEVICE_KEY = 'gaith.device';

/* ================= التهيئة ================= */
(async function boot() {
  try { cfg = await DB.getAppConfig(); } catch (e) { console.warn(e); }
  applyBrand(cfg);
  onAuthStateChanged(auth, async (user) => {
    if (!user) { myUid = null; me = null; renderAuth(); return; }
    myUid = user.uid;
    if (!user.phoneNumber) { await signOut(auth); renderAuth(); return; }
    me = await DB.getUser(user.uid);
    isAdmin = await DB.isAdminUid(user.uid).catch(() => false);
    if (!me) { renderOnboarding(user.phoneNumber); return; }
    if (me.blocked) { renderBlocked(); return; }
    if (!(await deviceAllowed(me))) { renderDeviceBlocked(); return; }
    renderShell();
    router.start();
  });
})();

function deviceId() {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) { id = 'd_' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem(DEVICE_KEY, id); }
  return id;
}
async function deviceAllowed(user) {
  const limit = Number(cfg?.settings?.deviceLimit || 1);
  const list = user.devices || [];
  const id = deviceId();
  if (list.some((d) => d.id === id)) {
    const upd = list.map((d) => (d.id === id ? { ...d, at: Date.now(), ua: navigator.userAgent.slice(0, 120) } : d));
    DB.updateUser(user.id, { devices: upd }).catch(() => {});
    return true;
  }
  if (list.length >= limit) return false;
  await DB.updateUser(user.id, { devices: [...list, { id, ua: navigator.userAgent.slice(0, 120), at: Date.now() }] });
  return true;
}

/* ================= الدخول ================= */
function renderAuth(step = 'phone') {
  app.className = 'app nonav';
  app.innerHTML = `
  <div class="auth-wrap">
    <div class="auth-logo">
      <div class="mark" data-brand-letter>غ</div>
      <h1><span data-brand-name>${esc(BRAND.name)}</span></h1>
      <p><span data-brand-tagline>${esc(BRAND.tagline)}</span></p>
    </div>
    ${step === 'phone' ? `
      <div class="card">
        <div class="field">
          <label>رقم الموبايل</label>
          <input class="input ltr" id="phone" inputmode="numeric" placeholder="01xxxxxxxxx" maxlength="11">
          <div class="help">هيوصلك كود تحقق برسالة SMS</div>
        </div>
        <button class="btn block" id="send">إرسال الكود</button>
      </div>` : `
      <div class="card">
        <p class="small muted center" style="margin-bottom:10px">الكود اتبعت على <b dir="ltr">${esc(step)}</b></p>
        <div class="otp-inputs" id="otp">${[0, 1, 2, 3, 4, 5].map((i) => `<input inputmode="numeric" maxlength="1" data-i="${i}">`).join('')}</div>
        <button class="btn block" id="verify">تأكيد الدخول</button>
        <button class="btn ghost block" id="back" style="margin-top:8px">تغيير الرقم</button>
      </div>`}
    <p class="tiny muted center" style="margin-top:18px">بالدخول أنت توافق على شروط الاستخدام</p>
    <div id="recaptcha"></div>
  </div>`;
  applyBrand(cfg);
  if (step === 'phone') {
    $('#send').onclick = async () => {
      const v = ($('#phone').value || '').trim().replace(/\D/g, '');
      if (!/^01\d{9}$/.test(v)) return toast('اكتب رقم موبايل صحيح (01…)', 'err');
      const phone = '+20' + v.slice(1);
      $('#send').disabled = true; $('#send').innerHTML = '<span class="spinner"></span>';
      try {
        if (window.__rc) { try { window.__rc.clear(); } catch (e) {} window.__rc = null; }
        window.__rc = new RecaptchaVerifier(auth, 'recaptcha', { size: 'invisible' });
        const conf = await signInWithPhoneNumber(auth, phone, window.__rc);
        window.__conf = conf;
        renderAuth(phone);
      } catch (e) {
        toast(prettyAuthError(e), 'err');
        if (window.__rc) { try { window.__rc.clear(); } catch (err) {} window.__rc = null; }
        $('#send').disabled = false; $('#send').textContent = 'إرسال الكود';
      }
    };
  } else {
    const inputs = Array.from(document.querySelectorAll('#otp input'));
    inputs[0].focus();
    inputs.forEach((inp, i) => {
      inp.oninput = () => { if (inp.value && i < 5) inputs[i + 1].focus(); };
      inp.onkeydown = (e) => { if (e.key === 'Backspace' && !inp.value && i > 0) inputs[i - 1].focus(); };
    });
    $('#verify').onclick = async () => {
      const code = inputs.map((i) => i.value).join('');
      if (code.length !== 6) return toast('اكتب الكود كامل', 'err');
      $('#verify').disabled = true; $('#verify').innerHTML = '<span class="spinner"></span>';
      try { await window.__conf.confirm(code); }
      catch (e) { toast(prettyAuthError(e), 'err'); $('#verify').disabled = false; $('#verify').textContent = 'تأكيد الدخول'; }
    };
    $('#back').onclick = () => renderAuth('phone');
  }
}

function prettyAuthError(e) {
  const c = e?.code || '';
  if (c.includes('invalid-phone')) return 'رقم الموبايل غير صحيح';
  if (c.includes('too-many-requests')) return 'محاولات كثيرة، جرّب بعد شوية';
  if (c.includes('invalid-verification-code')) return 'الكود غير صحيح';
  if (c.includes('quota-exceeded')) return 'تم استهلاك عدد الرسائل المسموح اليوم، جرّب بكرة';
  if (c.includes('captcha')) return 'تحقق الأمان فشل، حدّث الصفحة وجرّب تاني';
  return e?.message || 'حصل خطأ، جرّب تاني';
}

/* ================= إكمال البيانات ================= */
function renderOnboarding(phone) {
  app.className = 'app nonav';
  const grades = cfg?.grades?.length ? cfg.grades : BRAND.grades;
  app.innerHTML = `
  <div class="auth-wrap">
    <div class="auth-logo"><div class="mark" data-brand-letter>غ</div><h1>أهلاً بيك</h1>
      <p>خطوة واحدة ونبدأ</p></div>
    <div class="card">
      <div class="field"><label>اسمك</label><input class="input" id="name" placeholder="الاسم بالكامل"></div>
      <div class="field"><label>الصف الدراسي</label>
        <select class="select" id="grade">${grades.map((g) => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select>
        <div class="help">اختار صفك صح — هتشوف كورسات صفك بس، ومش هينفع تغيّره لوحدك.</div>
      </div>
      <button class="btn block" id="save">دخول</button>
    </div>
  </div>`;
  applyBrand(cfg);
  $('#save').onclick = async () => {
    const name = $('#name').value.trim();
    if (name.length < 3) return toast('اكتب اسمك', 'err');
    $('#save').disabled = true;
    await DB.createUser(myUid, { phone, name, gradeId: $('#grade').value, devices: [{ id: deviceId(), ua: navigator.userAgent.slice(0, 120), at: Date.now() }] });
    location.reload();
  };
}

function renderBlocked() {
  app.className = 'app nonav';
  app.innerHTML = `<div class="auth-wrap"><div class="card center">
    ${emptyState(I.lock, 'حسابك موقوف', 'تواصل مع المدرس لمراجعة حسابك.')}
    <button class="btn ghost block" id="out">تسجيل خروج</button></div></div>`;
  $('#out').onclick = () => signOut(auth);
}
function renderDeviceBlocked() {
  app.className = 'app nonav';
  app.innerHTML = `<div class="auth-wrap"><div class="card center">
    ${emptyState(I.devices, 'الحد الأقصى للأجهزة', 'حسابك مسجّل على جهاز تاني. اطلب من المدرس إعادة ضبط الأجهزة لو غيّرت الموبايل.')}
    <button class="btn ghost block" id="out">تسجيل خروج</button></div></div>`;
  $('#out').onclick = () => signOut(auth);
}

/* ================= الهيكل ================= */
function renderShell() {
  app.className = 'app';
  app.innerHTML = `
  <header class="topbar">
    <div class="brand">
      <div class="brand-mark" data-brand-letter>غ</div>
      <div class="brand-text">
        <div class="brand-name" data-brand-name>${esc(BRAND.name)}</div>
        <div class="brand-sub" data-brand-subject>${esc(BRAND.subject)}</div>
      </div>
    </div>
    <div class="spacer"></div>
    <a class="wallet-chip" href="#/wallet">${I.wallet} <span id="walletVal">${money(me?.wallet)}</span></a>
  </header>
  <main id="view"></main>
  <nav class="bottomnav">
    <a href="#/" data-nav="/">${I.home}<span>الرئيسية</span></a>
    <a href="#/courses" data-nav="/courses">${I.book}<span>الكورسات</span></a>
    <a href="#/wallet" data-nav="/wallet">${I.wallet}<span>المحفظة</span></a>
    <a href="#/profile" data-nav="/profile">${I.user}<span>حسابي</span></a>
  </nav>`;
  applyBrand(cfg);
}

const view = () => $('#view');
let router;

function startRouter() {
  router = new Router(async (handler, params, path) => {
    setActiveNav(path);
    try { await handler(params); } catch (e) { console.error(e); view().innerHTML = emptyState(I.close, 'حصل خطأ', e.message || ''); }
  });
  router.add('/', pageHome)
    .add('/courses', pageCourses)
    .add('/course/:id', pageCourse)
    .add('/lesson/:courseId/:lessonId', pageLesson)
    .add('/quiz/:id', pageQuiz)
    .add('/wallet', pageWallet)
    .add('/profile', pageProfile);
  router.start();
}
// إعادة تعريف renderShell لتشغيل الراوتر
const _renderShell = renderShell;
renderShell = function () {
  _renderShell();
  if (!router) startRouter(); else router.resolve();
  refreshMe();
};
async function refreshMe() {
  me = await DB.getUser(myUid);
  const w = $('#walletVal'); if (w) w.textContent = money(me?.wallet);
}

/* ================= الرئيسية ================= */
async function pageHome() {
  loading(view());
  const [courses, banners, anns, sessions, enrs] = await Promise.all([
    DB.listCourses(me.gradeId), DB.listBanners().catch(() => []), DB.listAnnouncements(me.gradeId).catch(() => []),
    DB.listSessions().catch(() => []), DB.listEnrollments(myUid).catch(() => []),
  ]);
  const mine = enrs.map((e) => e.courseId);
  const myCourses = courses.filter((c) => mine.includes(c.id));
  const nextSessions = sessions.filter((s) => mine.includes(s.courseId) && (s.startsAt?.seconds * 1000 || 0) > Date.now() - 3600e3).slice(0, 3);
  view().innerHTML = `
  <div class="page">
    <div class="hero">
      <h1>أهلاً ${esc(me.name.split(' ')[0])} 👋</h1>
      <p>${esc(gradeName(me.gradeId, cfg.grades))} — كمّل من حيث ما وقفت</p>
      <div class="hero-actions">
        <a class="btn sm" href="#/courses">الكورسات</a>
        <a class="btn ghost sm" href="#/wallet">شحن المحفظة</a>
      </div>
    </div>
    ${banners.length ? `<div class="banners" style="margin-top:14px">${banners.map((b) => `
      <div class="banner">${b.imageUrl ? `<img src="${esc(b.imageUrl)}" alt="">` : ''}${b.title ? `<div class="cap">${esc(b.title)}</div>` : ''}</div>`).join('')}</div>` : ''}

    ${nextSessions.length ? `<div class="section-title">حصص مباشرة قادمة</div>${nextSessions.map(sessionCard).join('')}` : ''}

    <div class="section-title">كورساتي <a href="#/courses">الكل</a></div>
    ${myCourses.length ? myCourses.map(courseCard).join('') : `<div class="card">${emptyState(I.book, 'مشترك في كورس لحد الآن', 'اختار كورس من صفحة الكورسات وابدأ.')}</div>`}

    ${anns.length ? `<div class="section-title">إعلانات</div>${anns.slice(0, 3).map((a) => `
      <div class="card"><div class="row between"><b>${esc(a.title)}</b><span class="tiny muted">${fmtDate(a.createdAt)}</span></div>
      <p class="small muted" style="margin-top:6px">${esc(a.body)}</p></div>`).join('')}` : ''}
  </div>`;
}

function courseCard(c) {
  return `<div class="course-card" onclick="location.hash='#/course/${c.id}'">
    <div class="course-thumb">${c.imageUrl ? `<img src="${esc(c.imageUrl)}" alt="">` : esc((c.title || 'ك').slice(0, 1))}</div>
    <div class="grow">
      <div class="course-title">${esc(c.title)}</div>
      <div class="course-meta">${c.lessonsCount ? `<span>${c.lessonsCount} درس</span>` : ''}${c.price ? `<span class="price-tag">${money(c.price)}</span>` : '<span class="badge ok">مجاني</span>'}</div>
    </div>
    <span class="muted">${I.chevron}</span>
  </div>`;
}

function sessionCard(s) {
  const cd = countdown(s.startsAt);
  return `<div class="card tight">
    <div class="row between">
      <div class="grow">
        <div class="bold">${esc(s.title)}</div>
        <div class="tiny muted">${fmtDateTime(s.startsAt)}</div>
      </div>
      <a class="btn sm ${cd.live ? 'ok' : 'soft'}" href="${esc(s.zoomUrl || '#')}" target="_blank" rel="noopener">${cd.live ? 'ادخل الحصة' : 'الرابط'}</a>
    </div>
    <div class="tiny ${cd.live ? 'bold' : 'muted'}" style="margin-top:6px">${cd.text}</div>
  </div>`;
}

/* ================= الكورسات ================= */
async function pageCourses() {
  loading(view());
  const [courses, enrs] = await Promise.all([DB.listCourses(me.gradeId), DB.listEnrollments(myUid)]);
  const mine = enrs.map((e) => e.courseId);
  view().innerHTML = `<div class="page">
    <div class="section-title">كورسات ${esc(gradeName(me.gradeId, cfg.grades))}</div>
    ${courses.length ? courses.filter((c) => c.published !== false).map((c) => {
      const owned = mine.includes(c.id);
      return `<div class="course-card" onclick="location.hash='#/course/${c.id}'">
        <div class="course-thumb">${c.imageUrl ? `<img src="${esc(c.imageUrl)}" alt="">` : esc((c.title || 'ك').slice(0, 1))}</div>
        <div class="grow">
          <div class="course-title">${esc(c.title)}</div>
          <div class="course-meta">${c.price ? `<span class="price-tag">${money(c.price)}</span>` : '<span class="badge ok">مجاني</span>'}
          ${owned ? '<span class="badge">مشترك</span>' : `<span class="badge gray">${I.lock}</span>`}</div>
        </div>
      </div>`;
    }).join('') : `<div class="card">${emptyState(I.book, 'لا توجد كورسات بعد', 'المدرس هينشر الكورسات قريبًا.')}</div>`}
  </div>`;
}

/* ================= صفحة الكورس ================= */
async function pageCourse({ id }) {
  loading(view());
  const course = await DB.getCourse(id);
  if (!course) { view().innerHTML = `<div class="page">${emptyState(I.close, 'الكورس غير موجود')}</div>`; return; }
  const owned = await DB.isEnrolled(myUid, id);
  const [lessons, quizzes, sessions] = await Promise.all([
    owned ? DB.listLessons(id) : Promise.resolve([]),
    DB.listQuizzes(id).catch(() => []),
    DB.listSessions(id).catch(() => []),
  ]);
  view().innerHTML = `<div class="page">
    <button class="btn ghost sm" onclick="history.back()" style="margin-bottom:12px">${I.back} رجوع</button>
    <div class="hero" style="padding:18px">
      <h1 style="font-size:19px">${esc(course.title)}</h1>
      <p>${esc(course.description || '')}</p>
    </div>
    ${!owned ? `<div class="card" style="margin-top:14px">
      <div class="row between"><b>سعر الكورس</b><b class="price-tag">${course.price ? money(course.price) : 'مجاني'}</b></div>
      <p class="small muted" style="margin:8px 0 12px">رصيدك الحالي: ${money(me.wallet)}</p>
      <button class="btn block" id="buy">${course.price ? 'اشترك من المحفظة' : 'اشترك مجانًا'}</button>
      ${course.price && me.wallet < course.price ? `<a class="btn ghost block" href="#/wallet" style="margin-top:8px">شحن المحفظة</a>` : ''}
    </div>` : ''}
    ${sessions.length ? `<div class="section-title">الحصص المباشرة</div>${sessions.map(sessionCard).join('')}` : ''}
    ${quizzes.length ? `<div class="section-title">الاختبارات</div><div class="list">${quizzes.map((q) => `
      <div class="list-item" onclick="location.hash='#/quiz/${q.id}'">
        <div class="li-icon">${I.quiz}</div>
        <div class="grow"><div class="li-title">${esc(q.title)}</div>
        <div class="li-sub">${(q.questions || []).length} سؤال${q.duration ? ` · ${q.duration} دقيقة` : ''}</div></div>
        <span class="muted">${I.chevron}</span></div>`).join('')}</div>` : ''}
    <div class="section-title">الدروس ${lessons.length ? `<span class="tiny muted">${lessons.length} درس</span>` : ''}</div>
    ${!owned ? `<div class="card">${emptyState(I.lock, 'المحتوى للمشتركين', 'اشترك في الكورس عشان تشوف الدروس والفيديوهات.')}</div>`
      : lessons.length ? `<div class="list">${lessons.map((l) => `
      <div class="list-item" onclick="location.hash='#/lesson/${id}/${l.id}'">
        <div class="li-icon">${I.play}</div>
        <div class="grow"><div class="li-title">${esc(l.title)}</div>
        <div class="li-sub">${l.free ? 'درس مجاني' : 'فيديو'}</div></div>
        <span class="muted">${I.chevron}</span></div>`).join('')}</div>`
      : `<div class="card">${emptyState(I.video, 'لا توجد دروس بعد')}</div>`}
  </div>`;
  const buy = $('#buy');
  if (buy) buy.onclick = async () => {
    buy.disabled = true;
    try {
      if (course.price) await DB.purchaseCourse(myUid, id);
      else await DB.enrollFree(myUid, id);
      toast('تم الاشتراك، بالتوفيق 💙', 'ok');
      await refreshMe(); router.resolve();
    } catch (e) { toast(e.message || 'تعذّر الاشتراك', 'err'); buy.disabled = false; }
  };
}

/* ================= الدرس والفيديو ================= */
async function pageLesson({ courseId, lessonId }) {
  loading(view());
  const owned = await DB.isEnrolled(myUid, courseId);
  const lesson = (await DB.listLessons(courseId)).find((l) => l.id === lessonId);
  if (!lesson) { view().innerHTML = `<div class="page">${emptyState(I.close, 'الدرس غير موجود')}</div>`; return; }
  if (!owned && !lesson.free) { view().innerHTML = `<div class="page">${emptyState(I.lock, 'الدرس للمشتركين')}</div>`; return; }
  const course = await DB.getCourse(courseId);
  const lessons = await DB.listLessons(courseId);
  const idx = lessons.findIndex((l) => l.id === lessonId);
  const src = lesson.videoSource === 'url'
    ? (lesson.videoUrl ? `<video src="${esc(lesson.videoUrl)}" controls controlsList="nodownload" oncontextmenu="return false" playsinline></video>` : '')
    : (lesson.youtubeId ? `<iframe src="https://www.youtube-nocookie.com/embed/${esc(lesson.youtubeId)}?rel=0&modestbranding=1&iv_load_policy=3&playsinline=1&hl=ar" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>` : '');

  view().innerHTML = `<div class="page">
    <div class="row between" style="margin-bottom:10px">
      <button class="btn ghost sm" onclick="location.hash='#/course/${courseId}'">${I.back} رجوع</button>
      <span class="tiny muted">${esc(course?.title || '')}</span>
    </div>
    <div class="player-wrap" id="player" oncontextmenu="return false">
      ${src || `<div class="empty" style="color:#9fb3d9">${emptyState(I.video, 'الفيديو لم يُضف بعد')}</div>`}
      <div class="watermark" id="wm">${esc(me.phone || '')}</div>
    </div>
    <div class="player-note">${I.shield} المحتوى محمي — اسم الرقم الظاهر مخصص لحسابك، ومشاركته تعرّض حسابك للإيقاف.</div>
    <h2 style="font-size:17px;margin:14px 0 4px">${esc(lesson.title)}</h2>
    <p class="small muted">${esc(lesson.description || '')}</p>
    ${(lesson.attachments || []).length ? `<div class="section-title">ملفات الدرس</div><div class="list">${lesson.attachments.map((a) => `
      <a class="list-item" href="${esc(a.url)}" target="_blank" rel="noopener">
        <div class="li-icon">${I.download}</div><div class="grow"><div class="li-title">${esc(a.name)}</div></div></a>`).join('')}</div>` : ''}
    <div class="row" style="margin-top:16px;gap:8px">
      ${idx > 0 ? `<button class="btn ghost grow" onclick="location.hash='#/lesson/${courseId}/${lessons[idx - 1].id}'">السابق</button>` : ''}
      ${idx < lessons.length - 1 ? `<button class="btn grow" onclick="location.hash='#/lesson/${courseId}/${lessons[idx + 1].id}'">التالي</button>` : ''}
    </div>
  </div>`;

  // علامة مائية متحركة
  const wm = $('#wm');
  const move = () => {
    const p = $('#player');
    if (!p || !wm) return;
    const maxX = p.clientWidth - wm.offsetWidth - 16;
    const maxY = p.clientHeight - wm.offsetHeight - 16;
    wm.style.left = Math.max(8, Math.random() * maxX) + 'px';
    wm.style.top = Math.max(8, Math.random() * maxY) + 'px';
  };
  move();
  const timer = setInterval(move, 20000);
  window.addEventListener('hashchange', () => clearInterval(timer), { once: true });
  DB.markWatched(myUid, courseId, lessonId, 0).catch(() => {});
}

/* ================= الاختبار ================= */
async function pageQuiz({ id }) {
  loading(view());
  const quiz = await DB.getQuiz(id);
  if (!quiz) { view().innerHTML = `<div class="page">${emptyState(I.close, 'الاختبار غير موجود')}</div>`; return; }
  const qs = quiz.questions || [];
  const answers = new Array(qs.length).fill(null);
  let i = 0;
  const draw = () => {
    const q = qs[i];
    view().innerHTML = `<div class="page">
      <div class="row between" style="margin-bottom:10px">
        <button class="btn ghost sm" onclick="location.hash='#/'">${I.close} خروج</button>
        <span class="tiny muted">${i + 1} / ${qs.length}</span>
      </div>
      <div class="progress-bar" style="margin-bottom:14px"><i style="width:${((i) / qs.length) * 100}%"></i></div>
      <div class="q-card">
        <div class="q-num">سؤال ${i + 1}</div>
        <div class="q-text">${esc(q.q)}</div>
        ${(q.choices || []).map((c, ci) => `<div class="choice ${answers[i] === ci ? 'sel' : ''}" data-c="${ci}">
          <span class="dot">${ci + 1}</span><span>${esc(c)}</span></div>`).join('')}
      </div>
      <button class="btn block" id="next" style="margin-top:14px" ${answers[i] === null ? 'disabled' : ''}>${i === qs.length - 1 ? 'إنهاء الاختبار' : 'التالي'}</button>
    </div>`;
    document.querySelectorAll('.choice').forEach((el) => {
      el.onclick = () => { answers[i] = Number(el.dataset.c); draw(); };
    });
    $('#next').onclick = async () => {
      if (i < qs.length - 1) { i++; draw(); return; }
      $('#next').disabled = true;
      const res = await DB.submitAttempt(myUid, { ...quiz, id }, answers);
      showResult(quiz, qs, answers, res);
    };
  };
  draw();
}

function showResult(quiz, qs, answers, res) {
  const pct = res.total ? Math.round((res.score / res.total) * 100) : 0;
  view().innerHTML = `<div class="page">
    <div class="card center">
      <div style="font-size:40px;font-weight:900;color:var(--brand)">${pct}%</div>
      <p class="bold">${pct >= 50 ? 'مبروك! 👏' : 'كمّل تدريب وهتوصل'}</p>
      <p class="small muted">درجتك ${res.score} من ${res.total}</p>
      <a class="btn block" href="#/" style="margin-top:14px">تمام</a>
    </div>
    <div class="section-title">مراجعة الإجابات</div>
    ${qs.map((q, qi) => `<div class="q-card" style="margin-bottom:10px">
      <div class="q-text" style="font-size:14px">${qi + 1}. ${esc(q.q)}</div>
      ${(q.choices || []).map((c, ci) => {
        const cls = ci === q.correct ? 'right' : (answers[qi] === ci ? 'wrong' : '');
        return `<div class="choice ${cls}" style="pointer-events:none"><span class="dot">${ci + 1}</span><span>${esc(c)}</span></div>`;
      }).join('')}
      ${q.explain ? `<p class="tiny muted" style="margin-top:6px">${esc(q.explain)}</p>` : ''}
    </div>`).join('')}
  </div>`;
}

/* ================= المحفظة ================= */
async function pageWallet() {
  loading(view());
  const [requests, cfgNow] = await Promise.all([DB.listTopups(myUid), DB.getAppConfig()]);
  const pay = cfgNow?.paymob || {};
  const packages = pay.packages || [];
  view().innerHTML = `<div class="page">
    <div class="hero" style="text-align:center;padding:26px">
      <p style="opacity:.85;font-size:13px">رصيد المحفظة</p>
      <div style="font-size:34px;font-weight:900;margin:4px 0">${money(me.wallet)}</div>
    </div>

    <div class="section-title">شحن بكود</div>
    <div class="card">
      <div class="field"><input class="input ltr" id="code" placeholder="XXXX-XXXX" style="text-transform:uppercase"></div>
      <button class="btn block" id="redeem">تفعيل الكود</button>
      <div class="help">الكود بيجي من المدرس أو من سنتر الشرح.</div>
    </div>

    <div class="section-title">شحن بالفيزا أو المحفظة</div>
    ${packages.length ? `<div class="grid2">${packages.map((p, i) => `
      <div class="card center" style="cursor:pointer" data-pkg="${i}">
        <div class="bold" style="font-size:18px">${money(p.amount)}</div>
        <div class="tiny muted">ادفع أونلاين</div>
      </div>`).join('')}</div>` : `<div class="card">${emptyState(I.card, 'الدفع الأونلاين لسه مش مفعّل', 'المدرس بيفعّله قريبًا. تقدر تشحن بكود دلوقتي.')}</div>`}

    <div class="section-title">طلبات الشحن</div>
    ${requests.length ? `<div class="list">${requests.map((r) => `
      <div class="list-item">
        <div class="li-icon ${r.status === 'approved' ? 'done' : ''}">${r.status === 'approved' ? I.check : I.clock}</div>
        <div class="grow"><div class="li-title">${money(r.amount)}</div>
        <div class="li-sub">${fmtDateTime(r.createdAt)}</div></div>
        <span class="badge ${r.status === 'approved' ? 'ok' : r.status === 'rejected' ? 'danger' : 'warn'}">${r.status === 'approved' ? 'تم' : r.status === 'rejected' ? 'مرفوض' : 'قيد المراجعة'}</span>
      </div>`).join('')}</div>` : `<p class="small muted">لا توجد طلبات.</p>`}
  </div>`;

  $('#redeem').onclick = async () => {
    const code = $('#code').value.trim();
    if (!code) return toast('اكتب الكود', 'err');
    $('#redeem').disabled = true;
    try { await DB.redeemCode(myUid, code); toast('تم شحن المحفظة ✅', 'ok'); await refreshMe(); router.resolve(); }
    catch (e) { toast(e.message || 'الكود غير صحيح', 'err'); $('#redeem').disabled = false; }
  };
  document.querySelectorAll('[data-pkg]').forEach((el) => {
    el.onclick = () => {
      const p = packages[Number(el.dataset.pkg)];
      if (!p?.url) return toast('رابط الدفع غير متاح', 'err');
      window.open(p.url, '_blank');
      sheet({
        title: 'تأكيد الشحن',
        body: `<p class="small muted">لو دفعت ${money(p.amount)}، اكتب رقم العملية (اختياري) واضغط إرسال — المدرس بيراجع ويضيف الرصيد.</p>
               <div class="field" style="margin-top:10px"><input class="input ltr" id="ref" placeholder="رقم العملية"></div>`,
        actions: `<button class="btn ghost grow" data-close>لاحقًا</button><button class="btn grow" id="send">إرسال الطلب</button>`,
        onMount(el, close) {
          el.querySelector('#send').onclick = async () => {
            await DB.createTopup(myUid, { amount: p.amount, method: 'paymob', ref: el.querySelector('#ref').value.trim() });
            close(); toast('تم إرسال الطلب للمدرس', 'ok'); router.resolve();
          };
        },
      });
    };
  });
}

/* ================= حسابي ================= */
async function pageProfile() {
  const devices = me.devices || [];
  view().innerHTML = `<div class="page">
    <div class="card">
      <div class="row" style="gap:12px">
        <div class="brand-mark" style="width:52px;height:52px;border-radius:16px;font-size:22px">${esc(me.name.slice(0, 1))}</div>
        <div class="grow"><div class="bold">${esc(me.name)}</div>
        <div class="tiny muted" dir="ltr">${esc(me.phone)}</div></div>
      </div>
      <div class="row between" style="margin-top:14px">
        <span class="small muted">الصف</span><span class="badge">${esc(gradeName(me.gradeId, cfg.grades))}</span>
      </div>
      <div class="row between" style="margin-top:8px">
        <span class="small muted">الرصيد</span><b>${money(me.wallet)}</b>
      </div>
    </div>

    <div class="section-title">الأجهزة</div>
    <div class="list">${devices.map((d) => `<div class="list-item">
      <div class="li-icon">${I.devices}</div>
      <div class="grow"><div class="li-title">${esc((d.ua || '').includes('iPhone') ? 'iPhone' : (d.ua || '').includes('Android') ? 'Android' : 'جهاز')}</div>
      <div class="li-sub">${d.at ? fmtDate(new Date(d.at)) : ''}</div></div></div>`).join('')}</div>
    <p class="tiny muted" style="margin-top:6px">الحد المسموح: ${cfg?.settings?.deviceLimit || 1} جهاز. لو غيّرت الموبايل اطلب من المدرس إعادة الضبط.</p>

    ${isAdmin ? `<a class="btn dark block" href="admin.html" style="margin-top:16px">${I.settings} لوحة المدرس</a>` : ''}
    <button class="btn ghost block" id="out" style="margin-top:10px">${I.logout} تسجيل خروج</button>
    <p class="tiny muted center" style="margin-top:16px">${esc(BRAND.name)} — ${esc(BRAND.subject)}</p>
  </div>`;
  $('#out').onclick = async () => { if (await confirmSheet('تسجيل الخروج من الحساب؟', { ok: 'خروج' })) signOut(auth); };
}
