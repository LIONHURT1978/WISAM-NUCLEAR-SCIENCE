import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Menu,
  Search,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  isAdminUser,
  logOut,
  signInWithGoogle,
  testConnection,
} from './firebase';
import { LANGUAGES, UI_STRINGS } from './data/i18n';
import {
  ENCYCLOPEDIA_SECTIONS,
  HERO_IMAGE_URL,
  INITIAL_ARTICLES,
} from './data/encyclopedia';
import {
  ACADEMIC_COURSES,
  GLOSSARY_ENTRIES,
  GLOBAL_UNIVERSITIES,
  INTERNATIONAL_ORGANIZATIONS,
  RESEARCH_PAPERS,
  RESEARCH_REPOSITORIES,
  SCIENTIFIC_NEWS,
} from './data/catalog';
import type {
  EncyclopediaArticle,
  GlossaryEntry,
  InternationalOrg,
  LanguageCode,
  NewsRecord,
  PageRoute,
  ResearchPaperRecord,
  UniversityRecord,
} from './data/types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EncyclopediaView } from './components/EncyclopediaView';
import {
  AboutView,
  GlossaryView,
  LibraryView,
  OrganizationsView,
  UniversitiesView,
} from './components/DirectoryViews';
import { VirtualLab } from './components/VirtualLab';
import { AIAssistant } from './components/AIAssistant';
import { UserDashboard } from './components/UserDashboard';
import { AdminDashboard } from './components/AdminDashboard';

function safeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '#';
  } catch {
    return '#';
  }
}

