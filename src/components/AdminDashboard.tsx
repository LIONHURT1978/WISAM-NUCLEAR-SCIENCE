import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Check, RefreshCw, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, isAdminUser, OperationType } from '../firebase';
import { ENCYCLOPEDIA_SECTIONS, INITIAL_ARTICLES } from '../data/encyclopedia';
import {
  GLOSSARY_ENTRIES,
  GLOBAL_UNIVERSITIES,
  INTERNATIONAL_ORGANIZATIONS,
  RESEARCH_PAPERS,
  SCIENTIFIC_NEWS,
} from '../data/catalog';
import type { EncyclopediaArticle } from '../data/types';

interface AdminDashboardProps {
  user: User | null;
  articles: EncyclopediaArticle[];
  onDataMutated: () => void;
}

interface SubmissionDoc {
  id: string;
  authorName: string;
  sectionId: string;
  title: string;
  summary: string;
  sourceUrl?: string;
  status: string;
}

interface CommentDoc {
  id: string;
  articleId: string;
  authorName: string;
  body: string;
  status: string;
}

interface AuditLogDoc {
  id: string;
  actorEmail?: string;
  action: string;
  target: string;
}

export function AdminDashboard({ user, articles, onDataMutated }: AdminDashboardProps) {
  const isAdmin = isAdminUser(user);
  const [tab, setTab] = useState<'overview' | 'articles' | 'submissions' | 'comments' | 'settings' | 'logs'>('overview');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const [submissions, setSubmissions] = useState<SubmissionDoc[]>([]);
  const [comments, setComments] = useState<CommentDoc[]>([]);
  const [logs, setLogs] = useState<AuditLogDoc[]>([]);

  // New Article form
  const [artSection, setArtSection] = useState('fundamentals');
  const [artTitleAr, setArtTitleAr] = useState('');
  const [artTitleEn, setArtTitleEn] = useState('');
  const [artSummary, setArtSummary] = useState('');
  const [artBody, setArtBody] = useState('');
  const [artSource, setArtSource] = useState('');
  const [artUrl, setArtUrl] = useState('');

  // Site settings
  const [announcementAr, setAnnouncementAr] = useState('');
  const [announcementActive, setAnnouncementActive] = useState(false);

  async function logAdminAction(action: string, target: string) {
    if (!user) return;
    const logId = `log_${Date.now()}`;
    await setDoc(doc(db, 'auditLogs', logId), {
      actorId: user.uid,
      actorEmail: user.email || '',
      action: action.slice(0, 120),
      target: target.slice(0, 240),
      createdAt: serverTimestamp(),
    });
  }

  async function loadAdminQueues() {
    if (!isAdmin) return;
    try {
      const [subSnap, cmtSnap, logSnap] = await Promise.all([
        getDocs(query(collection(db, 'submissions'), limit(50))),
        getDocs(query(collection(db, 'comments'), limit(50))),
        getDocs(query(collection(db, 'auditLogs'), limit(50))),
      ]);
      setSubmissions(subSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SubmissionDoc, 'id'>) })));
      setComments(cmtSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommentDoc, 'id'>) })));
      setLogs(logSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogDoc, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin-queues');
    }
  }

  useEffect(() => {
    if (isAdmin) {
      loadAdminQueues();
    }
  }, [isAdmin]);

  async function syncCatalogToFirestore() {
    if (!isAdmin || busy) return;
    setBusy(true);
    setNotice('');
    try {
      // Seed verified reference catalog explicitly from admin action (never on mount)
      for (const a of INITIAL_ARTICLES) {
        await setDoc(doc(db, 'articles', a.id), {
          sectionId: a.sectionId,
          bookTitle: a.bookTitle,
          chapterTitle: a.chapterTitle,
          titleAr: a.titleAr,
          titleEn: a.titleEn,
          summaryAr: a.summaryAr,
          bodyAr: a.bodyAr,
          equations: a.equations || [],
          contentType: a.contentType,
          reviewStatus: a.reviewStatus,
          status: a.status,
          authorName: a.authorName,
          sourceName: a.sourceName,
          sourceUrl: a.sourceUrl || '',
          readTimeMin: a.readTimeMin,
          updatedDate: a.updatedDate,
          updatedAt: serverTimestamp(),
        });
      }
      for (const o of INTERNATIONAL_ORGANIZATIONS) {
        await setDoc(doc(db, 'organizations', o.id), {
          acronym: o.acronym,
          nameAr: o.nameAr,
          nameEn: o.nameEn,
          headquarters: o.headquarters,
          foundedYear: o.foundedYear,
          overviewAr: o.overviewAr,
          mandateAr: o.mandateAr,
          websiteUrl: o.websiteUrl,
          updatedAt: serverTimestamp(),
        });
      }
      for (const u of GLOBAL_UNIVERSITIES) {
        await setDoc(doc(db, 'universities', u.id), {
          name: u.name,
          countryAr: u.countryAr,
          cityAr: u.cityAr,
          departmentName: u.departmentName,
          officialUrl: u.officialUrl,
          departmentUrl: u.departmentUrl,
          admissionsUrl: u.admissionsUrl,
          updatedAt: serverTimestamp(),
        });
      }
      for (const p of RESEARCH_PAPERS) {
        await setDoc(doc(db, 'researchPapers', p.id), {
          title: p.title,
          authors: p.authors,
          institution: p.institution,
          year: p.year,
          category: p.category,
          repository: p.repository,
          abstractAr: p.abstractAr,
          doi: p.doi || '',
          sourceUrl: p.sourceUrl,
          updatedAt: serverTimestamp(),
        });
      }
      for (const g of GLOSSARY_ENTRIES) {
        await setDoc(doc(db, 'glossary', g.id), {
          termAr: g.termAr,
          termEn: g.termEn,
          level: g.level,
          definitionAr: g.definitionAr,
          equation: g.equation || '',
          applicationsAr: g.applicationsAr,
          updatedAt: serverTimestamp(),
        });
      }
      for (const n of SCIENTIFIC_NEWS) {
        await setDoc(doc(db, 'news', n.id), {
          titleAr: n.titleAr,
          summaryAr: n.summaryAr,
          sourceName: n.sourceName,
          sourceUrl: n.sourceUrl,
          date: n.date,
          updatedAt: serverTimestamp(),
        });
      }
      await logAdminAction('SYNC_CATALOG', 'Verified encyclopedia catalog synced to Firestore');
      setNotice('تمت مزامنة المقالات والأبحاث والجامعات والمنظمات والمصطلحات والأخبار إلى قاعدة البيانات السحابية بنجاح.');
      onDataMutated();
      await loadAdminQueues();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'sync-catalog');
    } finally {
      setBusy(false);
    }
  }

  async function createArticle(e: FormEvent) {
    e.preventDefault();
    if (!isAdmin || !artTitleAr.trim() || !artBody.trim()) return;
    const id = `art_${Date.now()}`;
    try {
      await setDoc(doc(db, 'articles', id), {
        sectionId: artSection,
        bookTitle: 'إصدار محرر حديثاً',
        chapterTitle: 'مقال أكاديمي معتمد',
        titleAr: artTitleAr.trim().slice(0, 240),
        titleEn: (artTitleEn.trim() || artTitleAr.trim()).slice(0, 240),
        summaryAr: artSummary.trim().slice(0, 1000),
        bodyAr: artBody.trim().slice(0, 16000),
        equations: [],
        contentType: 'academic',
        reviewStatus: 'verified-editorial',
        status: 'published',
        authorName: user?.displayName || 'إدارة الموسوعة',
        sourceName: artSource.trim().slice(0, 180) || 'WISAM Editorial Board',
        sourceUrl: artUrl.trim().slice(0, 500),
        readTimeMin: 6,
        updatedDate: new Date().toISOString().slice(0, 10),
        updatedAt: serverTimestamp(),
      });
      await logAdminAction('CREATE_ARTICLE', artTitleAr.trim());
      setArtTitleAr('');
      setArtTitleEn('');
      setArtSummary('');
      setArtBody('');
      setArtSource('');
      setArtUrl('');
      setNotice('تم نشر المقال الجديد وحفظه في Firestore.');
      onDataMutated();
      await loadAdminQueues();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `articles/${id}`);
    }
  }

  async function deleteArticle(id: string) {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'articles', id));
      await logAdminAction('DELETE_ARTICLE', id);
      setNotice('تم حذف المقال من قاعدة البيانات.');
      onDataMutated();
      await loadAdminQueues();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `articles/${id}`);
    }
  }

  async function moderateSubmission(id: string, status: 'approved' | 'rejected') {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'submissions', id), {
        status,
        reviewerNote: status === 'approved' ? 'تم القبول العلمي.' : 'لم يستوفِ معايير التوثيق.',
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(`SUBMISSION_${status.toUpperCase()}`, id);
      await loadAdminQueues();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `submissions/${id}`);
    }
  }

  async function moderateComment(id: string, status: 'approved' | 'rejected') {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'comments', id), { status });
      await logAdminAction(`COMMENT_${status.toUpperCase()}`, id);
      await loadAdminQueues();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `comments/${id}`);
    }
  }

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    try {
      await setDoc(doc(db, 'siteSettings', 'public'), {
        announcementAr: announcementAr.trim().slice(0, 400),
        announcementActive,
        editorialBannerAr: 'موسوعة علمية مستقلة مخصصة للأغراض السلمية والتعليمية.',
        defaultLang: 'ar',
        updatedAt: serverTimestamp(),
      });
      await logAdminAction('UPDATE_SETTINGS', 'siteSettings/public');
      setNotice('تم تحديث إعدادات الموقع والإعلان العام بنجاح.');
      onDataMutated();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'siteSettings/public');
    }
  }

  if (!isAdmin) {
    return (
      <section className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-lg border border-slate-200 bg-white p-8">
          <h1 className="text-2xl font-bold text-[#0B172A]">لوحة تحكم المدير</h1>
          <p className="mt-3 text-sm text-slate-600">
            هذه المنطقة محصورة بحساب المدير الموثّق فقط عبر قواعد أمان Firestore على الخادم. لا يُسمح بمنح صلاحيات الإدارة من واجهة التسجيل العامة.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8]">صلاحية المدير موثّقة · {user?.email}</p>
          <h1 className="mt-1 text-3xl font-bold text-[#0B172A]">لوحة إدارة الموسوعة</h1>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={syncCatalogToFirestore}
          className="inline-flex items-center gap-2 rounded-md bg-[#0B172A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#12233E] disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
          مزامنة البيانات الأساسية إلى Firestore
        </button>
      </div>

      {notice && (
        <div className="mb-5 rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-medium text-[#1E40AF]">
          {notice}
        </div>
      )}

      <div className="mb-6 flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-1.5 w-fit">
        {[
          { id: 'overview', label: 'نظرة عامة' },
          { id: 'articles', label: `المقالات (${articles.length})` },
          { id: 'submissions', label: `المساهمات (${submissions.length})` },
          { id: 'comments', label: `التعليقات (${comments.length})` },
          { id: 'settings', label: 'الإعلانات والإعدادات' },
          { id: 'logs', label: `سجل العمليات (${logs.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-md px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 ${
              tab === t.id ? 'bg-[#0B172A] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'المقالات المنشورة', value: articles.length },
            { label: 'الأبحاث المفهرسة', value: RESEARCH_PAPERS.length },
            { label: 'الجامعات العالمية', value: GLOBAL_UNIVERSITIES.length },
            { label: 'مساهمات بانتظار المراجعة', value: submissions.filter((s) => s.status === 'pending').length },
          ].map((stat) => (
            <div key={stat.label} className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">{stat.label}</p>
              <p className="mt-2 font-mono text-3xl font-bold text-[#0B172A] tabular-nums">{stat.value}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'articles' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={createArticle} className="space-y-3 rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-[#0B172A]">إضافة مقال علمي جديد</h2>
            <select value={artSection} onChange={(e) => setArtSection(e.target.value)} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
              {ENCYCLOPEDIA_SECTIONS.map((s) => (
                <option key={s.id} value={s.id}>{s.order}. {s.titleAr}</option>
              ))}
            </select>
            <input value={artTitleAr} onChange={(e) => setArtTitleAr(e.target.value)} placeholder="العنوان بالعربية" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" required />
            <input value={artTitleEn} onChange={(e) => setArtTitleEn(e.target.value)} placeholder="Title in English" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" dir="ltr" />
            <textarea rows={2} value={artSummary} onChange={(e) => setArtSummary(e.target.value)} placeholder="ملخص أكاديمي قصير" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" required />
            <textarea rows={5} value={artBody} onChange={(e) => setArtBody(e.target.value)} placeholder="نص المقال العلمي..." className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" required />
            <input value={artSource} onChange={(e) => setArtSource(e.target.value)} placeholder="اسم المصدر المرجعي (مثل IAEA / MIT)" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            <input type="url" value={artUrl} onChange={(e) => setArtUrl(e.target.value)} placeholder="https://..." className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" dir="ltr" />
            <button type="submit" className="rounded-md bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white">نشر المقال</button>
          </form>

          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white max-h-[560px] overflow-y-auto">
            {articles.map((a) => (
              <div key={a.id} className="flex items-start justify-between gap-3 p-4">
                <div>
                  <p className="text-xs text-[#1D4ED8]">{a.sectionId} · {a.updatedDate}</p>
                  <p className="font-semibold text-[#0B172A] text-sm">{a.titleAr}</p>
                </div>
                <button type="button" onClick={() => deleteArticle(a.id)} className="text-slate-400 hover:text-red-600" aria-label="حذف المقال">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'submissions' && (
        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {submissions.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">لا توجد مساهمات مستخدمين حالياً.</p>
          ) : (
            submissions.map((s) => (
              <div key={s.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs text-slate-500">{s.authorName} · {s.sectionId} · {s.status}</p>
                  <h3 className="font-bold text-[#0B172A]">{s.title}</h3>
                  <p className="mt-1 text-xs text-slate-600">{s.summary}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button type="button" onClick={() => moderateSubmission(s.id, 'approved')} className="inline-flex items-center gap-1 rounded bg-[#0B172A] px-3 py-1.5 text-xs text-white"><Check className="h-3.5 w-3.5" /> قبول</button>
                  <button type="button" onClick={() => moderateSubmission(s.id, 'rejected')} className="inline-flex items-center gap-1 rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-700"><X className="h-3.5 w-3.5" /> رفض</button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'comments' && (
        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {comments.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">لا توجد تعليقات للمراجعة حالياً.</p>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs text-slate-500">{c.authorName} · {c.articleId} · {c.status}</p>
                  <p className="mt-1 text-sm text-[#0B172A]">{c.body}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button type="button" onClick={() => moderateComment(c.id, 'approved')} className="rounded bg-[#0B172A] px-3 py-1.5 text-xs text-white">اعتماد</button>
                  <button type="button" onClick={() => moderateComment(c.id, 'rejected')} className="rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-700">إخفاء</button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'settings' && (
        <form onSubmit={saveSettings} className="max-w-xl space-y-4 rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-[#0B172A]">إدارة الإعلان العام وإعدادات الموقع</h2>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={announcementActive} onChange={(e) => setAnnouncementActive(e.target.checked)} />
            تفعيل شريط الإعلان في أعلى الصفحة الرئيسية
          </label>
          <input
            value={announcementAr}
            onChange={(e) => setAnnouncementAr(e.target.value)}
            placeholder="نص الإعلان الرسمي أو التنويه العلمي..."
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="submit" className="rounded-md bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white">حفظ الإعدادات</button>
        </form>
      )}

      {tab === 'logs' && (
        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {logs.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">لا توجد عمليات مسجلة بعد.</p>
          ) : (
            logs.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                <span className="font-mono font-semibold text-[#0B172A]">{l.action}</span>
                <span className="text-slate-600">{l.target}</span>
                <span className="text-slate-400">{l.actorEmail}</span>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
