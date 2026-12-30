import { useMemo, useState } from 'react';
import { Bookmark, ExternalLink, Mic, MicOff, Search } from 'lucide-react';
import type {
  GlossaryEntry,
  InternationalOrg,
  ResearchPaperRecord,
  UniversityRecord,
} from '../data/types';
import { LIBRARY_IMAGE_URL } from '../data/encyclopedia';
import { RESEARCH_REPOSITORIES } from '../data/catalog';
import { MathFormula } from './MathFormula';

function safeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '#';
  } catch {
    return '#';
  }
}

interface OrganizationsViewProps {
  organizations: InternationalOrg[];
  onBookmark?: (itemType: 'organization', id: string, title: string) => void;
}

export function OrganizationsView({ organizations, onBookmark }: OrganizationsViewProps) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return organizations;
    return organizations.filter(
      (o) =>
        o.acronym.toLowerCase().includes(q) ||
        o.nameAr.toLowerCase().includes(q) ||
        o.nameEn.toLowerCase().includes(q) ||
        o.overviewAr.toLowerCase().includes(q),
    );
  }, [organizations, query]);

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8]">قاعدة البيانات المؤسسية الدولية</p>
          <h1 className="mt-1 text-3xl font-bold text-[#0B172A]">موسوعة المنظمات والهيئات النووية الدولية</h1>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="تصفية باسم المنظمة أو الاختصار..."
            className="w-full rounded-md border border-slate-300 bg-white py-2.5 pr-9 pl-3 text-sm focus:border-[#1D4ED8] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {filtered.map((org) => (
          <article key={org.id} className="flex flex-col rounded-lg border border-slate-200 bg-white p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono font-medium text-[#1D4ED8]">
                  {org.acronym} · {org.headquarters} · تأسست <span className="tabular-nums">{org.foundedYear}</span>
                </p>
                <h2 className="mt-1 text-xl font-bold text-[#0B172A]">{org.nameAr}</h2>
                <p className="text-xs text-slate-500" dir="ltr">{org.nameEn}</p>
              </div>
              {onBookmark && (
                <button
                  type="button"
                  onClick={() => onBookmark('organization', org.id, org.nameAr)}
                  className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-[#1D4ED8]"
                  aria-label="حفظ المنظمة"
                >
                  <Bookmark className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">{org.overviewAr}</p>
            <dl className="mt-4 divide-y divide-slate-100 border-t border-slate-100 text-xs">
              <div className="py-2">
                <dt className="font-semibold text-[#0B172A]">المهام والاختصاصات</dt>
                <dd className="mt-0.5 leading-relaxed text-slate-600">{org.mandateAr}</dd>
              </div>
              <div className="py-2">
                <dt className="font-semibold text-[#0B172A]">المنشورات والتقارير</dt>
                <dd className="mt-0.5 text-slate-600">{org.publicationsAr}</dd>
              </div>
              <div className="py-2">
                <dt className="font-semibold text-[#0B172A]">قواعد البيانات</dt>
                <dd className="mt-0.5 text-slate-600">{org.databasesAr}</dd>
              </div>
              <div className="py-2">
                <dt className="font-semibold text-[#0B172A]">البرامج التعليمية والمؤتمرات</dt>
                <dd className="mt-0.5 text-slate-600">{org.educationAr} — {org.conferencesAr}</dd>
              </div>
            </dl>
            <div className="mt-auto flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-xs font-medium">
              <a
                href={safeUrl(org.websiteUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline"
              >
                الموقع الرسمي <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href={safeUrl(org.researchUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-slate-700 hover:underline"
              >
                الأبحاث والوثائق <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

interface UniversitiesViewProps {
  universities: UniversityRecord[];
  onBookmark?: (itemType: 'university', id: string, title: string) => void;
}

export function UniversitiesView({ universities, onBookmark }: UniversitiesViewProps) {
  const [region, setRegion] = useState<'all' | 'north-america' | 'europe' | 'asia'>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return universities.filter((u) => {
      const regionOk = region === 'all' || u.region === region;
      const textOk =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.countryAr.toLowerCase().includes(q) ||
        u.cityAr.toLowerCase().includes(q) ||
        u.departmentName.toLowerCase().includes(q);
      return regionOk && textOk;
    });
  }, [universities, region, query]);

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8]">20 جامعة عالمية موثقة التخصصات والبرامج</p>
          <h1 className="mt-1 text-3xl font-bold text-[#0B172A]">دليل الجامعات العالمية للعلوم والهندسة النووية</h1>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث باسم الجامعة أو الدولة..."
            className="w-full rounded-md border border-slate-300 bg-white py-2.5 pr-9 pl-3 text-sm focus:border-[#1D4ED8] focus:outline-none"
          />
        </div>
      </div>

      <div className="mb-6 flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-1.5 w-fit">
        {[
          { id: 'all', label: `الكل (${universities.length})` },
          { id: 'north-america', label: 'أمريكا الشمالية' },
          { id: 'europe', label: 'أوروبا' },
          { id: 'asia', label: 'آسيا' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setRegion(item.id as 'all' | 'north-america' | 'europe' | 'asia')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
              region === item.id ? 'bg-[#0B172A] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {filtered.map((u) => (
          <article key={u.id} className="flex flex-col rounded-lg border border-slate-200 bg-white p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">
                  {u.countryAr} · {u.cityAr}
                </p>
                <h2 className="mt-1 text-lg font-bold text-[#0B172A]" dir="ltr">{u.name}</h2>
                <p className="mt-0.5 text-xs font-medium text-[#1D4ED8]" dir="ltr">{u.departmentName}</p>
              </div>
              {onBookmark && (
                <button
                  type="button"
                  onClick={() => onBookmark('university', u.id, u.name)}
                  className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-[#1D4ED8]"
                  aria-label="حفظ الجامعة"
                >
                  <Bookmark className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="mt-4 space-y-2 text-xs leading-relaxed text-slate-600">
              <p><span className="font-semibold text-[#0B172A]">الدرجات العلمية: </span>{u.degreesAr}</p>
              <p><span className="font-semibold text-[#0B172A]">التخصصات: </span>{u.specializationsAr.join(' · ')}</p>
              <p><span className="font-semibold text-[#0B172A]">المنهج الدراسي: </span>{u.curriculumNoteAr}</p>
              <p><span className="font-semibold text-[#0B172A]">المختبرات والمراكز: </span>{u.labsAr.join('، ')}</p>
              <p><span className="font-semibold text-[#0B172A]">المنح والقبول: </span>{u.scholarshipsAr} — {u.admissionsAr}</p>
            </div>

            <div className="mt-auto flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-xs font-medium">
              <a href={safeUrl(u.officialUrl)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline">
                الموقع الرسمي <ExternalLink className="h-3 w-3" />
              </a>
              <a href={safeUrl(u.departmentUrl)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-slate-700 hover:underline">
                القسم الأكاديمي <ExternalLink className="h-3 w-3" />
              </a>
              <a href={safeUrl(u.admissionsUrl)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-slate-700 hover:underline">
                بوابة التقديم <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

interface LibraryViewProps {
  papers: ResearchPaperRecord[];
  onBookmark?: (itemType: 'paper', id: string, title: string) => void;
}

export function LibraryView({ papers, onBookmark }: LibraryViewProps) {
  const [cat, setCat] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return papers.filter((p) => {
      const catOk = cat === 'all' || p.category === cat;
      const textOk =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.authors.toLowerCase().includes(q) ||
        p.abstractAr.toLowerCase().includes(q) ||
        p.repository.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [papers, cat, query]);

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 grid items-stretch gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 flex flex-col justify-center">
          <p className="text-xs font-medium text-[#1D4ED8]">البيانات الببليوغرافية والملخصات والروابط القانونية فقط</p>
          <h1 className="mt-1 text-3xl font-bold text-[#0B172A]">المكتبة العلمية العالمية</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            لا تنسخ الموسوعة الأبحاث المحمية بحقوق النشر؛ بل توفر الفهرسة العلمية الدقيقة مع أسماء المؤلفين، السنة، الملخص التحليلي، معرف DOI عند توفره، والرابط القانوني للمصدر الأصلي.
          </p>
          <div className="mt-5 relative max-w-xl">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث بالعنوان، المؤلف، DOI أو المستودع..."
              className="w-full rounded-md border border-slate-300 bg-white py-2.5 pr-9 pl-3 text-sm focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
        </div>
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
          <img
            src={LIBRARY_IMAGE_URL}
            alt="مكتبة علمية جامعية متخصصة في الفيزياء النووية"
            referrerPolicy="no-referrer"
            className="h-52 w-full object-cover lg:h-full"
          />
        </div>
      </div>

      {/* Category Filter */}
      <div className="mb-6 flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-1.5 w-fit">
        {[
          { id: 'all', label: 'جميع التخصصات' },
          { id: 'physics', label: 'الفيزياء' },
          { id: 'reactors', label: 'المفاعلات' },
          { id: 'fusion', label: 'الاندماج' },
          { id: 'medicine', label: 'الطب النووي' },
          { id: 'safety', label: 'السلامة' },
          { id: 'policy', label: 'السياسات والمعاهدات' },
        ].map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCat(c.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
              cat === c.id ? 'bg-[#0B172A] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Bibliographic List */}
      <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        {filtered.map((paper) => (
          <article key={paper.id} className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">
                  {paper.repository} · <span className="font-mono tabular-nums">{paper.year}</span> · {paper.institution}
                </p>
                <h2 className="mt-1 text-lg font-bold text-[#0B172A]" dir="ltr">{paper.title}</h2>
                <p className="mt-0.5 text-xs text-slate-600" dir="ltr">{paper.authors}</p>
              </div>
              {onBookmark && (
                <button
                  type="button"
                  onClick={() => onBookmark('paper', paper.id, paper.title)}
                  className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-[#1D4ED8]"
                  aria-label="حفظ البحث"
                >
                  <Bookmark className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">{paper.abstractAr}</p>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
              <a
                href={safeUrl(paper.sourceUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] hover:underline"
              >
                فتح المصدر الأصلي القانوني <ExternalLink className="h-3 w-3" />
              </a>
              {paper.doi && (
                <span className="font-mono text-slate-500" dir="ltr">DOI: {paper.doi}</span>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Connected Repositories */}
      <div className="mt-12">
        <h2 className="text-xl font-bold text-[#0B172A]">بوابات البحث الأكاديمية المرتبطة</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {RESEARCH_REPOSITORIES.map((repo) => (
            <a
              key={repo.name}
              href={safeUrl(repo.url)}
              target="_blank"
              rel="noopener noreferrer"
              className="group rounded-lg border border-slate-200 bg-white p-4 hover:border-[#1D4ED8] transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#0B172A] group-hover:text-[#1D4ED8]" dir="ltr">{repo.name}</span>
                <ExternalLink className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#1D4ED8]" />
              </div>
              <p className="mt-1.5 text-xs text-slate-600">{repo.descAr}</p>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

interface GlossaryViewProps {
  terms: GlossaryEntry[];
  onBookmark?: (itemType: 'glossary', id: string, title: string) => void;
}

export function GlossaryView({ terms, onBookmark }: GlossaryViewProps) {
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState<'all' | 'basic' | 'intermediate' | 'advanced'>('all');
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');

  function startVoiceSearch() {
    setVoiceError('');
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (ev: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (ev: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      setVoiceError('البحث الصوتي غير مدعوم في هذا المتصفح.');
      return;
    }
    const recognition = new Rec();
    recognition.lang = 'ar-SA';
    setListening(true);
    recognition.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || '';
      if (transcript) setQuery(transcript);
    };
    recognition.onerror = () => {
      setVoiceError('تعذر التقاط الصوت. تأكد من إذن الميكروفون.');
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return terms.filter((t) => {
      const lvlOk = level === 'all' || t.level === level;
      const textOk =
        !q ||
        t.termAr.toLowerCase().includes(q) ||
        t.termEn.toLowerCase().includes(q) ||
        t.definitionAr.toLowerCase().includes(q);
      return lvlOk && textOk;
    });
  }, [terms, query, level]);

  const levelLabel = (lvl: GlossaryEntry['level']) =>
    lvl === 'basic' ? 'أساسي' : lvl === 'intermediate' ? 'متوسط' : 'متقدم';

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8]">قاموس ثنائي اللغة بثلاثة مستويات معرفية</p>
          <h1 className="mt-1 text-3xl font-bold text-[#0B172A]">نظام المصطلحات العلمية النووية</h1>
        </div>
        <div className="flex w-full items-center gap-2 md:w-96">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث بالعربية أو الإنجليزية..."
              className="w-full rounded-md border border-slate-300 bg-white py-2.5 pr-9 pl-3 text-sm focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={startVoiceSearch}
            className={`inline-flex items-center justify-center rounded-md border px-3 py-2.5 text-sm transition-colors ${
              listening
                ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
            title="البحث الصوتي"
            aria-label="البحث الصوتي"
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {voiceError && <p className="mb-4 text-xs text-red-600">{voiceError}</p>}

      <div className="mb-6 flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-1.5 w-fit">
        {[
          { id: 'all', label: 'جميع المستويات' },
          { id: 'basic', label: 'أساسي' },
          { id: 'intermediate', label: 'متوسط' },
          { id: 'advanced', label: 'متقدم' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setLevel(item.id as 'all' | 'basic' | 'intermediate' | 'advanced')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
              level === item.id ? 'bg-[#0B172A] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {filtered.map((t) => (
          <article key={t.id} className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#1D4ED8]">{levelLabel(t.level)} · <span dir="ltr">{t.termEn}</span></p>
                <h2 className="mt-1 text-lg font-bold text-[#0B172A]">{t.termAr}</h2>
              </div>
              {onBookmark && (
                <button
                  type="button"
                  onClick={() => onBookmark('glossary', t.id, t.termAr)}
                  className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-[#1D4ED8]"
                  aria-label="حفظ المصطلح"
                >
                  <Bookmark className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-700">{t.definitionAr}</p>
            {t.equation && (
              <div className="mt-3">
                <MathFormula latex={t.equation} display />
              </div>
            )}
            <p className="mt-3 text-xs text-slate-600">
              <span className="font-semibold text-[#0B172A]">الاستخدامات: </span>{t.applicationsAr}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              <span className="font-semibold">مصطلحات مرتبطة: </span>{t.relatedTerms.join(' · ')}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function AboutView() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium text-[#1D4ED8]">من نحن وميثاق النزاهة العلمية</p>
      <h1 className="mt-1 text-3xl font-bold text-[#0B172A]">عن موسوعة WISAM NUCLEAR SCIENCE</h1>

      <div className="mt-8 space-y-6 text-sm leading-8 text-slate-700">
        <p>
          <strong>WISAM NUCLEAR SCIENCE (موسوعة وسام للعلوم النووية)</strong> مشروع موسوعة علمية مستقلة ومتعددة اللغات تهدف إلى تنظيم المعرفة الأكاديمية في الفيزياء النووية وهندسة المفاعلات المدنية والطاقة النظيفة والتطبيقات السلمية والسلامة الإشعاعية، وربط القارئ العربي والعالمي مباشرة بالمصادر الحكومية والجامعية والهيئات الدولية الموثوقة.
        </p>

        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-[#0B172A]">المصداقية والمراجعة العلمية</h2>
          <ul className="mt-3 list-inside list-disc space-y-2 text-slate-600">
            <li>الاعتماد الأولي على إصدارات الوكالة الدولية للطاقة الذرية (IAEA)، وكالة الطاقة النووية (OECD-NEA)، ICRP، UNSCEAR، والجامعات البحثية المعترف بها.</li>
            <li>التمييز الصريح بين المقالات الأكاديمية المحكمة والمحتوى التثقيفي العام مع إظهار تاريخ آخر تحديث والمؤلف والمصدر الأصلي.</li>
            <li>عدم نشر أو اختلاق أي أبحاث أو معرفات DOI وهمية، وعرض البيانات الببليوغرافية والروابط القانونية احتراماً لحقوق النشر.</li>
          </ul>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-[#0B172A]">الالتزام بالسلامة ومنع الانتشار</h2>
          <p className="mt-2 text-slate-600">
            تلتزم المنصة التزاماً صارماً بالاستخدامات السلمية والتعليمية فقط. لا تنشر الموسوعة أو مختبرها الافتراضي أو مساعدها الذكي أي تصاميم تشغيلية لمفاعلات حقيقية أو أجهزة تخصيب أو خطوات تنفيذية أو تصاميم أسلحة نووية، وتقتصر مناقشة تلك الموضوعات التاريخية على الفيزياء العامة والقانون الدولي والرقابة والآثار الإنسانية.
          </p>
        </div>
      </div>
    </section>
  );
}
