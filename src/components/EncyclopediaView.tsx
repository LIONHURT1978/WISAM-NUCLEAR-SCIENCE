import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  doc,
  where,
} from 'firebase/firestore';
import { Bookmark, ExternalLink, MessageSquare } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { ENCYCLOPEDIA_SECTIONS } from '../data/encyclopedia';
import type { EncyclopediaArticle } from '../data/types';
import { MathFormula } from './MathFormula';

interface EncyclopediaViewProps {
  articles: EncyclopediaArticle[];
  initialSectionId?: string;
  initialArticleId?: string;
  user: User | null;
  onBookmark?: (itemType: 'article', id: string, title: string) => void;
}

interface ArticleComment {
  id: string;
  authorName: string;
  body: string;
  status: string;
}

function safeUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const p = new URL(url);
    return p.protocol === 'https:' || p.protocol === 'http:' ? p.toString() : null;
  } catch {
    return null;
  }
}

export function EncyclopediaView({
  articles,
  initialSectionId = 'all',
  initialArticleId,
  user,
  onBookmark,
}: EncyclopediaViewProps) {
  const [sectionId, setSectionId] = useState(initialSectionId);
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(initialArticleId || null);
  const [comments, setComments] = useState<ArticleComment[]>([]);
  const [commentBody, setCommentBody] = useState('');
  const [commentNotice, setCommentNotice] = useState('');

  useEffect(() => {
    setSectionId(initialSectionId);
  }, [initialSectionId]);

  useEffect(() => {
    if (initialArticleId) setSelectedArticleId(initialArticleId);
  }, [initialArticleId]);

  const activeSection = ENCYCLOPEDIA_SECTIONS.find((s) => s.id === sectionId);
  const filteredArticles =
    sectionId === 'all' ? articles : articles.filter((a) => a.sectionId === sectionId);

  const selectedArticle =
    (selectedArticleId && articles.find((a) => a.id === selectedArticleId)) ||
    filteredArticles[0] ||
    null;

  useEffect(() => {
    if (!selectedArticle) return;
    let cancelled = false;
    async function loadApprovedComments() {
      if (!selectedArticle) return;
      try {
        const q = query(
          collection(db, 'comments'),
          where('articleId', '==', selectedArticle.id),
          where('status', '==', 'approved'),
          limit(30),
        );
        const snap = await getDocs(q);
        if (!cancelled) {
          setComments(
            snap.docs.map((d) => ({
              id: d.id,
              authorName: String(d.data().authorName || 'قارئ'),
              body: String(d.data().body || ''),
              status: String(d.data().status || 'approved'),
            })),
          );
        }
      } catch {
        // Keep reading experience smooth even if no comments exist yet
        if (!cancelled) setComments([]);
      }
    }
    loadApprovedComments();
    return () => {
      cancelled = true;
    };
  }, [selectedArticle?.id]);

  async function submitComment(e: FormEvent) {
    e.preventDefault();
    if (!user || !selectedArticle || commentBody.trim().length < 2) return;
    const cId = `cmt_${Date.now()}`;
    try {
      await setDoc(doc(db, 'comments', cId), {
        articleId: selectedArticle.id,
        authorId: user.uid,
        authorName: (user.displayName || user.email?.split('@')[0] || 'باحث').slice(0, 120),
        body: commentBody.trim().slice(0, 1500),
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      setCommentBody('');
      setCommentNotice('تم إرسال تعليقك بنجاح وسيظهر بعد مراجعة هيئة التحرير.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `comments/${cId}`);
    }
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <p className="text-xs font-medium text-[#1D4ED8]">الأقسام السبعة المقسمة إلى كتب وفصول ودروس ومقالات أكاديمية</p>
        <h1 className="mt-1 text-3xl font-bold text-[#0B172A]">أقسام الموسوعة العلمية</h1>
      </div>

      {/* Division Filter Rail */}
      <div className="mb-8 flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-1.5">
        <button
          type="button"
          onClick={() => {
            setSectionId('all');
            setSelectedArticleId(null);
          }}
          className={`rounded-md px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 ${
            sectionId === 'all' ? 'bg-[#0B172A] text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          جميع الأقسام ({articles.length})
        </button>
        {ENCYCLOPEDIA_SECTIONS.map((sec) => (
          <button
            key={sec.id}
            type="button"
            onClick={() => {
              setSectionId(sec.id);
              setSelectedArticleId(null);
            }}
            className={`rounded-md px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 ${
              sectionId === sec.id ? 'bg-[#0B172A] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {sec.order}. {sec.titleAr}
          </button>
        ))}
      </div>

      {/* Division Overview & Academic Scope Banner */}
      {activeSection && (
        <div className="mb-8 rounded-lg border border-slate-200 bg-white p-6">
          <div className="grid gap-6 lg:grid-cols-3 items-stretch">
            <div className={activeSection.image ? 'lg:col-span-2' : 'lg:col-span-3'}>
              <p className="text-xs font-mono text-[#1D4ED8]">Division {activeSection.order} · {activeSection.titleEn}</p>
              <h2 className="mt-1 text-2xl font-bold text-[#0B172A]">{activeSection.titleAr}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{activeSection.subtitleAr}</p>
              {activeSection.safetyNoteAr && (
                <div className="mt-4 rounded-md border border-slate-300 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-700">
                  <strong>نطاق أكاديمي آمن: </strong>{activeSection.safetyNoteAr}
                </div>
              )}
              <div className="mt-4">
                <p className="text-xs font-semibold text-[#0B172A]">الفصول والمحاور المنهجية:</p>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
                  {activeSection.chapters.map((ch, idx) => (
                    <span key={ch}>
                      <span className="font-mono text-slate-400">{idx + 1}.</span> {ch}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            {activeSection.image && (
              <div className="overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                <img
                  src={activeSection.image}
                  alt={activeSection.titleAr}
                  referrerPolicy="no-referrer"
                  className="h-48 w-full object-cover lg:h-full"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Split Reading Workspace */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Articles List Column */}
        <aside className="space-y-2.5 lg:col-span-1">
          <h3 className="px-1 text-xs font-semibold text-slate-500">المقالات والدروس المتاحة ({filteredArticles.length})</h3>
          {filteredArticles.map((art) => {
            const isSelected = selectedArticle?.id === art.id;
            return (
              <button
                key={art.id}
                type="button"
                onClick={() => {
                  setSelectedArticleId(art.id);
                  setCommentNotice('');
                }}
                className={`w-full rounded-lg border p-4 text-right transition-colors ${
                  isSelected
                    ? 'border-[#1D4ED8] bg-blue-50/40'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <p className="text-xs text-slate-500">
                  {art.contentType === 'academic' ? 'مقال أكاديمي' : 'محتوى تثقيفي'} · {art.readTimeMin} د قراءة
                </p>
                <p className="mt-1 font-bold text-sm text-[#0B172A]">{art.titleAr}</p>
                <p className="mt-1 line-clamp-2 text-xs text-slate-600">{art.summaryAr}</p>
              </button>
            );
          })}
        </aside>

        {/* Main Article Reading Canvas */}
        <article className="lg:col-span-2 rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
          {selectedArticle ? (
            <>
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-5">
                <div>
                  <p className="text-xs text-slate-500">
                    {selectedArticle.bookTitle} · {selectedArticle.chapterTitle}
                  </p>
                  <h2 className="mt-2 text-2xl font-bold leading-snug text-[#0B172A]">
                    {selectedArticle.titleAr}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500" dir="ltr">{selectedArticle.titleEn}</p>
                  <p className="mt-3 text-xs text-slate-600">
                    <span>المؤلف: {selectedArticle.authorName}</span>
                    <span className="mx-2 text-slate-300">·</span>
                    <span>
                      التصنيف:{' '}
                      {selectedArticle.reviewStatus === 'peer-reviewed'
                        ? 'مراجع علمياً'
                        : 'تحرير أكاديمي موثق'}
                    </span>
                    <span className="mx-2 text-slate-300">·</span>
                    <span>آخر تحديث: <span className="font-mono tabular-nums">{selectedArticle.updatedDate}</span></span>
                  </p>
                </div>
                {onBookmark && (
                  <button
                    type="button"
                    onClick={() => onBookmark('article', selectedArticle.id, selectedArticle.titleAr)}
                    className="rounded-md border border-slate-200 p-2 text-slate-500 hover:border-[#1D4ED8] hover:text-[#1D4ED8] shrink-0"
                    aria-label="حفظ المقال"
                    title="حفظ في مكتبتي"
                  >
                    <Bookmark className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="mt-6 max-w-prose space-y-4 text-[15px] leading-8 text-slate-800">
                <p className="font-medium text-[#0B172A]">{selectedArticle.summaryAr}</p>
                {selectedArticle.bodyAr.split('\n\n').map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>

              {selectedArticle.equations && selectedArticle.equations.length > 0 && (
                <div className="mt-6 space-y-2 border-t border-slate-100 pt-5">
                  <h3 className="text-xs font-semibold text-slate-500">المعادلات الرياضية والفيزيائية الأساسية (LaTeX)</h3>
                  {selectedArticle.equations.map((eq, idx) => (
                    <MathFormula key={idx} latex={eq} display />
                  ))}
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 text-xs">
                <p className="text-slate-600">
                  <span className="font-semibold text-[#0B172A]">المصدر المرجعي: </span>
                  {selectedArticle.sourceName}
                </p>
                {safeUrl(selectedArticle.sourceUrl) && (
                  <a
                    href={safeUrl(selectedArticle.sourceUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] hover:underline"
                  >
                    زيارة المصدر الرسمي <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              {/* Comments Section */}
              <div className="mt-8 border-t border-slate-200 pt-6">
                <h3 className="inline-flex items-center gap-2 text-sm font-bold text-[#0B172A]">
                  <MessageSquare className="h-4 w-4 text-[#1D4ED8]" />
                  النقاش العلمي المعتمد ({comments.length})
                </h3>
                {comments.length > 0 && (
                  <div className="mt-3 space-y-3">
                    {comments.map((c) => (
                      <div key={c.id} className="rounded border border-slate-200 bg-slate-50 p-3 text-xs">
                        <p className="font-semibold text-[#0B172A]">{c.authorName}</p>
                        <p className="mt-1 text-slate-700">{c.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                {user ? (
                  <form onSubmit={submitComment} className="mt-4 space-y-2.5">
                    <textarea
                      rows={2}
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      placeholder="أضف سؤالاً أو ملاحظة علمية (تخضع للمراجعة التحريرية قبل النشر)..."
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-[#1D4ED8] focus:outline-none"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="submit"
                        disabled={commentBody.trim().length < 2}
                        className="rounded-md bg-[#0B172A] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        إرسال التعليق للمراجعة
                      </button>
                      {commentNotice && <span className="text-xs text-[#1D4ED8]">{commentNotice}</span>}
                    </div>
                  </form>
                ) : (
                  <p className="mt-3 text-xs text-slate-500">سجّل الدخول للمشاركة بتعليق أو ملاحظة علمية.</p>
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">اختر مقالاً من القائمة لعرض محتواه الأكاديمي.</p>
          )}
        </article>
      </div>
    </section>
  );
}
