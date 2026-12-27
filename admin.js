/* لوحة المدرس */
import { firebaseConfig } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signOut, signInWithEmailAndPassword,
  EmailAuthProvider, updatePassword, reauthenticateWithCredential,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { BRAND, applyBrand, gradeName } from './config.js';
import { $, $$, esc, money, fmtDate, fmtDateTime, fmtTime, toLocalInput, toast, sheet, confirmSheet, Router, go, setActiveNav, I, loading, emptyState } from './ui.js';
import * as DB from './db.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const root = $('#admin-root');
let cfg = {};
let uid = null;
let router;
const GRADES = () => (cfg?.grades?.length ? cfg.grades : BRAND.grades);

/* ---------- الدخول ---------- */
function renderLogin() {
  root.innerHTML = `<div class="auth-wrap">
    <div class="auth-logo"><div class="mark" data-brand-letter>غ</div>
      <h1>لوحة المدرس</h1><p><span data-brand-name>${esc(BRAND.name)}</span> — <span data-brand-subject>${esc(BRAND.subject)}</span></p></div>
    <div class="card">
      <div class="field"><label>البريد الإلكتروني</label><input class="input ltr" id="email" placeholder="teacher@example.com"></div>
      <div class="field"><label>كلمة المرور</label><input class="input ltr" id="pass" type="password" placeholder="••••••••"></div>
      <button class="btn block" id="login">دخول</button>
      <p class="help center" style="margin-top:10px"><a href="index.html">رجوع لموقع الطالب</a></p>
    </div></div>`;
  applyBrand(cfg);
  $('#login').onclick = async () => {
    const email = $('#email').value.trim(), pass = $('#pass').value;
    if (!email || !pass) return toast('اكتب البريد وكلمة المرور', 'err');
    $('#login').disabled = true; $('#login').innerHTML = '<span class="spinner"></span>';
    try { await signInWithEmailAndPassword(auth, email, pass); }
    catch (e) {
      toast(e.code?.includes('invalid-credential') || e.code?.includes('wrong-password') ? 'البريد أو كلمة المرور غير صحيحة' : (e.message || 'تعذّر الدخول'), 'err');
      $('#login').disabled = false; $('#login').textContent = 'دخول';
    }
  };
}

function renderNotAdmin() {
  root.innerHTML = `<div class="auth-wrap"><div class="card center">
    ${emptyState(I.shield, 'الحساب مش مدرس', 'الحساب ده مسجل دخول لكنه مش مصرح له بالدخول على لوحة التحكم.')}
    <button class="btn ghost block" id="out">تسجيل خروج</button></div></div>`;
  $('#out').onclick = () => signOut(auth);
}

/* ---------- الهيكل ---------- */
const NAV = [
  ['/', 'الرئيسية', 'grid'],
  ['/courses', 'الكورسات', 'book'],
  ['/students', 'الطلاب', 'users'],
  ['/codes', 'أكواد الشحن', 'gift'],
  ['/requests', 'طلبات الشحن', 'card'],
  ['/sessions', 'الحصص المباشرة', 'video'],
  ['/content', 'البانرات والإعلانات', 'bell'],
  ['/settings', 'الإعدادات', 'settings'],
];

function renderShell() {
  root.innerHTML = `<div class="admin-shell">
    <aside class="admin-side">
      <div class="brand"><div class="brand-mark" data-brand-letter>غ</div>
        <div><div class="brand-name" data-brand-name>${esc(BRAND.name)}</div>
        <div class="brand-sub">لوحة التحكم</div></div></div>
      <nav class="admin-nav">${NAV.map(([p, t, ic]) => `<a href="#${p}" data-nav="${p}">${I[ic]}<span>${t}</span></a>`).join('')}
        <a href="index.html" style="margin-top:10px">${I.eye}<span>موقع الطالب</span></a>
        <a href="#" id="logout">${I.logout}<span>خروج</span></a>
      </nav>
    </aside>
    <main class="admin-main" id="aview"></main>
    <nav class="admin-mobile-bar">${NAV.slice(0, 5).map(([p, t, ic]) => `<a href="#${p}" data-nav="${p}">${I[ic]}<span>${t}</span></a>`).join('')}
      <a href="#/settings" data-nav="/settings">${I.settings}<span>إعدادات</span></a></nav>
  </div>`;
  applyBrand(cfg);
  $('#logout').onclick = async (e) => { e.preventDefault(); if (await confirmSheet('تسجيل الخروج؟', { ok: 'خروج' })) signOut(auth); };
  if (!router) {
    router = new Router(async (h, p, path) => {
      setActiveNav(path);
      try { await h(p); } catch (e) { console.error(e); $('#aview').innerHTML = emptyState(I.close, 'حصل خطأ', e.message || ''); }
    });
    router.add('/', pageDash).add('/courses', pageCourses).add('/course/:id', pageCourseAdmin)
      .add('/students', pageStudents).add('/student/:id', pageStudent)
      .add('/codes', pageCodes).add('/requests', pageRequests).add('/sessions', pageSessions)
      .add('/content', pageContent).add('/settings', pageSettings);
  }
  router.resolve();
}
const v = () => $('#aview');

