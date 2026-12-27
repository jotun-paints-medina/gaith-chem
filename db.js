/* طبقة البيانات — كل عمليات Firestore في مكان واحد */
import {
  db, auth, collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc,
  deleteDoc, query, where, orderBy, limit, onSnapshot, runTransaction,
  serverTimestamp, increment, writeBatch,
} from './firebase.js';

const C = {
  config: 'config', users: 'users', courses: 'courses', lessons: 'lessons',
  quizzes: 'quizzes', enrollments: 'enrollments', codes: 'codes',
  topups: 'topupRequests', attempts: 'attempts', sessions: 'sessions',
  banners: 'banners', announcements: 'announcements', progress: 'progress',
};

export const cols = C;

/* ---------- إعدادات عامة ---------- */
export async function getAppConfig() {
  const snap = await getDoc(doc(db, C.config, 'app'));
  return snap.exists() ? snap.data() : {};
}
export async function saveAppConfig(data) {
  await setDoc(doc(db, C.config, 'app'), data, { merge: true });
}
export async function getAdminUids() {
  const snap = await getDoc(doc(db, C.config, 'admins'));
  return snap.exists() ? (snap.data().uids || []) : [];
}
export async function isAdminUid(uid) {
  if (!uid) return false;
  const uids = await getAdminUids();
  return uids.includes(uid);
}

/* ---------- الطلاب ---------- */
export async function getUser(uid) {
  const snap = await getDoc(doc(db, C.users, uid));
  return snap.exists() ? { id: uid, ...snap.data() } : null;
}
export async function createUser(uid, data) {
  await setDoc(doc(db, C.users, uid), {
    phone: data.phone || '', name: data.name || '', gradeId: data.gradeId || '',
    wallet: 0, blocked: false, devices: data.devices || [],
    createdAt: serverTimestamp(), lastSeen: serverTimestamp(),
  });
}
export async function updateUser(uid, data) {
  await updateDoc(doc(db, C.users, uid), { ...data, lastSeen: serverTimestamp() });
}
export async function listUsers({ gradeId } = {}) {
  const q = gradeId
    ? query(collection(db, C.users), where('gradeId', '==', gradeId))
    : collection(db, C.users);
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

/* ---------- الكورسات والدروس ---------- */
export async function listCourses(gradeId) {
  const q = gradeId
    ? query(collection(db, C.courses), where('gradeId', '==', gradeId))
    : collection(db, C.courses);
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.title).localeCompare(String(b.title), 'ar'));
}
export async function getCourse(id) {
  const snap = await getDoc(doc(db, C.courses, id));
  return snap.exists() ? { id, ...snap.data() } : null;
}
export async function saveCourse(id, data) {
  if (id) return updateDoc(doc(db, C.courses, id), data);
  return addDoc(collection(db, C.courses), { ...data, createdAt: serverTimestamp() });
}
export async function deleteCourse(id) { await deleteDoc(doc(db, C.courses, id)); }

export async function listLessons(courseId) {
  const q = query(collection(db, C.lessons), where('courseId', '==', courseId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.order || 0) - (b.order || 0));
}
export async function saveLesson(id, data) {
  if (id) return updateDoc(doc(db, C.lessons, id), data);
  return addDoc(collection(db, C.lessons), { ...data, createdAt: serverTimestamp() });
}
export async function deleteLesson(id) { await deleteDoc(doc(db, C.lessons, id)); }