export default function App() {
  const [route, setRoute] = useState<PageRoute>('home');
  const [lang, setLang] = useState<LanguageCode>('ar');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Live merged data
  const [articles, setArticles] = useState<EncyclopediaArticle[]>(INITIAL_ARTICLES);
  const [papers, setPapers] = useState<ResearchPaperRecord[]>(RESEARCH_PAPERS);
  const [organizations, setOrganizations] = useState<InternationalOrg[]>(INTERNATIONAL_ORGANIZATIONS);
  const [universities, setUniversities] = useState<UniversityRecord[]>(GLOBAL_UNIVERSITIES);
  const [glossary, setGlossary] = useState<GlossaryEntry[]>(GLOSSARY_ENTRIES);
  const [news, setNews] = useState<NewsRecord[]>(SCIENTIFIC_NEWS);
  const [announcement, setAnnouncement] = useState<string>('');

  // Cross-page navigation params
  const [selectedSectionId, setSelectedSectionId] = useState<string>('all');
  const [selectedArticleId, setSelectedArticleId] = useState<string | undefined>(undefined);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchSubmitted, setSearchSubmitted] = useState('');
  const [aiPrefill, setAiPrefill] = useState('');
  const [toast, setToast] = useState('');

  const langMeta = useMemo(
    () => LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0],
    [lang],
  );
  const t = UI_STRINGS[lang];
  const isAdmin = isAdminUser(user);
  const ArrowIcon = langMeta.dir === 'rtl' ? ArrowLeft : ArrowRight;

  // Keep HTML lang & dir synced for proper RTL/LTR rendering
  useEffect(() => {
    document.documentElement.lang = langMeta.code;
    document.documentElement.dir = langMeta.dir;
  }, [langMeta]);

  // Auth listener & startup Firestore connection probe
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load any cloud-managed records from Firestore and merge cleanly with baseline catalog
  const refreshCloudCatalog = useCallback(async () => {
    try {
      const [artSnap, papSnap, orgSnap, uniSnap, glsSnap, nwsSnap, setSnap] = await Promise.all([
        getDocs(query(collection(db, 'articles'), where('status', '==', 'published'), limit(100))),
        getDocs(query(collection(db, 'researchPapers'), limit(100))),
        getDocs(query(collection(db, 'organizations'), limit(50))),
        getDocs(query(collection(db, 'universities'), limit(60))),
        getDocs(query(collection(db, 'glossary'), limit(100))),
        getDocs(query(collection(db, 'news'), limit(30))),
        getDoc(doc(db, 'siteSettings', 'public')),
      ]);

      if (!artSnap.empty) {
        const cloudArticles: EncyclopediaArticle[] = artSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            sectionId: String(data.sectionId || 'fundamentals'),
            bookTitle: String(data.bookTitle || ''),
            chapterTitle: String(data.chapterTitle || ''),
            titleAr: String(data.titleAr || ''),
            titleEn: String(data.titleEn || ''),
            summaryAr: String(data.summaryAr || ''),
            bodyAr: String(data.bodyAr || ''),
            equations: Array.isArray(data.equations) ? data.equations : [],
            contentType: data.contentType === 'educational' ? 'educational' : 'academic',
            reviewStatus: data.reviewStatus === 'peer-reviewed' ? 'peer-reviewed' : 'verified-editorial',
            status: 'published',
            authorName: String(data.authorName || ''),
            sourceName: String(data.sourceName || ''),
            sourceUrl: data.sourceUrl ? String(data.sourceUrl) : undefined,
            readTimeMin: Number(data.readTimeMin || 8),
            updatedDate: String(data.updatedDate || '2026-12-01'),
          };
        });
        const merged = new Map<string, EncyclopediaArticle>();
        INITIAL_ARTICLES.forEach((a) => merged.set(a.id, a));
        cloudArticles.forEach((a) => merged.set(a.id, a));
        setArticles(Array.from(merged.values()));
      }

      if (!papSnap.empty) {
        const merged = new Map<string, ResearchPaperRecord>();
        RESEARCH_PAPERS.forEach((p) => merged.set(p.id, p));
        papSnap.docs.forEach((d) => {
          const data = d.data();
          merged.set(d.id, {
            id: d.id,
            title: String(data.title || ''),
            authors: String(data.authors || ''),
            institution: String(data.institution || ''),
            year: Number(data.year || 2025),
            category: (data.category || 'physics') as ResearchPaperRecord['category'],
            repository: String(data.repository || ''),
            abstractAr: String(data.abstractAr || ''),
            doi: data.doi ? String(data.doi) : undefined,
            sourceUrl: String(data.sourceUrl || '#'),
          });
        });
        setPapers(Array.from(merged.values()));
      }

      if (!orgSnap.empty) {
        const baseMap = new Map(INTERNATIONAL_ORGANIZATIONS.map((o) => [o.id, o]));
        orgSnap.docs.forEach((d) => {
          const data = d.data();
          const prev = baseMap.get(d.id);
          baseMap.set(d.id, {
            id: d.id,
            acronym: String(data.acronym || prev?.acronym || ''),
            nameAr: String(data.nameAr || prev?.nameAr || ''),
            nameEn: String(data.nameEn || prev?.nameEn || ''),
            headquarters: String(data.headquarters || prev?.headquarters || ''),
            foundedYear: Number(data.foundedYear || prev?.foundedYear || 1957),
            overviewAr: String(data.overviewAr || prev?.overviewAr || ''),
            mandateAr: String(data.mandateAr || prev?.mandateAr || ''),
            publicationsAr: prev?.publicationsAr || '',
            databasesAr: prev?.databasesAr || '',
            educationAr: prev?.educationAr || '',
            conferencesAr: prev?.conferencesAr || '',
            websiteUrl: String(data.websiteUrl || prev?.websiteUrl || '#'),
            researchUrl: prev?.researchUrl || String(data.websiteUrl || '#'),
          });
        });
        setOrganizations(Array.from(baseMap.values()));
      }

      if (!uniSnap.empty) {
        const baseMap = new Map(GLOBAL_UNIVERSITIES.map((u) => [u.id, u]));
        uniSnap.docs.forEach((d) => {
          const data = d.data();
          const prev = baseMap.get(d.id);
          if (prev) {
            baseMap.set(d.id, {
              ...prev,
              name: String(data.name || prev.name),
              countryAr: String(data.countryAr || prev.countryAr),
              cityAr: String(data.cityAr || prev.cityAr),
              departmentName: String(data.departmentName || prev.departmentName),
              officialUrl: String(data.officialUrl || prev.officialUrl),
              departmentUrl: String(data.departmentUrl || prev.departmentUrl),
              admissionsUrl: String(data.admissionsUrl || prev.admissionsUrl),
            });
          }
        });
        setUniversities(Array.from(baseMap.values()));
      }

      if (!glsSnap.empty) {
        const baseMap = new Map(GLOSSARY_ENTRIES.map((g) => [g.id, g]));
        glsSnap.docs.forEach((d) => {
          const data = d.data();
          const prev = baseMap.get(d.id);
          baseMap.set(d.id, {
            id: d.id,
            termAr: String(data.termAr || prev?.termAr || ''),
            termEn: String(data.termEn || prev?.termEn || ''),
            level: (data.level || prev?.level || 'basic') as GlossaryEntry['level'],
            definitionAr: String(data.definitionAr || prev?.definitionAr || ''),
            equation: data.equation ? String(data.equation) : prev?.equation,
            applicationsAr: String(data.applicationsAr || prev?.applicationsAr || ''),
            relatedTerms: prev?.relatedTerms || [],
          });
        });
        setGlossary(Array.from(baseMap.values()));
      }

      if (!nwsSnap.empty) {
        const baseMap = new Map(SCIENTIFIC_NEWS.map((n) => [n.id, n]));
        nwsSnap.docs.forEach((d) => {
          const data = d.data();
          baseMap.set(d.id, {
            id: d.id,
            titleAr: String(data.titleAr || ''),
            summaryAr: String(data.summaryAr || ''),
            sourceName: String(data.sourceName || ''),
            sourceUrl: String(data.sourceUrl || '#'),
            date: String(data.date || ''),
          });
        });
        setNews(Array.from(baseMap.values()));
      }

      if (setSnap.exists()) {
        const sd = setSnap.data();
        setAnnouncement(sd.announcementActive ? String(sd.announcementAr || '') : '');
      }
    } catch {
      // Baseline academic catalog remains seamlessly available
    }
  }, []);

  useEffect(() => {
    refreshCloudCatalog();
  }, [refreshCloudCatalog]);

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3200);
  }

  async function handleBookmark(
    itemType: 'article' | 'paper' | 'university' | 'organization' | 'glossary',
    itemId: string,
    title: string,
  ) {
    if (!user) {
      showToast('يرجى تسجيل الدخول أولاً لحفظ العناصر في مكتبتك.');
      setRoute('dashboard');
      return;
    }
    const cleanId = `${itemType}_${itemId}`.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
    try {
      await setDoc(doc(db, 'users', user.uid, 'bookmarks', cleanId), {
        userId: user.uid,
        itemType,
        itemId: itemId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120),
        title: title.slice(0, 240),
        createdAt: serverTimestamp(),
      });
      showToast('تم حفظ العنصر في حسابك البحثي بنجاح.');
    } catch {
      showToast('تعذر الحفظ حالياً. تأكد من صلاحيات الحساب.');
    }
  }

  function navigate(target: PageRoute, sectionId?: string, articleId?: string) {
    setRoute(target);
    if (sectionId) setSelectedSectionId(sectionId);
    setSelectedArticleId(articleId);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleGlobalSearch(e: FormEvent) {
    e.preventDefault();
    setSearchSubmitted(searchQuery.trim());
  }

  const searchResults = useMemo(() => {
    const q = searchSubmitted.toLowerCase();
    if (!q) return null;
    return {
      articles: articles.filter(
        (a) =>
          a.titleAr.toLowerCase().includes(q) ||
          a.titleEn.toLowerCase().includes(q) ||
          a.summaryAr.toLowerCase().includes(q),
      ),
      papers: papers.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.abstractAr.toLowerCase().includes(q) ||
          p.authors.toLowerCase().includes(q),
      ),
      universities: universities.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.countryAr.toLowerCase().includes(q) ||
          u.departmentName.toLowerCase().includes(q),
      ),
      organizations: organizations.filter(
        (o) =>
          o.acronym.toLowerCase().includes(q) ||
          o.nameAr.toLowerCase().includes(q) ||
          o.nameEn.toLowerCase().includes(q),
      ),
      glossary: glossary.filter(
        (g) =>
          g.termAr.toLowerCase().includes(q) ||
          g.termEn.toLowerCase().includes(q) ||
          g.definitionAr.toLowerCase().includes(q),
      ),
    };
  }, [searchSubmitted, articles, papers, universities, organizations, glossary]);

  const primaryNav: { id: PageRoute; label: string }[] = [
    { id: 'encyclopedia', label: t.navEncyclopedia },
    { id: 'lab', label: t.navLab },
    { id: 'library', label: t.navLibrary },
    { id: 'universities', label: t.navUniversities },
    { id: 'ai', label: t.navAI },
  ];

  return (
    <ErrorBoundary>
      <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0B172A]">
        {/* Top Bar Contract: strictly 3 zones — 1-line brand wordmark, 5 nav links, 1 primary CTA */}
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="text-base font-bold tracking-tight text-[#0B172A] whitespace-nowrap shrink-0"
              dir="ltr"
            >
              {t.brandTitle}
            </button>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              {primaryNav.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#0B172A] ${
                    route === item.id ? 'text-[#1D4ED8] font-semibold' : ''
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => (user ? navigate('dashboard') : signInWithGoogle())}
                className="hidden sm:inline-flex items-center rounded-md bg-[#0B172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#12233E] whitespace-nowrap shrink-0"
              >
                {user ? t.navDashboard : t.signIn}
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="inline-flex md:hidden items-center justify-center rounded-md border border-slate-200 p-2 text-[#0B172A]"
                aria-label="القائمة"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* Mobile Drawer */}
          {mobileMenuOpen && (
            <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
              <div className="flex flex-col gap-2 text-sm font-medium text-slate-700">
                {[
                  ...primaryNav,
                  { id: 'organizations' as PageRoute, label: t.navOrganizations },
                  { id: 'glossary' as PageRoute, label: t.navGlossary },
                  { id: 'about' as PageRoute, label: t.navAbout },
                  { id: 'dashboard' as PageRoute, label: t.navDashboard },
                  ...(isAdmin ? [{ id: 'admin' as PageRoute, label: t.navAdmin }] : []),
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className="rounded px-3 py-2 text-start hover:bg-slate-100"
                  >
                    {item.label}
                  </button>
                ))}
                {user ? (
                  <button
                    type="button"
                    onClick={() => logOut()}
                    className="mt-2 rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-700"
                  >
                    {t.signOut}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => signInWithGoogle()}
                    className="mt-2 rounded-md bg-[#0B172A] px-3 py-2 text-xs font-semibold text-white"
                  >
                    {t.signIn}
                  </button>
                )}
              </div>
            </div>
          )}
        </header>

        {/* Non-sticky Compact Utility Sub-Ribbon (secondary links + 7-language switcher) */}
        <div className="border-b border-slate-200 bg-[#0B172A] text-slate-200">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" onClick={() => navigate('organizations')} className="hover:text-white whitespace-nowrap shrink-0">
                {t.navOrganizations}
              </button>
              <button type="button" onClick={() => navigate('glossary')} className="hover:text-white whitespace-nowrap shrink-0">
                {t.navGlossary}
              </button>
              <button type="button" onClick={() => navigate('about')} className="hover:text-white whitespace-nowrap shrink-0">
                {t.navAbout}
              </button>
              {isAdmin && (
                <button type="button" onClick={() => navigate('admin')} className="text-blue-300 hover:text-white font-semibold whitespace-nowrap shrink-0">
                  {t.navAdmin}
                </button>
              )}
              {user && (
                <button type="button" onClick={() => logOut()} className="text-slate-400 hover:text-white whitespace-nowrap shrink-0">
                  {t.signOut}
                </button>
              )}
            </div>
            <label className="flex items-center gap-2">
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as LanguageCode)}
                aria-label="Language"
                className="rounded border border-slate-700 bg-[#12233E] px-2 py-1 text-xs text-white focus:outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Optional Admin Announcement Banner */}
        {announcement && (
          <div className="border-b border-blue-200 bg-blue-50 px-4 py-2 text-center text-xs font-medium text-[#1E40AF]">
            {announcement}
          </div>
        )}

        {/* Toast feedback */}
        {toast && (
          <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-md bg-[#0B172A] px-5 py-2.5 text-xs font-medium text-white shadow-lg">
            {toast}
          </div>
        )}

        {/* Main Content Router */}
        <main className="flex-1">
          {route === 'home' && (
            <>
              {/* Hero Section */}
              <section className="relative overflow-hidden bg-[#0B172A] text-white">
                <img
                  src={HERO_IMAGE_URL}
                  alt="معهد أبحاث نووية ومسبح إشعاع شيرينكوف الأزرق"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover opacity-35"
                />
                <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
                  <div className="max-w-3xl">
                    <p className="text-xs font-mono tracking-wider text-blue-300" dir="ltr">
                      WISAM NUCLEAR SCIENCE · AR / EN / FR / DE / RU / ZH / JA
                    </p>
                    <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-5xl">
                      {t.heroTitle}
                    </h1>
                    <p className="mt-4 text-base leading-relaxed text-slate-200">
                      {t.heroSubtitle}
                    </p>

                    {/* Central Scientific Search Box */}
                    <form onSubmit={handleGlobalSearch} className="mt-8 flex flex-col gap-2 sm:flex-row">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder={t.searchPlaceholder}
                          className="w-full rounded-md bg-white py-3.5 pr-10 pl-4 text-sm text-[#0B172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                        />
                      </div>
                      <button
                        type="submit"
                        className="rounded-md bg-[#1D4ED8] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#2563EB] whitespace-nowrap shrink-0"
                      >
                        {t.searchButton}
                      </button>
                    </form>

                    <div className="mt-6 flex flex-wrap gap-4 text-sm">
                      <button
                        type="button"
                        onClick={() => navigate('encyclopedia', 'all')}
                        className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-blue-200"
                      >
                        {t.exploreEncyclopedia} <ArrowIcon className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('lab')}
                        className="inline-flex items-center gap-1.5 text-blue-200 hover:text-white"
                      >
                        {t.openVirtualLab} <ArrowIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Inline Global Search Results */}
              {searchResults && (
                <section className="border-b border-slate-200 bg-white">
                  <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between gap-4">
                      <h2 className="text-lg font-bold text-[#0B172A]">
                        نتائج البحث عن: «{searchSubmitted}»
                      </h2>
                      <div className="flex gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setAiPrefill(searchSubmitted);
                            navigate('ai');
                          }}
                          className="font-semibold text-[#1D4ED8] hover:underline"
                        >
                          اسأل WISAM NUCLEAR AI حول هذا البحث
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchSubmitted('');
                            setSearchQuery('');
                          }}
                          className="text-slate-500 hover:text-[#0B172A]"
                        >
                          إغلاق النتائج
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-4 md:grid-cols-3">
                      {searchResults.articles.slice(0, 3).map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => navigate('encyclopedia', a.sectionId, a.id)}
                          className="rounded-md border border-slate-200 p-4 text-start hover:border-[#1D4ED8]"
                        >
                          <p className="text-xs text-[#1D4ED8]">مقال موسوعي</p>
                          <p className="mt-1 font-bold text-sm text-[#0B172A]">{a.titleAr}</p>
                        </button>
                      ))}
                      {searchResults.papers.slice(0, 3).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => navigate('library')}
                          className="rounded-md border border-slate-200 p-4 text-start hover:border-[#1D4ED8]"
                        >
                          <p className="text-xs text-slate-500">{p.repository} · {p.year}</p>
                          <p className="mt-1 font-bold text-sm text-[#0B172A]" dir="ltr">{p.title}</p>
                        </button>
                      ))}
                      {searchResults.universities.slice(0, 3).map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => navigate('universities')}
                          className="rounded-md border border-slate-200 p-4 text-start hover:border-[#1D4ED8]"
                        >
                          <p className="text-xs text-slate-500">جامعة · {u.countryAr}</p>
                          <p className="mt-1 font-bold text-sm text-[#0B172A]" dir="ltr">{u.name}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {/* Quantitative Encyclopedia & Library Statistics Strip */}
              <section className="border-b border-slate-200 bg-white">
                <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-x-reverse divide-slate-200 px-4 sm:grid-cols-4 sm:px-6 lg:px-8">
                  {[
                    { label: 'أقسام الموسوعة الرئيسية', value: '07' },
                    { label: 'الجامعات العالمية الموثقة', value: String(universities.length) },
                    { label: 'المنظمات والهيئات الدولية', value: String(organizations.length) },
                    { label: 'بوابات الأبحاث العالمية', value: String(RESEARCH_REPOSITORIES.length) },
                  ].map((item) => (
                    <div key={item.label} className="px-4 py-6 text-center">
                      <p className="font-mono text-2xl font-bold text-[#0B172A] tabular-nums sm:text-3xl">{item.value}</p>
                      <p className="mt-1 text-xs text-slate-500">{item.label}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* 7 Scientific Divisions */}
              <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
                <div className="mb-8 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-[#1D4ED8]">البنية الأكاديمية للموسوعة</p>
                    <h2 className="mt-1 text-2xl font-bold text-[#0B172A] sm:text-3xl">أقسام العلوم النووية السبعة</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('encyclopedia', 'all')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
                  >
                    استعراض جميع الفصول <ArrowIcon className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {ENCYCLOPEDIA_SECTIONS.map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => navigate('encyclopedia', sec.id)}
                      className="group flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white text-start hover:border-[#1D4ED8] transition-colors"
                    >
                      {sec.image && (
                        <div className="h-40 w-full overflow-hidden border-b border-slate-100 bg-slate-100">
                          <img
                            src={sec.image}
                            alt={sec.titleAr}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        </div>
                      )}
                      <div className="flex flex-1 flex-col p-6">
                        <p className="font-mono text-xs text-[#1D4ED8]">
                          {sec.order}. {sec.titleEn}
                        </p>
                        <h3 className="mt-1.5 text-lg font-bold text-[#0B172A] group-hover:text-[#1D4ED8]">
                          {sec.titleAr}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-slate-600">{sec.subtitleAr}</p>
                        <p className="mt-auto pt-4 text-xs text-slate-500">
                          <span className="font-mono tabular-nums">{sec.chapters.length}</span> محاور وفصول دراسية
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              {/* Virtual Lab & 3D Spotlight Band */}
              <section className="bg-[#0B172A] py-14 text-white">
                <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
                  <div>
                    <p className="text-xs font-medium text-blue-300">نماذج WebGL تفاعلية + محاكاة فيزيائية آمنة</p>
                    <h2 className="mt-2 text-3xl font-bold leading-snug">المختبر النووي الافتراضي ثلاثي الأبعاد</h2>
                    <p className="mt-3 text-sm leading-relaxed text-slate-300">
                      تفاعل مباشرة مع مقطع ثلاثي الأبعاد لمفاعل الماء المضغوط المدني (PWR) وأجزائه، ونموذج الذرة والنواة، ومحاكاة التحلل الإشعاعي ونصف العمر، والتفاعل المتسلسل التعليمي، والتوهين والتدريع، وحاسبة الجرعات، ومعيار لوسون للاندماج.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('lab')}
                      className="mt-6 inline-flex items-center gap-2 rounded-md bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-[#2563EB]"
                    >
                      {t.openVirtualLab} <ArrowIcon className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    {[
                      'مجسم مفاعل PWR قابل للتفكيك',
                      'نموذج الذرة والإلكترونات 3D',
                      'منحنى التحلل ونصف العمر',
                      'التفاعل المتسلسل ومقارنة k_eff',
                      'التوهين الإشعاعي بالرصاص والخرسانة',
                      'حاسبة الجرعات الآمنة ALARA',
                    ].map((cap) => (
                      <div key={cap} className="rounded-md border border-slate-700/80 bg-[#12233E] p-4 text-slate-200">
                        {cap}
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* Featured Research + Scientific News */}
              <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
                <div className="grid gap-10 lg:grid-cols-3">
                  <div className="lg:col-span-2">
                    <div className="mb-6 flex items-end justify-between">
                      <h2 className="text-2xl font-bold text-[#0B172A]">{t.latestResearch}</h2>
                      <button
                        type="button"
                        onClick={() => navigate('library')}
                        className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                      >
                        فتح المكتبة الكاملة
                      </button>
                    </div>
                    <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                      {papers.slice(0, 4).map((p) => (
                        <article key={p.id} className="p-5">
                          <p className="text-xs text-slate-500">
                            {p.repository} · <span className="font-mono tabular-nums">{p.year}</span> · {p.institution}
                          </p>
                          <h3 className="mt-1 font-bold text-[#0B172A]" dir="ltr">{p.title}</h3>
                          <p className="mt-1.5 text-sm text-slate-600">{p.abstractAr}</p>
                          <a
                            href={safeUrl(p.sourceUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
                          >
                            المصدر الأصلي <ExternalLink className="h-3 w-3" />
                          </a>
                        </article>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h2 className="mb-6 text-2xl font-bold text-[#0B172A]">{t.scientificNews}</h2>
                    <div className="space-y-4">
                      {news.map((item) => (
                        <article key={item.id} className="rounded-lg border border-slate-200 bg-white p-5">
                          <p className="font-mono text-xs text-slate-500 tabular-nums">{item.date} · {item.sourceName}</p>
                          <h3 className="mt-1.5 font-bold text-sm leading-snug text-[#0B172A]">{item.titleAr}</h3>
                          <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.summaryAr}</p>
                          <a
                            href={safeUrl(item.sourceUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
                          >
                            قراءة الخبر من المصدر <ExternalLink className="h-3 w-3" />
                          </a>
                        </article>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              {/* Universities & Organizations Compact Preview */}
              <section className="border-t border-slate-200 bg-white py-14">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                  <div className="grid gap-10 lg:grid-cols-2">
                    <div>
                      <div className="mb-5 flex items-end justify-between">
                        <h2 className="text-2xl font-bold text-[#0B172A]">{t.globalUniversities}</h2>
                        <button type="button" onClick={() => navigate('universities')} className="text-xs font-semibold text-[#1D4ED8] hover:underline">
                          عرض الجامعات الـ {universities.length}
                        </button>
                      </div>
                      <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                        {universities.slice(0, 6).map((u) => (
                          <div key={u.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                            <div>
                              <p className="font-semibold text-[#0B172A]" dir="ltr">{u.name}</p>
                              <p className="text-xs text-slate-500">{u.countryAr} · {u.cityAr}</p>
                            </div>
                            <a href={safeUrl(u.officialUrl)} target="_blank" rel="noopener noreferrer" className="text-xs text-[#1D4ED8] hover:underline shrink-0">
                              الموقع
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-5 flex items-end justify-between">
                        <h2 className="text-2xl font-bold text-[#0B172A]">{t.intlOrganizations}</h2>
                        <button type="button" onClick={() => navigate('organizations')} className="text-xs font-semibold text-[#1D4ED8] hover:underline">
                          عرض الهيئات الـ {organizations.length}
                        </button>
                      </div>
                      <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                        {organizations.slice(0, 6).map((o) => (
                          <div key={o.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                            <div>
                              <p className="font-semibold text-[#0B172A]">{o.nameAr}</p>
                              <p className="text-xs font-mono text-slate-500">{o.acronym} · {o.headquarters}</p>
                            </div>
                            <a href={safeUrl(o.websiteUrl)} target="_blank" rel="noopener noreferrer" className="text-xs text-[#1D4ED8] hover:underline shrink-0">
                              الموقع
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Courses, Glossary Preview & Global Sources */}
              <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
                <div className="grid gap-8 lg:grid-cols-2">
                  <div>
                    <h2 className="mb-4 text-2xl font-bold text-[#0B172A]">{t.academicCourses}</h2>
                    <div className="space-y-4">
                      {ACADEMIC_COURSES.map((c) => (
                        <div key={c.id} className="rounded-lg border border-slate-200 bg-white p-5">
                          <p className="text-xs text-[#1D4ED8]">{c.levelAr}</p>
                          <h3 className="mt-1 font-bold text-[#0B172A]">{c.titleAr}</h3>
                          <p className="mt-1 text-xs text-slate-500">{c.lessons.length} دروس · اختبار معرفي وشهادة إتمام داخلية</p>
                          <button
                            type="button"
                            onClick={() => navigate('dashboard')}
                            className="mt-3 text-xs font-semibold text-[#1D4ED8] hover:underline"
                          >
                            الانتقال للدورة والاختبار
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-4 flex items-end justify-between">
                      <h2 className="text-2xl font-bold text-[#0B172A]">المصطلحات العلمية</h2>
                      <button type="button" onClick={() => navigate('glossary')} className="text-xs font-semibold text-[#1D4ED8] hover:underline">
                        فتح القاموس الصوتي الكامل
                      </button>
                    </div>
                    <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                      {glossary.slice(0, 4).map((g) => (
                        <div key={g.id} className="p-4">
                          <p className="font-bold text-sm text-[#0B172A]">
                            {g.termAr} <span className="font-normal text-xs text-slate-500" dir="ltr">({g.termEn})</span>
                          </p>
                          <p className="mt-1 text-xs text-slate-600">{g.definitionAr}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Global Scientific Source Links */}
                <div className="mt-12 border-t border-slate-200 pt-10">
                  <h2 className="text-lg font-bold text-[#0B172A]">{t.scientificSources}</h2>
                  <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-slate-600" dir="ltr">
                    {RESEARCH_REPOSITORIES.map((repo) => (
                      <a
                        key={repo.name}
                        href={safeUrl(repo.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:text-[#1D4ED8]"
                      >
                        {repo.name} <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                </div>
              </section>
            </>
          )}

          {route === 'encyclopedia' && (
            <EncyclopediaView
              articles={articles}
              initialSectionId={selectedSectionId}
              initialArticleId={selectedArticleId}
              user={user}
              onBookmark={handleBookmark}
            />
          )}

          {route === 'organizations' && (
            <OrganizationsView organizations={organizations} onBookmark={handleBookmark} />
          )}

          {route === 'universities' && (
            <UniversitiesView universities={universities} onBookmark={handleBookmark} />
          )}

          {route === 'library' && (
            <LibraryView papers={papers} onBookmark={handleBookmark} />
          )}

          {route === 'lab' && <VirtualLab />}

          {route === 'ai' && <AIAssistant lang={lang} initialQuery={aiPrefill} />}

          {route === 'glossary' && (
            <GlossaryView terms={glossary} onBookmark={handleBookmark} />
          )}

          {route === 'dashboard' && (
            <UserDashboard user={user} authReady={authReady} lang={lang} />
          )}

          {route === 'admin' && (
            <AdminDashboard
              user={user}
              articles={articles}
              onDataMutated={refreshCloudCatalog}
            />
          )}

          {route === 'about' && <AboutView />}
        </main>

        {/* Clean Institutional Footer */}
        <footer className="border-t border-slate-200 bg-[#0B172A] text-slate-300">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-base font-bold text-white" dir="ltr">WISAM NUCLEAR SCIENCE</p>
                <p className="mt-1 max-w-xl text-xs leading-relaxed text-slate-400">
                  {t.footerDisclaimer}
                </p>
              </div>
              <div className="flex flex-wrap gap-5 text-xs">
                <button type="button" onClick={() => navigate('encyclopedia')} className="hover:text-white">{t.navEncyclopedia}</button>
                <button type="button" onClick={() => navigate('organizations')} className="hover:text-white">{t.navOrganizations}</button>
                <button type="button" onClick={() => navigate('universities')} className="hover:text-white">{t.navUniversities}</button>
                <button type="button" onClick={() => navigate('library')} className="hover:text-white">{t.navLibrary}</button>
                <button type="button" onClick={() => navigate('about')} className="hover:text-white">{t.navAbout}</button>
              </div>
            </div>
            <div className="mt-8 border-t border-slate-800 pt-5 text-xs text-slate-500">
              © {new Date().getFullYear()} WISAM NUCLEAR SCIENCE — موسوعة وسام للعلوم النووية.
            </div>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}