/* ---------- الرئيسية ---------- */
async function pageDash() {
  loading(v());
  const [users, courses, requests, attempts] = await Promise.all([
    DB.listUsers().catch(() => []), DB.listCourses().catch(() => []),
    DB.listTopups().catch(() => []), DB.listAttempts().catch(() => []),
  ]);
  const pending = requests.filter((r) => r.status === 'pending');
  const revenue = users.reduce((s, u) => s + Number(u.wallet || 0), 0);
  const week = Date.now() - 7 * 864e5;
  const newUsers = users.filter((u) => (u.createdAt?.seconds || 0) * 1000 > week).length;
  v().innerHTML = `<div class="admin-head"><h1>نظرة عامة</h1>
    <a class="btn sm" href="#/courses">${I.plus} كورس جديد</a></div>
    <div class="stat-grid">
      <div class="stat"><div class="k">الطلاب</div><div class="v">${users.length}</div></div>
      <div class="stat"><div class="k">جديد هذا الأسبوع</div><div class="v">${newUsers}</div></div>
      <div class="stat"><div class="k">الكورسات</div><div class="v">${courses.length}</div></div>
      <div class="stat"><div class="k">أرصدة المحافظ</div><div class="v">${money(revenue)}</div></div>
      <div class="stat"><div class="k">طلبات شحن معلقة</div><div class="v">${pending.length}</div></div>
      <div class="stat"><div class="k">اختبارات مُسلّمة</div><div class="v">${attempts.length}</div></div>
    </div>
    ${pending.length ? `<div class="section-title">طلبات محتاجة مراجعة</div><div class="list">${pending.slice(0, 5).map((r) => `
      <div class="list-item"><div class="li-icon">${I.card}</div>
        <div class="grow"><div class="li-title">${money(r.amount)} — ${esc(studentName(users, r.uid))}</div>
        <div class="li-sub">${fmtDateTime(r.createdAt)}</div></div>
        <a class="btn xs" href="#/requests">مراجعة</a></div>`).join('')}</div>` : ''}
    <div class="section-title">أحدث الطلاب</div>
    ${users.length ? `<table class="table"><thead><tr><th>الطالب</th><th>الصف</th><th>الرصيد</th><th>الانضمام</th><th></th></tr></thead><tbody>
      ${users.slice(0, 8).map((u) => `<tr><td>${esc(u.name)}</td><td>${esc(gradeName(u.gradeId, cfg.grades))}</td>
        <td>${money(u.wallet)}</td><td>${fmtDate(u.createdAt)}</td>
        <td><a class="btn xs ghost" href="#/student/${u.id}">تفاصيل</a></td></tr>`).join('')}
    </tbody></table>` : `<div class="card">${emptyState(I.users, 'لا يوجد طلاب بعد', 'أول ما طالب يسجل هيظهر هنا.')}</div>`}`;
}

const studentName = (users, id) => users.find((u) => u.id === id)?.name || id.slice(0, 6);

/* ---------- الكورسات ---------- */
async function pageCourses() {
  loading(v());
  const courses = await DB.listCourses();
  v().innerHTML = `<div class="admin-head"><h1>الكورسات</h1>
    <button class="btn sm" id="add">${I.plus} إضافة كورس</button></div>
    ${courses.length ? `<table class="table"><thead><tr><th>الكورس</th><th>الصف</th><th>السعر</th><th>الحالة</th><th></th></tr></thead><tbody>
    ${courses.map((c) => `<tr><td><b>${esc(c.title)}</b></td><td>${esc(gradeName(c.gradeId, cfg.grades))}</td>
      <td>${c.price ? money(c.price) : 'مجاني'}</td>
      <td><span class="badge ${c.published === false ? 'gray' : 'ok'}">${c.published === false ? 'مخفي' : 'منشور'}</span></td>
      <td class="actions"><a class="btn xs" href="#/course/${c.id}">إدارة</a>
      <button class="btn xs ghost" data-edit="${c.id}">تعديل</button>
      <button class="btn xs danger" data-del="${c.id}">حذف</button></td></tr>`).join('')}
    </tbody></table>` : `<div class="card">${emptyState(I.book, 'لا توجد كورسات', 'ابدأ بإضافة أول كورس.')}</div>`}`;
  $('#add').onclick = () => courseForm();
  $$('[data-edit]').forEach((b) => (b.onclick = () => courseForm(courses.find((c) => c.id === b.dataset.edit))));
  $$('[data-del]').forEach((b) => (b.onclick = async () => {
    if (!(await confirmSheet('حذف الكورس؟ الدروس هتفضل موجودة لكن مش هتظهر.', { ok: 'حذف', danger: true }))) return;
    await DB.deleteCourse(b.dataset.del); toast('تم الحذف'); router.resolve();
  }));
}