/* ---------- الاشتراكات ---------- */
export const enrollmentId = (uid, courseId) => `${uid}_${courseId}`;
export async function isEnrolled(uid, courseId) {
  if (!uid || !courseId) return false;
  const snap = await getDoc(doc(db, C.enrollments, enrollmentId(uid, courseId)));
  return snap.exists();
}
export async function listEnrollments(uid) {
  const snap = await getDocs(query(collection(db, C.enrollments), where('uid', '==', uid)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
export async function listCourseEnrollments(courseId) {
  const snap = await getDocs(query(collection(db, C.enrollments), where('courseId', '==', courseId)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
export async function enrollFree(uid, courseId) {
  await setDoc(doc(db, C.enrollments, enrollmentId(uid, courseId)), {
    uid, courseId, price: 0, createdAt: serverTimestamp(),
  });
}
export async function enrollByAdmin(uid, courseId, price = 0) {
  await setDoc(doc(db, C.enrollments, enrollmentId(uid, courseId)), {
    uid, courseId, price, by: 'admin', createdAt: serverTimestamp(),
  });
}
export async function unenroll(uid, courseId) {
  await deleteDoc(doc(db, C.enrollments, enrollmentId(uid, courseId)));
}

/* شراء كورس من المحفظة — معاملة واحدة: خصم + اشتراك */
export async function purchaseCourse(uid, courseId) {
  const courseRef = doc(db, C.courses, courseId);
  const userRef = doc(db, C.users, uid);
  const enrRef = doc(db, C.enrollments, enrollmentId(uid, courseId));
  await runTransaction(db, async (tx) => {
    const [cs, us, es] = await Promise.all([tx.get(courseRef), tx.get(userRef), tx.get(enrRef)]);
    if (es.exists()) throw new Error('أنت مشترك بالفعل في هذا الكورس');
    if (!cs.exists()) throw new Error('الكورس غير موجود');
    const price = Number(cs.data().price || 0);
    const wallet = Number(us.data().wallet || 0);
    if (wallet < price) throw new Error('رصيد المحفظة غير كافٍ');
    tx.set(enrRef, { uid, courseId, price, createdAt: serverTimestamp() });
    tx.update(userRef, { wallet: wallet - price, lastPurchase: { courseId, at: Date.now() } });
  });
}

/* ---------- المحفظة والأكواد ---------- */
export async function redeemCode(uid, rawCode) {
  const codeId = String(rawCode).trim().toUpperCase();
  const codeRef = doc(db, C.codes, codeId);
  const userRef = doc(db, C.users, uid);
  await runTransaction(db, async (tx) => {
    const [cs, us] = await Promise.all([tx.get(codeRef), tx.get(userRef)]);
    if (!cs.exists()) throw new Error('الكود غير صحيح');
    const code = cs.data();
    if (code.used) throw new Error('هذا الكود مستخدم بالفعل');
    const value = Number(code.value || 0);
    tx.update(codeRef, { used: true, usedBy: uid, usedAt: serverTimestamp() });
    tx.update(userRef, {
      wallet: Number(us.data().wallet || 0) + value,
      lastTopup: { codeId, amount: value, at: Date.now() },
    });
  });
}
export async function generateCodes(count, value, note = '') {
  const batch = writeBatch(db);
  const made = [];
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let i = 0; i < count; i++) {
    let code = '';
    for (let j = 0; j < 10; j++) code += chars[Math.floor(Math.random() * chars.length)];
    const ref = doc(db, C.codes, code);
    batch.set(ref, { value: Number(value), used: false, note, createdAt: serverTimestamp() });
    made.push(code);
  }
  await batch.commit();
  return made;
}
export async function listCodes(onlyUnused = false) {
  const snap = await getDocs(collection(db, C.codes));
  const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  return onlyUnused ? all.filter((c) => !c.used) : all;
}
export async function listTopups(uid = null) {
  const q = uid
    ? query(collection(db, C.topups), where('uid', '==', uid))
    : collection(db, C.topups);
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}
export async function createTopup(uid, data) {
  return addDoc(collection(db, C.topups), {
    uid, status: 'pending', createdAt: serverTimestamp(), ...data,
  });
}
export async function setTopupStatus(id, status, adminUid) {
  await updateDoc(doc(db, C.topups, id), { status, reviewedBy: adminUid, reviewedAt: serverTimestamp() });
}
/* موافقة الإدارة على طلب شحن: زيادة الرصيد + تعليم الطلب */
export async function approveTopup(request) {
  const userRef = doc(db, C.users, request.uid);
  const reqRef = doc(db, C.topups, request.id);
  await runTransaction(db, async (tx) => {
    const us = await tx.get(userRef);
    if (!us.exists()) throw new Error('الطالب غير موجود');
    tx.update(userRef, { wallet: Number(us.data().wallet || 0) + Number(request.amount || 0) });
    tx.update(reqRef, { status: 'approved', reviewedAt: serverTimestamp() });
  });
}

/* ---------- الاختبارات ---------- */
export async function listQuizzes(courseId) {
  const q = courseId
    ? query(collection(db, C.quizzes), where('courseId', '==', courseId))
    : collection(db, C.quizzes);
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
export async function getQuiz(id) {
  const snap = await getDoc(doc(db, C.quizzes, id));
  return snap.exists() ? { id, ...snap.data() } : null;
}
export async function saveQuiz(id, data) {
  if (id) return updateDoc(doc(db, C.quizzes, id), data);
  return addDoc(collection(db, C.quizzes), { ...data, createdAt: serverTimestamp() });
}
export async function deleteQuiz(id) { await deleteDoc(doc(db, C.quizzes, id)); }

export async function submitAttempt(uid, quiz, answers) {
  let score = 0, total = 0;
  (quiz.questions || []).forEach((q, i) => {
    const pts = Number(q.points || 1);
    total += pts;
    if (Number(answers[i]) === Number(q.correct)) score += pts;
  });
  const doc1 = await addDoc(collection(db, C.attempts), {
    uid, quizId: quiz.id, courseId: quiz.courseId || '', title: quiz.title || '',
    score, total, answers, createdAt: serverTimestamp(),
  });
  return { id: doc1.id, score, total };
}
export async function listAttempts(uid = null) {
  const q = uid ? query(collection(db, C.attempts), where('uid', '==', uid)) : collection(db, C.attempts);
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

/* ---------- الحصص المباشرة ---------- */
export async function listSessions(courseId = null) {
  const q = courseId
    ? query(collection(db, C.sessions), where('courseId', '==', courseId))
    : collection(db, C.sessions);
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.startsAt?.seconds || 0) - (b.startsAt?.seconds || 0));
}
export async function saveSession(id, data) {
  if (id) return updateDoc(doc(db, C.sessions, id), data);
  return addDoc(collection(db, C.sessions), { ...data, createdAt: serverTimestamp() });
}
export async function deleteSession(id) { await deleteDoc(doc(db, C.sessions, id)); }

/* ---------- البانرات والإعلانات ---------- */
export async function listBanners() {
  const snap = await getDocs(collection(db, C.banners));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    .filter((b) => b.active !== false).sort((a, b) => (a.order || 0) - (b.order || 0));
}
export async function saveBanner(id, data) {
  if (id) return updateDoc(doc(db, C.banners, id), data);
  return addDoc(collection(db, C.banners), { ...data, createdAt: serverTimestamp() });
}
export async function deleteBanner(id) { await deleteDoc(doc(db, C.banners, id)); }

export async function listAnnouncements(gradeId = null) {
  const snap = await getDocs(collection(db, C.announcements));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
    .filter((a) => !a.gradeId || a.gradeId === gradeId || a.gradeId === 'all')
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}
export async function saveAnnouncement(id, data) {
  if (id) return updateDoc(doc(db, C.announcements, id), data);
  return addDoc(collection(db, C.announcements), { ...data, createdAt: serverTimestamp() });
}
export async function deleteAnnouncement(id) { await deleteDoc(doc(db, C.announcements, id)); }

/* ---------- التقدم ---------- */
export async function markWatched(uid, courseId, lessonId, seconds = 0) {
  const id = `${uid}_${lessonId}`;
  await setDoc(doc(db, C.progress, id), {
    uid, courseId, lessonId, seconds, completed: true, updatedAt: serverTimestamp(),
  }, { merge: true });
}
export async function listProgress(uid) {
  const snap = await getDocs(query(collection(db, C.progress), where('uid', '==', uid)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
