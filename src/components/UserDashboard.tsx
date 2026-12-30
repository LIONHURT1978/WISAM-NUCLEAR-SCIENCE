import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Printer, Trash2 } from 'lucide-react';
import { db, handleFirestoreError, OperationType, signInWithGoogle } from '../firebase';
import { ACADEMIC_COURSES } from '../data/catalog';
import { ENCYCLOPEDIA_SECTIONS } from '../data/encyclopedia';
import type { LanguageCode } from '../data/types';

interface UserDashboardProps {
  user: User | null;
  authReady: boolean;
  lang: LanguageCode;
}

interface BookmarkDoc {
  id: string;
  itemType: string;
  itemId: string;
  title: string;
  listName?: string;
}

interface ReadingListDoc {
  id: string;
  name: string;
  description?: string;
  itemCount: number;
}

interface NoteDoc {
  id: string;
  targetId: string;
  targetTitle: string;
  content: string;
}

interface ProgressDoc {
  id: string;
  courseId: string;
  courseTitle: string;
  completedLessons: number;
  totalLessons: number;
  quizScore: number;
  certificateCode?: string;
  passed: boolean;
}

export function UserDashboard({ user, authReady, lang }: UserDashboardProps) {
  const [activeTab, setActiveTab] = useState<'profile' | 'bookmarks' | 'notes' | 'courses' | 'submit'>('profile');
  const [loadingData, setLoadingData] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Profile fields
  const [displayName, setDisplayName] = useState('');
  const [institution, setInstitution] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [bio, setBio] = useState('');

  // User data
  const [bookmarks, setBookmarks] = useState<BookmarkDoc[]>([]);
  const [readingLists, setReadingLists] = useState<ReadingListDoc[]>([]);
  const [notes, setNotes] = useState<NoteDoc[]>([]);
  const [progress, setProgress] = useState<ProgressDoc[]>([]);

  // Forms
  const [newListName, setNewListName] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  // Submission form
  const [subSection, setSubSection] = useState('fundamentals');
  const [subTitle, setSubTitle] = useState('');
  const [subSummary, setSubSummary] = useState('');
  const [subUrl, setSubUrl] = useState('');

  // Quiz state
  const [quizCourseId, setQuizCourseId] = useState<string | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [activeCert, setActiveCert] = useState<ProgressDoc | null>(null);

  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;

    async function loadUserWorkspace() {
      if (!user) return;
      setLoadingData(true);
      try {
        const profSnap = await getDoc(doc(db, 'users', user.uid));
        if (cancelled) return;
        if (profSnap.exists()) {
          const d = profSnap.data();
          setDisplayName(d.displayName || user.displayName || '');
          setInstitution(d.institution || '');
          setSpecialization(d.specialization || '');
          setBio(d.bio || '');
        } else {
          setDisplayName(user.displayName || user.email?.split('@')[0] || 'باحث');
        }

        const [bmSnap, rlSnap, ntSnap, prSnap] = await Promise.all([
          getDocs(query(collection(db, 'users', user.uid, 'bookmarks'), limit(50))),
          getDocs(query(collection(db, 'users', user.uid, 'readingLists'), limit(20))),
          getDocs(query(collection(db, 'users', user.uid, 'notes'), limit(30))),
          getDocs(query(collection(db, 'users', user.uid, 'progress'), limit(20))),
        ]);
        if (cancelled) return;
        setBookmarks(bmSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BookmarkDoc, 'id'>) })));
        setReadingLists(rlSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReadingListDoc, 'id'>) })));
        setNotes(ntSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NoteDoc, 'id'>) })));
        setProgress(prSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProgressDoc, 'id'>) })));
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
      } finally {
        if (!cancelled) setLoadingData(false);
      }
    }

    loadUserWorkspace();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setStatusMsg('');
    const cleanName = displayName.trim().slice(0, 120) || 'باحث';
    try {
      const ref = doc(db, 'users', user.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          displayName: cleanName,
          institution: institution.trim().slice(0, 160),
          specialization: specialization.trim().slice(0, 120),
          preferredLang: lang,
          bio: bio.trim().slice(0, 600),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          uid: user.uid,
          displayName: cleanName,
          email: user.email || '',
          institution: institution.trim().slice(0, 160),
          specialization: specialization.trim().slice(0, 120),
          preferredLang: lang,
          bio: bio.trim().slice(0, 600),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setStatusMsg('تم حفظ الملف الشخصي بنجاح.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }
  }

  async function createReadingList(e: FormEvent) {
    e.preventDefault();
    if (!user || !newListName.trim()) return;
    const listId = `list_${Date.now()}`;
    try {
      await setDoc(doc(db, 'users', user.uid, 'readingLists', listId), {
        userId: user.uid,
        name: newListName.trim().slice(0, 100),
        itemCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setReadingLists((prev) => [...prev, { id: listId, name: newListName.trim(), itemCount: 0 }]);
      setNewListName('');
      setStatusMsg('تم إنشاء قائمة القراءة.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/readingLists/${listId}`);
    }
  }

  async function removeBookmark(bmId: string) {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'bookmarks', bmId));
      setBookmarks((prev) => prev.filter((b) => b.id !== bmId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/bookmarks/${bmId}`);
    }
  }

  async function addNote(e: FormEvent) {
    e.preventDefault();
    if (!user || !noteTitle.trim() || !noteContent.trim()) return;
    const noteId = `note_${Date.now()}`;
    try {
      await setDoc(doc(db, 'users', user.uid, 'notes', noteId), {
        userId: user.uid,
        targetId: noteId,
        targetTitle: noteTitle.trim().slice(0, 240),
        content: noteContent.trim().slice(0, 4000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNotes((prev) => [
        ...prev,
        { id: noteId, targetId: noteId, targetTitle: noteTitle.trim(), content: noteContent.trim() },
      ]);
      setNoteTitle('');
      setNoteContent('');
      setStatusMsg('تم حفظ الملاحظة البحثية.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/notes/${noteId}`);
    }
  }

  async function removeNote(noteId: string) {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'notes', noteId));
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/notes/${noteId}`);
    }
  }

  async function submitQuiz(courseId: string) {
    if (!user) return;
    const course = ACADEMIC_COURSES.find((c) => c.id === courseId);
    if (!course) return;
    let correct = 0;
    course.quiz.forEach((q, idx) => {
      if (quizAnswers[idx] === q.correctIndex) correct += 1;
    });
    const score = Math.round((correct / course.quiz.length) * 100);
    const passed = score >= 67;
    const certCode = passed ? `WNS-${courseId.toUpperCase().slice(0, 6)}-${Date.now().toString().slice(-6)}` : '';
    try {
      const ref = doc(db, 'users', user.uid, 'progress', course.id);
      const snap = await getDoc(ref);
      const payload = {
        userId: user.uid,
        courseId: course.id,
        courseTitle: course.titleAr,
        completedLessons: course.lessons.length,
        totalLessons: course.lessons.length,
        quizScore: score,
        certificateCode: certCode,
        passed,
        updatedAt: serverTimestamp(),
      };
      if (snap.exists()) {
        await updateDoc(ref, {
          completedLessons: course.lessons.length,
          quizScore: score,
          certificateCode: certCode,
          passed,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, payload);
      }
      const nextDoc: ProgressDoc = {
        id: course.id,
        courseId: course.id,
        courseTitle: course.titleAr,
        completedLessons: course.lessons.length,
        totalLessons: course.lessons.length,
        quizScore: score,
        certificateCode: certCode,
        passed,
      };
      setProgress((prev) => [...prev.filter((p) => p.id !== course.id), nextDoc]);
      if (passed) setActiveCert(nextDoc);
      setStatusMsg(passed ? `مبروك! اجتزت الاختبار بنتيجة ${score}% وتم إصدار شهادة الإتمام.` : `حصلت على ${score}%. يمكنك إعادة المحاولة.`);
      setQuizCourseId(null);
      setQuizAnswers({});
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/progress/${course.id}`);
    }
  }

  async function submitArticleDraft(e: FormEvent) {
    e.preventDefault();
    if (!user || subTitle.trim().length < 3 || subSummary.trim().length < 10) return;
    const subId = `sub_${Date.now()}`;
    try {
      await setDoc(doc(db, 'submissions', subId), {
        authorId: user.uid,
        authorName: (displayName || user.displayName || 'باحث').slice(0, 120),
        sectionId: subSection,
        title: subTitle.trim().slice(0, 240),
        summary: subSummary.trim().slice(0, 1200),
        sourceUrl: subUrl.trim().slice(0, 500),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSubTitle('');
      setSubSummary('');
      setSubUrl('');
      setStatusMsg('تم إرسال مساهمتك بنجاح إلى لجنة المراجعة العلمية.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `submissions/${subId}`);
    }
  }

  if (!authReady) {
    return <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-slate-500">جاري التحقق من الجلسة...</div>;
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-lg border border-slate-200 bg-white p-8">
          <h1 className="text-2xl font-bold text-[#0B172A]">لوحة الباحث والمستخدم</h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            سجّل الدخول بحساب Google لحفظ المقالات والأبحاث، وإنشاء قوائم القراءة والملاحظات الخاصة، واجتياز الاختبارات للحصول على شهادات إتمام تعليمية داخلية.
          </p>
          <button
            type="button"
            onClick={() => signInWithGoogle()}
            className="mt-6 inline-flex items-center justify-center rounded-md bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1E40AF]"
          >
            تسجيل الدخول باستخدام Google
          </button>
          <p className="mt-4 text-xs text-slate-500">
            لا يُسمح بالتسجيل كمدير من الواجهة العامة؛ تدار صلاحيات الإدارة حصرياً عبر الخادم.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8]">{user.email}</p>
          <h1 className="mt-1 text-3xl font-bold text-[#0B172A]">حسابي البحثي</h1>
        </div>
        {statusMsg && <p className="text-xs font-medium text-[#1D4ED8]">{statusMsg}</p>}
      </div>

      <div className="mb-6 flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-1.5 w-fit">
        {[
          { id: 'profile', label: 'الملف الشخصي' },
          { id: 'bookmarks', label: `المحفوظات والقوائم (${bookmarks.length})` },
          { id: 'notes', label: `الملاحظات (${notes.length})` },
          { id: 'courses', label: 'الدورات والشهادات' },
          { id: 'submit', label: 'إرسال مساهمة علمية' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as typeof activeTab)}
            className={`rounded-md px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 ${
              activeTab === t.id ? 'bg-[#0B172A] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loadingData && <p className="mb-4 text-xs text-slate-500">جاري تحديث بياناتك السحابية...</p>}

      {activeTab === 'profile' && (
        <form onSubmit={saveProfile} className="max-w-2xl space-y-4 rounded-lg border border-slate-200 bg-white p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">الاسم الكامل</span>
              <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" required />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">الجامعة / المؤسسة البحثية</span>
              <input value={institution} onChange={(e) => setInstitution(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </label>
          </div>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">التخصص الدقيق</span>
            <input value={specialization} onChange={(e) => setSpecialization(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">نبذة أكاديمية</span>
            <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <button type="submit" className="rounded-md bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF]">
            حفظ الملف الشخصي
          </button>
        </form>
      )}

      {activeTab === 'bookmarks' && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-[#0B172A]">العناصر المحفوظة</h2>
            {bookmarks.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">لم تحفظ أي مقالات أو أبحاث أو جامعات بعد.</p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {bookmarks.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <p className="font-medium text-[#0B172A]">{b.title}</p>
                      <p className="text-xs text-slate-500">{b.itemType}</p>
                    </div>
                    <button type="button" onClick={() => removeBookmark(b.id)} className="text-slate-400 hover:text-red-600" aria-label="حذف">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-[#0B172A]">قوائم القراءة</h2>
            <form onSubmit={createReadingList} className="mt-3 flex gap-2">
              <input value={newListName} onChange={(e) => setNewListName(e.target.value)} placeholder="اسم قائمة قراءة جديدة..." className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm" />
              <button type="submit" className="rounded-md bg-[#0B172A] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0">إضافة</button>
            </form>
            <ul className="mt-4 divide-y divide-slate-100">
              {readingLists.map((rl) => (
                <li key={rl.id} className="py-2.5 text-sm font-medium text-[#0B172A]">{rl.name}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {activeTab === 'notes' && (
        <div className="grid gap-6 md:grid-cols-2">
          <form onSubmit={addNote} className="space-y-3 rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-[#0B172A]">إضافة ملاحظة دراسية جديدة</h2>
            <input value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} placeholder="عنوان المقال أو الفصل..." className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" required />
            <textarea rows={4} value={noteContent} onChange={(e) => setNoteContent(e.target.value)} placeholder="اكتب ملاحظاتك والمعادلات أو المراجع..." className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" required />
            <button type="submit" className="rounded-md bg-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white">حفظ الملاحظة</button>
          </form>
          <div className="space-y-3">
            {notes.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500">لا توجد ملاحظات مسجلة بعد.</div>
            ) : (
              notes.map((n) => (
                <div key={n.id} className="rounded-lg border border-slate-200 bg-white p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-[#0B172A]">{n.targetTitle}</h3>
                    <button type="button" onClick={() => removeNote(n.id)} className="text-slate-400 hover:text-red-600" aria-label="حذف">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-sm text-slate-600">{n.content}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'courses' && (
        <div className="space-y-6">
          {activeCert && (
            <div className="rounded-lg border-2 border-[#0B172A] bg-white p-8 text-center">
              <p className="text-xs font-mono text-[#1D4ED8]">WISAM NUCLEAR SCIENCE — INTERNAL COMPLETION CERTIFICATE</p>
              <h3 className="mt-3 text-2xl font-bold text-[#0B172A]">شهادة إتمام تعليمية داخلية</h3>
              <p className="mt-4 text-sm text-slate-600">تشهد موسوعة وسام للعلوم النووية بأن الباحث/الطالب</p>
              <p className="mt-1 text-xl font-bold text-[#0B172A]">{displayName || user.displayName}</p>
              <p className="mt-3 text-sm text-slate-600">قد أتمّ بنجاح دورة: <strong>{activeCert.courseTitle}</strong></p>
              <p className="mt-2 font-mono text-xs text-slate-500">
                Score: {activeCert.quizScore}% · Code: {activeCert.certificateCode}
              </p>
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print mt-5 inline-flex items-center gap-2 rounded-md bg-[#0B172A] px-4 py-2 text-xs font-semibold text-white"
              >
                <Printer className="h-4 w-4" /> طباعة الشهادة
              </button>
            </div>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            {ACADEMIC_COURSES.map((course) => {
              const p = progress.find((x) => x.courseId === course.id);
              return (
                <div key={course.id} className="rounded-lg border border-slate-200 bg-white p-6">
                  <p className="text-xs text-[#1D4ED8]">{course.levelAr}</p>
                  <h3 className="mt-1 text-lg font-bold text-[#0B172A]">{course.titleAr}</h3>
                  <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                    {course.lessons.map((l) => (
                      <li key={l.titleAr}>· {l.titleAr} ({l.durationMin} دقيقة)</li>
                    ))}
                  </ul>
                  {p && (
                    <p className="mt-3 text-xs font-medium text-[#0B172A]">
                      النتيجة السابقة: <span className="font-mono tabular-nums">{p.quizScore}%</span> — {p.passed ? 'ناجح' : 'بحاجة لإعادة'}
                    </p>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setQuizCourseId(course.id);
                        setQuizAnswers({});
                      }}
                      className="rounded-md bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white"
                    >
                      بدء اختبار المعرفة
                    </button>
                    {p?.passed && (
                      <button
                        type="button"
                        onClick={() => setActiveCert(p)}
                        className="rounded-md border border-slate-300 px-4 py-2 text-xs font-medium text-[#0B172A]"
                      >
                        عرض الشهادة
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {quizCourseId && (
            <div className="rounded-lg border border-[#1D4ED8] bg-white p-6">
              {(() => {
                const c = ACADEMIC_COURSES.find((x) => x.id === quizCourseId);
                if (!c) return null;
                return (
                  <div className="space-y-5">
                    <h3 className="text-lg font-bold text-[#0B172A]">اختبار المعرفة: {c.titleAr}</h3>
                    {c.quiz.map((q, qIdx) => (
                      <div key={qIdx} className="space-y-2 border-t border-slate-100 pt-4">
                        <p className="text-sm font-semibold text-[#0B172A]">{qIdx + 1}. {q.questionAr}</p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {q.optionsAr.map((opt, oIdx) => (
                            <label key={oIdx} className="flex items-center gap-2 rounded border border-slate-200 p-2.5 text-xs cursor-pointer hover:bg-slate-50">
                              <input
                                type="radio"
                                name={`q-${qIdx}`}
                                checked={quizAnswers[qIdx] === oIdx}
                                onChange={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                              />
                              <span>{opt}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                    <div className="flex gap-3">
                      <button type="button" onClick={() => submitQuiz(c.id)} className="rounded-md bg-[#0B172A] px-5 py-2 text-xs font-semibold text-white">
                        تصحيح وإصدار الشهادة
                      </button>
                      <button type="button" onClick={() => setQuizCourseId(null)} className="rounded-md border border-slate-300 px-4 py-2 text-xs text-slate-600">
                        إلغاء
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {activeTab === 'submit' && (
        <form onSubmit={submitArticleDraft} className="max-w-2xl space-y-4 rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-[#0B172A]">إرسال مقال أو مرجع علمي للمراجعة التحريرية</h2>
          <p className="text-xs text-slate-500">تُراجع جميع المساهمات يدوياً من قبل هيئة التحرير قبل نشرها في الموسوعة.</p>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">القسم العلمي</span>
            <select value={subSection} onChange={(e) => setSubSection(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
              {ENCYCLOPEDIA_SECTIONS.map((s) => (
                <option key={s.id} value={s.id}>{s.order}. {s.titleAr}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">عنوان المقال أو المرجع</span>
            <input value={subTitle} onChange={(e) => setSubTitle(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" required minLength={3} />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">الملخص العلمي</span>
            <textarea rows={4} value={subSummary} onChange={(e) => setSubSummary(e.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" required minLength={10} />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-700">رابط المصدر الرسمي أو DOI</span>
            <input type="url" value={subUrl} onChange={(e) => setSubUrl(e.target.value)} placeholder="https://..." className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" dir="ltr" />
          </label>
          <button type="submit" className="rounded-md bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white">
            إرسال للمراجعة العلمية
          </button>
        </form>
      )}
    </section>
  );
}