function courseForm(course = {}) {
  const grades = GRADES();
  sheet({
    title: course.id ? 'تعديل كورس' : 'كورس جديد',
    body: `<div class="field"><label>عنوان الكورس</label><input class="input" id="title" value="${esc(course.title || '')}"></div>
      <div class="field"><label>وصف قصير</label><textarea class="textarea" id="desc">${esc(course.description || '')}</textarea></div>
      <div class="grid2">
        <div class="field"><label>الصف</label><select class="select" id="grade">${grades.map((g) => `<option value="${g.id}" ${course.gradeId === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></div>
        <div class="field"><label>السعر (ج.م)</label><input class="input ltr" id="price" type="number" value="${course.price || 0}"></div>
      </div>
      <div class="field"><label>رابط صورة (اختياري)</label><input class="input ltr" id="img" value="${esc(course.imageUrl || '')}"></div>
      <label class="check"><input type="checkbox" id="pub" ${course.published !== false ? 'checked' : ''}> منشور للطلاب</label>`,
    actions: `<button class="btn ghost grow" data-close>إلغاء</button><button class="btn grow" id="save">حفظ</button>`,
    onMount(el, close) {
      el.querySelector('#save').onclick = async () => {
        const data = {
          title: el.querySelector('#title').value.trim(),
          description: el.querySelector('#desc').value.trim(),
          gradeId: el.querySelector('#grade').value,
          price: Number(el.querySelector('#price').value || 0),
          imageUrl: el.querySelector('#img').value.trim(),
          published: el.querySelector('#pub').checked,
        };
        if (!data.title) return toast('اكتب عنوان الكورس', 'err');
        await DB.saveCourse(course.id, data); close(); toast('تم الحفظ', 'ok'); router.resolve();
      };
    },
  });
}

async function pageCourseAdmin({ id }) {
  loading(v());
  const [course, lessons, quizzes, sessions] = await Promise.all([
    DB.getCourse(id), DB.listLessons(id), DB.listQuizzes(id), DB.listSessions(id),
  ]);
  if (!course) return (v().innerHTML = emptyState(I.close, 'غير موجود'));
  v().innerHTML = `<div class="admin-head"><div><a class="btn xs ghost" href="#/courses">${I.back} الكورسات</a>
    <h1 style="margin-top:8px">${esc(course.title)}</h1><p class="small muted">${esc(gradeName(course.gradeId, cfg.grades))} · ${course.price ? money(course.price) : 'مجاني'}</p></div>
    <button class="btn sm" id="addLesson">${I.plus} درس</button></div>

    <div class="section-title">الدروس (${lessons.length})</div>
    ${lessons.length ? `<table class="table"><thead><tr><th>#</th><th>الدرس</th><th>الفيديو</th><th></th></tr></thead><tbody>
      ${lessons.map((l, i) => `<tr><td>${i + 1}</td><td><b>${esc(l.title)}</b>${l.free ? ' <span class="badge ok">مجاني</span>' : ''}</td>
        <td class="tiny" dir="ltr">${esc(l.videoSource === 'url' ? (l.videoUrl || '') : (l.youtubeId || ''))}</td>
        <td class="actions"><button class="btn xs ghost" data-edit="${l.id}">تعديل</button>
        <button class="btn xs danger" data-del="${l.id}">حذف</button></td></tr>`).join('')}
    </tbody></table>` : `<div class="card">${emptyState(I.video, 'لا توجد دروس', 'أضف درسًا برابط يوتيوب غير مدرج.')}</div>`}

    <div class="section-title">الاختبارات (${quizzes.length})</div>
    ${quizzes.length ? `<table class="table"><thead><tr><th>الاختبار</th><th>أسئلة</th><th>المدة</th><th></th></tr></thead><tbody>
      ${quizzes.map((q) => `<tr><td><b>${esc(q.title)}</b></td><td>${(q.questions || []).length}</td><td>${q.duration || '—'}</td>
        <td class="actions"><button class="btn xs ghost" data-qedit="${q.id}">تعديل</button>
        <button class="btn xs danger" data-qdel="${q.id}">حذف</button></td></tr>`).join('')}
    </tbody></table>` : `<div class="card">${emptyState(I.quiz, 'لا توجد اختبارات')}</div>`}
    <button class="btn soft sm" id="addQuiz" style="margin-top:10px">${I.plus} اختبار جديد</button>

    <div class="section-title">الحصص المباشرة (${sessions.length})</div>
    ${sessions.length ? `<div class="list">${sessions.map((s) => `<div class="list-item">
      <div class="li-icon">${I.video}</div><div class="grow"><div class="li-title">${esc(s.title)}</div>
      <div class="li-sub">${fmtDateTime(s.startsAt)}</div></div>
      <button class="btn xs danger" data-sdel="${s.id}">حذف</button></div>`).join('')}</div>` : ''}
    <button class="btn soft sm" id="addSession" style="margin-top:10px">${I.plus} حصة مباشرة</button>`;

  $('#addLesson').onclick = () => lessonForm(id);
  $$('[data-edit]').forEach((b) => (b.onclick = () => lessonForm(id, lessons.find((l) => l.id === b.dataset.edit))));
  $$('[data-del]').forEach((b) => (b.onclick = async () => {
    if (await confirmSheet('حذف الدرس؟', { ok: 'حذف', danger: true })) { await DB.deleteLesson(b.dataset.del); router.resolve(); }
  }));
  $('#addQuiz').onclick = () => quizForm({ courseId: id });
  $$('[data-qedit]').forEach((b) => (b.onclick = () => quizForm(quizzes.find((q) => q.id === b.dataset.qedit))));
  $$('[data-qdel]').forEach((b) => (b.onclick = async () => {
    if (await confirmSheet('حذف الاختبار؟', { ok: 'حذف', danger: true })) { await DB.deleteQuiz(b.dataset.qdel); router.resolve(); }
  }));
  $('#addSession').onclick = () => sessionForm({ courseId: id });
  $$('[data-sdel]').forEach((b) => (b.onclick = async () => {
    if (await confirmSheet('حذف الحصة؟', { ok: 'حذف', danger: true })) { await DB.deleteSession(b.dataset.sdel); router.resolve(); }
  }));
}

function lessonForm(courseId, lesson = {}) {
  sheet({
    title: lesson.id ? 'تعديل درس' : 'درس جديد',
    body: `<div class="field"><label>عنوان الدرس</label><input class="input" id="title" value="${esc(lesson.title || '')}"></div>
      <div class="field"><label>شرح قصير</label><textarea class="textarea" id="desc">${esc(lesson.description || '')}</textarea></div>
      <div class="field"><label>مصدر الفيديو</label><select class="select" id="src">
        <option value="youtube" ${lesson.videoSource !== 'url' ? 'selected' : ''}>يوتيوب (غير مدرج)</option>
        <option value="url" ${lesson.videoSource === 'url' ? 'selected' : ''}>رابط فيديو مباشر MP4</option></select></div>
      <div class="field"><label>معرّف فيديو يوتيوب</label><input class="input ltr" id="yt" placeholder="dQw4w9WgXcQ" value="${esc(lesson.youtubeId || '')}">
        <div class="help">من رابط الفيديو: youtube.com/watch?v=<b>المعرّف</b></div></div>
      <div class="field"><label>أو رابط MP4</label><input class="input ltr" id="url" value="${esc(lesson.videoUrl || '')}"></div>
      <div class="grid2"><div class="field"><label>الترتيب</label><input class="input ltr" id="order" type="number" value="${lesson.order ?? 0}"></div>
      <div class="field" style="display:flex;align-items:flex-end"><label class="check"><input type="checkbox" id="free" ${lesson.free ? 'checked' : ''}> درس مجاني</label></div></div>
      <div class="field"><label>مرفقات (اسم | رابط لكل سطر)</label><textarea class="textarea" id="att" placeholder="ملزمة الدرس | https://...">${(lesson.attachments || []).map((a) => `${a.name} | ${a.url}`).join('\n')}</textarea></div>`,
    actions: `<button class="btn ghost grow" data-close>إلغاء</button><button class="btn grow" id="save">حفظ</button>`,
    onMount(el, close) {
      el.querySelector('#save').onclick = async () => {
        const att = el.querySelector('#att').value.split('\n').map((l) => l.split('|')).filter((p) => p[1]).map((p) => ({ name: p[0].trim(), url: p[1].trim() }));
        const data = {
          courseId, title: el.querySelector('#title').value.trim(),
          description: el.querySelector('#desc').value.trim(),
          videoSource: el.querySelector('#src').value,
          youtubeId: el.querySelector('#yt').value.trim(),
          videoUrl: el.querySelector('#url').value.trim(),
          order: Number(el.querySelector('#order').value || 0),
          free: el.querySelector('#free').checked, attachments: att,
        };
        if (!data.title) return toast('اكتب عنوان الدرس', 'err');
        await DB.saveLesson(lesson.id, data); close(); toast('تم الحفظ', 'ok'); router.resolve();
      };
    },
  });
}

function quizForm(quiz = {}) {
  const qs = quiz.questions ? JSON.parse(JSON.stringify(quiz.questions)) : [];
  const draw = (el) => {
    el.querySelector('#qs').innerHTML = qs.map((q, i) => `
      <div class="card tight" style="margin-bottom:10px" data-q="${i}">
        <div class="row between"><b class="small">سؤال ${i + 1}</b><button class="btn xs danger" data-rm="${i}">حذف</button></div>
        <div class="field" style="margin-top:8px"><input class="input" data-qtext="${i}" value="${esc(q.q || '')}" placeholder="نص السؤال"></div>
        ${[0, 1, 2, 3].map((c) => `<div class="row" style="margin-bottom:6px">
          <input type="radio" name="correct${i}" data-correct="${i}" value="${c}" ${Number(q.correct) === c ? 'checked' : ''}>
          <input class="input" data-choice="${i}-${c}" value="${esc((q.choices || [])[c] || '')}" placeholder="اختيار ${c + 1}"></div>`).join('')}
        <input class="input" data-explain="${i}" value="${esc(q.explain || '')}" placeholder="تعليق على الإجابة (اختياري)" style="margin-top:6px">
      </div>`).join('');
    el.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { qs.splice(Number(b.dataset.rm), 1); draw(el); }));
  };
  sheet({
    title: quiz.id ? 'تعديل اختبار' : 'اختبار جديد',
    body: `<div class="field"><label>عنوان الاختبار</label><input class="input" id="qtitle" value="${esc(quiz.title || '')}"></div>
      <div class="field"><label>المدة بالدقائق (اختياري)</label><input class="input ltr" id="dur" type="number" value="${quiz.duration || ''}"></div>
      <div id="qs"></div>
      <button class="btn soft sm" id="addq">${I.plus} إضافة سؤال</button>`,
    actions: `<button class="btn ghost grow" data-close>إلغاء</button><button class="btn grow" id="save">حفظ</button>`,
    onMount(el, close) {
      draw(el);
      el.querySelector('#addq').onclick = () => { qs.push({ q: '', choices: ['', '', '', ''], correct: 0 }); draw(el); };
      el.querySelector('#save').onclick = async () => {
        qs.forEach((q, i) => {
          q.q = el.querySelector(`[data-qtext="${i}"]`).value.trim();
          q.choices = [0, 1, 2, 3].map((c) => el.querySelector(`[data-choice="${i}-${c}"]`).value.trim());
          const sel = el.querySelector(`[data-correct="${i}"]:checked`);
          q.correct = sel ? Number(sel.value) : 0;
          q.explain = el.querySelector(`[data-explain="${i}"]`).value.trim();
        });
        const data = { courseId: quiz.courseId, title: el.querySelector('#qtitle').value.trim(), duration: Number(el.querySelector('#dur').value || 0), questions: qs };
        if (!data.title) return toast('اكتب عنوان الاختبار', 'err');
        await DB.saveQuiz(quiz.id, data); close(); toast('تم الحفظ', 'ok'); router.resolve();
      };
    },
  });
}

function sessionForm(preset = {}, session = {}) {
  sheet({
    title: session.id ? 'تعديل حصة' : 'حصة مباشرة',
    body: `<div class="field"><label>عنوان الحصة</label><input class="input" id="title" value="${esc(session.title || '')}" placeholder="مراجعة الباب الثالث"></div>
      <div class="field"><label>الكورس</label><select class="select" id="course"></select></div>
      <div class="field"><label>موعد الحصة</label><input class="input ltr" id="when" type="datetime-local" value="${session.startsAt ? toLocalInput(session.startsAt) : toLocalInput()}"></div>
      <div class="field"><label>رابط زووم</label><input class="input ltr" id="zoom" value="${esc(session.zoomUrl || '')}" placeholder="https://zoom.us/j/..."></div>`,
    actions: `<button class="btn ghost grow" data-close>إلغاء</button><button class="btn grow" id="save">حفظ</button>`,
    onMount: async (el, close) => {
      const courses = await DB.listCourses();
      const sel = el.querySelector('#course');
      sel.innerHTML = courses.map((c) => `<option value="${c.id}" ${(session.courseId || preset.courseId) === c.id ? 'selected' : ''}>${esc(c.title)}</option>`).join('');
      el.querySelector('#save').onclick = async () => {
        const when = el.querySelector('#when').value;
        const data = {
          courseId: sel.value, title: el.querySelector('#title').value.trim(),
          startsAt: when ? new Date(when) : null, zoomUrl: el.querySelector('#zoom').value.trim(),
        };
        if (!data.title || !data.courseId) return toast('اكتب العنوان واختار الكورس', 'err');
        await DB.saveSession(session.id, data); close(); toast('تم الحفظ', 'ok'); router.resolve();
      };
    },
  });
}

/* ---------- الطلاب ---------- */
async function pageStudents() {
  loading(v());
  const users = await DB.listUsers();
  v().innerHTML = `<div class="admin-head"><h1>الطلاب (${users.length})</h1>
    <input class="input" id="q" placeholder="بحث بالاسم أو الرقم" style="max-width:240px"></div>
    <div id="tbl"></div>`;
  const draw = (list) => {
    $('#tbl').innerHTML = list.length ? `<table class="table"><thead><tr><th>الاسم</th><th>الموبايل</th><th>الصف</th><th>الرصيد</th><th>الحالة</th><th></th></tr></thead><tbody>
      ${list.map((u) => `<tr><td><b>${esc(u.name)}</b></td><td dir="ltr">${esc(u.phone)}</td>
        <td>${esc(gradeName(u.gradeId, cfg.grades))}</td><td>${money(u.wallet)}</td>
        <td>${u.blocked ? '<span class="badge danger">موقوف</span>' : '<span class="badge ok">نشط</span>'}</td>
        <td><a class="btn xs ghost" href="#/student/${u.id}">ملف</a></td></tr>`).join('')}</tbody></table>`
      : `<div class="card">${emptyState(I.users, 'لا يوجد طلاب')}</div>`;
  };
  draw(users);
  $('#q').oninput = (e) => {
    const t = e.target.value.trim();
    draw(users.filter((u) => !t || (u.name || '').includes(t) || (u.phone || '').includes(t)));
  };
}

async function pageStudent({ id }) {
  loading(v());
  const [user, enrs, attempts] = await Promise.all([DB.getUser(id), DB.listEnrollments(id), DB.listAttempts(id)]);
  if (!user) return (v().innerHTML = emptyState(I.close, 'الطالب غير موجود'));
  const courses = await DB.listCourses();
  v().innerHTML = `<div class="admin-head"><div><a class="btn xs ghost" href="#/students">${I.back} الطلاب</a>
    <h1 style="margin-top:8px">${esc(user.name)}</h1>
    <p class="small muted" dir="ltr">${esc(user.phone)} · ${esc(gradeName(user.gradeId, cfg.grades))}</p></div>
    <div class="row"><button class="btn sm ${user.blocked ? 'ok' : 'danger'}" id="block">${user.blocked ? 'إلغاء الإيقاف' : 'إيقاف الحساب'}</button></div></div>

  <div class="stat-grid">
    <div class="stat"><div class="k">الرصيد</div><div class="v">${money(user.wallet)}</div></div>
    <div class="stat"><div class="k">كورسات</div><div class="v">${enrs.length}</div></div>
    <div class="stat"><div class="k">اختبارات</div><div class="v">${attempts.length}</div></div>
    <div class="stat"><div class="k">الأجهزة</div><div class="v">${(user.devices || []).length}</div></div>
  </div>

  <div class="section-title">المحفظة والأجهزة</div>
  <div class="row wrap" style="gap:8px">
    <button class="btn sm soft" id="addWallet">${I.plus} إضافة رصيد</button>
    <button class="btn sm ghost" id="resetDev">${I.devices} إعادة ضبط الأجهزة</button>
  </div>

  <div class="section-title">الاشتراكات</div>
  <div class="list">${enrs.length ? enrs.map((e) => {
    const c = courses.find((x) => x.id === e.courseId);
    return `<div class="list-item"><div class="li-icon">${I.book}</div>
      <div class="grow"><div class="li-title">${esc(c?.title || e.courseId)}</div>
      <div class="li-sub">${fmtDate(e.createdAt)}</div></div>
      <button class="btn xs danger" data-unsub="${e.courseId}">إلغاء</button></div>`;
  }).join('') : '<p class="small muted">لا توجد اشتراكات.</p>'}</div>
  <button class="btn soft sm" id="enroll" style="margin-top:10px">${I.plus} اشتراك يدوي في كورس</button>

  <div class="section-title">نتائج الاختبارات</div>
  ${attempts.length ? `<table class="table"><thead><tr><th>الاختبار</th><th>الدرجة</th><th>التاريخ</th></tr></thead><tbody>
    ${attempts.map((a) => `<tr><td>${esc(a.title || a.quizId)}</td><td>${a.score}/${a.total}</td><td>${fmtDateTime(a.createdAt)}</td></tr>`).join('')}
  </tbody></table>` : '<p class="small muted">لا توجد نتائج بعد.</p>'}`;

  $('#block').onclick = async () => {
    await DB.updateUser(id, { blocked: !user.blocked }); toast('تم'); router.resolve();
  };
  $('#resetDev').onclick = async () => {
    if (await confirmSheet('إعادة ضبط أجهزة الطالب؟ هيتقدر يدخل من جهاز جديد.', { ok: 'ضبط' })) {
      await DB.updateUser(id, { devices: [] }); toast('تم', 'ok'); router.resolve();
    }
  };
  $('#addWallet').onclick = () => {
    sheet({
      title: 'إضافة رصيد',
      body: `<div class="field"><label>المبلغ (ج.م)</label><input class="input ltr" id="amt" type="number" placeholder="100"></div>
        <p class="help">يُضاف مباشرة لرصيد الطالب بدون كود.</p>`,
      actions: `<button class="btn ghost grow" data-close>إلغاء</button><button class="btn grow" id="ok">إضافة</button>`,
      onMount(el, close) {
        el.querySelector('#ok').onclick = async () => {
          const amt = Number(el.querySelector('#amt').value || 0);
          if (!amt) return toast('اكتب المبلغ', 'err');
          await DB.updateUser(id, { wallet: Number(user.wallet || 0) + amt });
          close(); toast('تمت الإضافة', 'ok'); router.resolve();
        };
      },
    });
  };
  $$('[data-unsub]').forEach((b) => (b.onclick = async () => {
    if (await confirmSheet('إلغاء اشتراك الطالب في الكورس؟', { ok: 'إلغاء الاشتراك', danger: true })) {
      await DB.unenroll(id, b.dataset.unsub); router.resolve();
    }
  }));
  $('#enroll').onclick = () => {
    sheet({
      title: 'اشتراك يدوي',
      body: `<div class="field"><label>الكورس</label><select class="select" id="c">${courses.map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join('')}</select></div>`,
      actions: `<button class="btn ghost grow" data-close>إلغاء</button><button class="btn grow" id="ok">اشتراك</button>`,
      onMount(el, close) {
        el.querySelector('#ok').onclick = async () => {
          const cid = el.querySelector('#c').value;
          await DB.enrollByAdmin(id, cid, 0); close(); toast('تم الاشتراك', 'ok'); router.resolve();
        };
      },
    });
  };
}

/* ---------- الأكواد ---------- */
async function pageCodes() {
  loading(v());
  const codes = await DB.listCodes();
  const unused = codes.filter((c) => !c.used);
  v().innerHTML = `<div class="admin-head"><h1>أكواد الشحن</h1>
    <button class="btn sm" id="gen">${I.plus} توليد أكواد</button></div>
    <div class="stat-grid" style="margin-bottom:16px">
      <div class="stat"><div class="k">إجمالي</div><div class="v">${codes.length}</div></div>
      <div class="stat"><div class="k">غير مستخدمة</div><div class="v">${unused.length}</div></div>
      <div class="stat"><div class="k">مستخدمة</div><div class="v">${codes.length - unused.length}</div></div>
    </div>
    ${codes.length ? `<table class="table"><thead><tr><th>الكود</th><th>القيمة</th><th>الحالة</th><th>تاريخ</th></tr></thead><tbody>
      ${codes.slice(0, 200).map((c) => `<tr><td dir="ltr"><b>${esc(c.id)}</b></td><td>${money(c.value)}</td>
        <td>${c.used ? '<span class="badge gray">مستخدم</span>' : '<span class="badge ok">متاح</span>'}</td>
        <td class="tiny">${fmtDate(c.createdAt)}</td></tr>`).join('')}
    </tbody></table>` : `<div class="card">${emptyState(I.gift, 'لا توجد أكواد', 'ولّد دفعة أكواد للشحن.')}</div>`}`;
  $('#gen').onclick = () => {
    sheet({
      title: 'توليد أكواد',
      body: `<div class="grid2"><div class="field"><label>العدد</label><input class="input ltr" id="n" type="number" value="10"></div>
        <div class="field"><label>قيمة الكود (ج.م)</label><input class="input ltr" id="val" type="number" value="100"></div></div>
        <div class="field"><label>ملاحظة (اختياري)</label><input class="input" id="note" placeholder="دفعة يناير"></div>`,
      actions: `<button class="btn ghost grow" data-close>إلغاء</button><button class="btn grow" id="ok">توليد</button>`,
      onMount(el, close) {
        el.querySelector('#ok').onclick = async () => {
          const n = Math.min(500, Number(el.querySelector('#n').value || 0));
          const val = Number(el.querySelector('#val').value || 0);
          if (!n || !val) return toast('اكتب العدد والقيمة', 'err');
          const made = await DB.generateCodes(n, val, el.querySelector('#note').value.trim());
          close();
          sheet({
            title: 'الأكواد الجديدة',
            body: `<p class="small muted">انسخ الأكواد وسلّمها للطلاب.</p>
              <textarea class="textarea ltr" style="min-height:180px;margin-top:8px" readonly>${made.join('\n')}</textarea>`,
            actions: `<button class="btn grow" data-close>تم</button>`,
          });
          router.resolve();
        };
      },
    });
  };
}

/* ---------- طلبات الشحن ---------- */
async function pageRequests() {
  loading(v());
  const [reqs, users] = await Promise.all([DB.listTopups(), DB.listUsers()]);
  const pending = reqs.filter((r) => r.status === 'pending');
  const done = reqs.filter((r) => r.status !== 'pending');
  v().innerHTML = `<div class="admin-head"><h1>طلبات الشحن</h1></div>
    <div class="section-title">معلقة (${pending.length})</div>
    ${pending.length ? `<table class="table"><thead><tr><th>الطالب</th><th>المبلغ</th><th>رقم العملية</th><th>التاريخ</th><th></th></tr></thead><tbody>
      ${pending.map((r) => `<tr><td>${esc(studentName(users, r.uid))}</td><td><b>${money(r.amount)}</b></td>
        <td dir="ltr" class="tiny">${esc(r.ref || '—')}</td><td class="tiny">${fmtDateTime(r.createdAt)}</td>
        <td class="actions"><button class="btn xs ok" data-ok="${r.id}">موافقة</button>
        <button class="btn xs danger" data-no="${r.id}">رفض</button></td></tr>`).join('')}
    </tbody></table>` : `<div class="card">${emptyState(I.check, 'لا توجد طلبات معلقة')}</div>`}
    <div class="section-title">منتهية</div>
    ${done.length ? `<table class="table"><thead><tr><th>الطالب</th><th>المبلغ</th><th>الحالة</th><th>التاريخ</th></tr></thead><tbody>
      ${done.slice(0, 40).map((r) => `<tr><td>${esc(studentName(users, r.uid))}</td><td>${money(r.amount)}</td>
        <td><span class="badge ${r.status === 'approved' ? 'ok' : 'danger'}">${r.status === 'approved' ? 'تم' : 'مرفوض'}</span></td>
        <td class="tiny">${fmtDateTime(r.createdAt)}</td></tr>`).join('')}</tbody></table>` : '<p class="small muted">لا يوجد.</p>'}`;
  $$('[data-ok]').forEach((b) => (b.onclick = async () => {
    const r = pending.find((x) => x.id === b.dataset.ok);
    if (!(await confirmSheet(`إضافة ${money(r.amount)} لرصيد الطالب؟`, { ok: 'موافقة' }))) return;
    await DB.approveTopup(r); toast('تمت الموافقة', 'ok'); router.resolve();
  }));
  $$('[data-no]').forEach((b) => (b.onclick = async () => {
    await DB.setTopupStatus(b.dataset.no, 'rejected', uid); toast('تم الرفض'); router.resolve();
  }));
}

/* ---------- الحصص ---------- */
async function pageSessions() {
  loading(v());
  const [sessions, courses] = await Promise.all([DB.listSessions(), DB.listCourses()]);
  v().innerHTML = `<div class="admin-head"><h1>الحصص المباشرة</h1>
    <button class="btn sm" id="add">${I.plus} حصة</button></div>
    ${sessions.length ? `<table class="table"><thead><tr><th>الحصة</th><th>الكورس</th><th>الموعد</th><th></th></tr></thead><tbody>
      ${sessions.map((s) => `<tr><td><b>${esc(s.title)}</b></td>
        <td>${esc(courses.find((c) => c.id === s.courseId)?.title || '—')}</td>
        <td class="tiny">${fmtDateTime(s.startsAt)}</td>
        <td class="actions"><button class="btn xs danger" data-del="${s.id}">حذف</button></td></tr>`).join('')}
    </tbody></table>` : `<div class="card">${emptyState(I.video, 'لا توجد حصص', 'أضف حصة زووم وحدد موعدها.')}</div>`}`;
  $('#add').onclick = () => sessionForm();
  $$('[data-del]').forEach((b) => (b.onclick = async () => {
    if (await confirmSheet('حذف الحصة؟', { ok: 'حذف', danger: true })) { await DB.deleteSession(b.dataset.del); router.resolve(); }
  }));
}

/* ---------- المحتوى ---------- */
async function pageContent() {
  loading(v());
  const [banners, anns] = await Promise.all([DB.listBanners(), DB.listAnnouncements()]);
  v().innerHTML = `<div class="admin-head"><h1>البانرات والإعلانات</h1></div>
    <div class="section-title">البانرات <button class="btn xs sm" id="addB">${I.plus}</button></div>
    ${banners.length ? `<table class="table"><thead><tr><th>العنوان</th><th>الترتيب</th><th></th></tr></thead><tbody>
      ${banners.map((b) => `<tr><td>${esc(b.title || '—')}</td><td>${b.order || 0}</td>
        <td><button class="btn xs danger" data-bdel="${b.id}">حذف</button></td></tr>`).join('')}</tbody></table>` : '<p class="small muted">لا توجد بانرات.</p>'}

    <div class="section-title">الإعلانات <button class="btn xs sm" id="addA">${I.plus}</button></div>
    ${anns.length ? anns.map((a) => `<div class="card tight" style="margin-bottom:8px">
      <div class="row between"><b>${esc(a.title)}</b><button class="btn xs danger" data-adel="${a.id}">حذف</button></div>
      <p class="small muted">${esc(a.body)}</p></div>`).join('') : '<p class="small muted">لا توجد إعلانات.</p>'}`;

  $('#addB').onclick = () => {
    sheet({
      title: 'بانر جديد',
      body: `<div class="field"><label>العنوان</label><input class="input" id="t"></div>
        <div class="field"><label>رابط الصورة</label><input class="input ltr" id="u" placeholder="https://..."></div>
        <div class="field"><label>الترتيب</label><input class="input ltr" id="o" type="number" value="0"></div>`,
      actions: `<button class="btn ghost grow" data-close>إلغاء</button><button class="btn grow" id="ok">حفظ</button>`,
      onMount(el, close) {
        el.querySelector('#ok').onclick = async () => {
          await DB.saveBanner(null, { title: el.querySelector('#t').value.trim(), imageUrl: el.querySelector('#u').value.trim(), order: Number(el.querySelector('#o').value || 0), active: true });
          close(); router.resolve();
        };
      },
    });
  };
  $('#addA').onclick = () => {
    sheet({
      title: 'إعلان جديد',
      body: `<div class="field"><label>العنوان</label><input class="input" id="t"></div>
        <div class="field"><label>النص</label><textarea class="textarea" id="b"></textarea></div>
        <div class="field"><label>الصف</label><select class="select" id="g"><option value="all">كل الصفوف</option>
        ${GRADES().map((g) => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select></div>`,
      actions: `<button class="btn ghost grow" data-close>إلغاء</button><button class="btn grow" id="ok">نشر</button>`,
      onMount(el, close) {
        el.querySelector('#ok').onclick = async () => {
          await DB.saveAnnouncement(null, { title: el.querySelector('#t').value.trim(), body: el.querySelector('#b').value.trim(), gradeId: el.querySelector('#g').value });
          close(); toast('تم النشر', 'ok'); router.resolve();
        };
      },
    });
  };
  $$('[data-bdel]').forEach((b) => (b.onclick = async () => { await DB.deleteBanner(b.dataset.bdel); router.resolve(); }));
  $$('[data-adel]').forEach((b) => (b.onclick = async () => { await DB.deleteAnnouncement(b.dataset.adel); router.resolve(); }));
}

/* ---------- الإعدادات ---------- */
async function pageSettings() {
  loading(v());
  cfg = await DB.getAppConfig();
  const pay = cfg.paymob || {};
  const brand = cfg.brand || {};
  const settings = cfg.settings || {};
  v().innerHTML = `<div class="admin-head"><h1>الإعدادات</h1></div>
    <div class="card">
      <h3 style="font-size:15px;margin-bottom:10px">هوية المنصة</h3>
      <div class="grid2">
        <div class="field"><label>اسم المدرس</label><input class="input" id="bname" value="${esc(brand.name || BRAND.name)}"></div>
        <div class="field"><label>المادة</label><input class="input" id="bsub" value="${esc(brand.subject || BRAND.subject)}"></div>
      </div>
      <div class="field"><label>الجملة التعريفية</label><input class="input" id="btag" value="${esc(brand.tagline || BRAND.tagline)}"></div>
      <div class="field"><label>رابط الشعار</label><input class="input ltr" id="blogo" value="${esc(brand.logoUrl || '')}"></div>
      <div class="grid3">
        <div class="field"><label>اللون الأساسي</label><input class="input ltr" id="c1" value="${esc(brand.colors?.brand || BRAND.colors.brand)}"></div>
        <div class="field"><label>الغامق</label><input class="input ltr" id="c2" value="${esc(brand.colors?.brandDark || BRAND.colors.brandDark)}"></div>
        <div class="field"><label>الفاتح</label><input class="input ltr" id="c3" value="${esc(brand.colors?.brandSoft || BRAND.colors.brandSoft)}"></div>
      </div>
      <div class="field"><label>حد الأجهزة لكل طالب</label><input class="input ltr" id="devlimit" type="number" value="${settings.deviceLimit || 1}"></div>
      <button class="btn" id="saveBrand">حفظ الهوية</button>
    </div>

    <div class="card">
      <h3 style="font-size:15px;margin-bottom:10px">الدفع (Paymob)</h3>
      <div class="field"><label>API Key</label><input class="input ltr" id="pkey" value="${esc(pay.apiKey || '')}" placeholder="ضع المفتاح هنا"></div>
      <div class="grid2">
        <div class="field"><label>Integration ID (Card)</label><input class="input ltr" id="pint" value="${esc(pay.integrationId || '')}"></div>
        <div class="field"><label>Iframe ID</label><input class="input ltr" id="pifr" value="${esc(pay.iframeId || '')}"></div>
      </div>
      <div class="field"><label>HMAC Secret</label><input class="input ltr" id="phmac" value="${esc(pay.hmac || '')}"></div>
      <div class="field"><label>باقات الشحن (مبلغ | رابط دفع لكل سطر)</label>
        <textarea class="textarea" id="ppkgs" placeholder="100 | https://accept.paymob.com/...">${(pay.packages || []).map((p) => `${p.amount} | ${p.url || ''}`).join('\n')}</textarea>
        <div class="help">روابط الدفع بتتولد من لوحة Paymob. الطالب بيدفع وبيتبعتلك طلب للموافقة.</div></div>
      <button class="btn" id="savePay">حفظ إعدادات الدفع</button>
    </div>

    <div class="card">
      <h3 style="font-size:15px;margin-bottom:10px">حساب المدرس</h3>
      <p class="small muted" style="margin-bottom:10px">تغيير كلمة المرور</p>
      <div class="field"><label>كلمة المرور الحالية</label><input class="input ltr" id="oldp" type="password"></div>
      <div class="field"><label>كلمة المرور الجديدة</label><input class="input ltr" id="newp" type="password"></div>
      <button class="btn" id="savePass">تغيير</button>
    </div>`;

  $('#saveBrand').onclick = async () => {
    await DB.saveAppConfig({
      brand: {
        name: $('#bname').value.trim(), subject: $('#bsub').value.trim(), tagline: $('#btag').value.trim(),
        logoUrl: $('#blogo').value.trim(),
        colors: { brand: $('#c1').value.trim(), brandDark: $('#c2').value.trim(), brandSoft: $('#c3').value.trim(), accent: '#00b8d9' },
      },
      settings: { deviceLimit: Number($('#devlimit').value || 1) },
    });
    cfg = await DB.getAppConfig(); applyBrand(cfg); toast('تم الحفظ', 'ok');
  };
  $('#savePay').onclick = async () => {
    const pkgs = $('#ppkgs').value.split('\n').map((l) => l.split('|')).filter((p) => p[0])
      .map((p) => ({ amount: Number(p[0].trim()), url: (p[1] || '').trim() }));
    await DB.saveAppConfig({ paymob: { apiKey: $('#pkey').value.trim(), integrationId: $('#pint').value.trim(), iframeId: $('#pifr').value.trim(), hmac: $('#phmac').value.trim(), packages: pkgs } });
    toast('تم الحفظ', 'ok');
  };
  $('#savePass').onclick = async () => {
    try {
      const user = auth.currentUser;
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, $('#oldp').value));
      await updatePassword(user, $('#newp').value);
      toast('تم تغيير كلمة المرور', 'ok');
    } catch (e) { toast('تعذّر التغيير: ' + (e.message || ''), 'err'); }
  };
}

/* ---------- التشغيل ---------- */
(async function boot() {
  try { cfg = await DB.getAppConfig(); } catch (e) {}
  applyBrand(cfg);
  onAuthStateChanged(auth, async (user) => {
    if (!user) { renderLogin(); return; }
    uid = user.uid;
    const admin = await DB.isAdminUid(uid).catch(() => false);
    if (!admin) { renderNotAdmin(); return; }
    cfg = await DB.getAppConfig();
    renderShell();
  });
})();
