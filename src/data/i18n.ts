import type { LanguageCode } from './types';

export interface LangMeta {
  code: LanguageCode;
  nativeName: string;
  dir: 'rtl' | 'ltr';
}

export const LANGUAGES: LangMeta[] = [
  { code: 'ar', nativeName: 'العربية', dir: 'rtl' },
  { code: 'en', nativeName: 'English', dir: 'ltr' },
  { code: 'fr', nativeName: 'Français', dir: 'ltr' },
  { code: 'de', nativeName: 'Deutsch', dir: 'ltr' },
  { code: 'ru', nativeName: 'Русский', dir: 'ltr' },
  { code: 'zh', nativeName: '中文', dir: 'ltr' },
  { code: 'ja', nativeName: '日本語', dir: 'ltr' },
];

export interface UIStrings {
  brandTitle: string;
  navEncyclopedia: string;
  navLab: string;
  navLibrary: string;
  navUniversities: string;
  navOrganizations: string;
  navGlossary: string;
  navAI: string;
  navAbout: string;
  navDashboard: string;
  navAdmin: string;
  signIn: string;
  signOut: string;
  heroTitle: string;
  heroSubtitle: string;
  searchPlaceholder: string;
  searchButton: string;
  exploreEncyclopedia: string;
  openVirtualLab: string;
  latestResearch: string;
  academicCourses: string;
  libraryStats: string;
  scientificSources: string;
  globalUniversities: string;
  intlOrganizations: string;
  scientificNews: string;
  footerDisclaimer: string;
}

export const UI_STRINGS: Record<LanguageCode, UIStrings> = {
  ar: {
    brandTitle: 'WISAM NUCLEAR SCIENCE',
    navEncyclopedia: 'الموسوعة',
    navLab: 'المختبر 3D',
    navLibrary: 'المكتبة',
    navUniversities: 'الجامعات',
    navOrganizations: 'المنظمات',
    navGlossary: 'المصطلحات',
    navAI: 'الباحث AI',
    navAbout: 'عن الموسوعة',
    navDashboard: 'حسابي',
    navAdmin: 'الإدارة',
    signIn: 'تسجيل الدخول',
    signOut: 'خروج',
    heroTitle: 'الموسوعة العالمية للعلوم النووية والمفاعلات والطاقة والتقنيات السلمية',
    heroSubtitle:
      'مرجع أكاديمي متعدد اللغات يجمع الفيزياء النووية وهندسة المفاعلات والأبحاث المحكمة من الجامعات العالمية والهيئات الدولية ضمن مختبر افتراضي ثلاثي الأبعاد.',
    searchPlaceholder: 'ابحث في المقالات، المفاعلات، الجامعات، المنظمات، أو المصطلحات النووية...',
    searchButton: 'بحث علمي',
    exploreEncyclopedia: 'تصفح الأقسام السبعة',
    openVirtualLab: 'دخول المختبر الافتراضي',
    latestResearch: 'أحدث الأبحاث والتقارير المرجعية',
    academicCourses: 'الدورات الأكاديمية والاختبارات',
    libraryStats: 'إحصاءات الموسوعة والمكتبة',
    scientificSources: 'بوابات المصادر العلمية العالمية',
    globalUniversities: 'دليل الجامعات العالمية',
    intlOrganizations: 'المنظمات والهيئات الدولية',
    scientificNews: 'أخبار البحث والتطوير النووي',
    footerDisclaimer:
      'موسوعة علمية أكاديمية مستقلة للأغراض التعليمية والبحثية والسلمية فقط — تلتزم بمعايير النزاهة العلمية ومنع الانتشار.',
  },
  en: {
    brandTitle: 'WISAM NUCLEAR SCIENCE',
    navEncyclopedia: 'Encyclopedia',
    navLab: '3D Lab',
    navLibrary: 'Library',
    navUniversities: 'Universities',
    navOrganizations: 'Organizations',
    navGlossary: 'Glossary',
    navAI: 'AI Research',
    navAbout: 'About',
    navDashboard: 'Account',
    navAdmin: 'Admin',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    heroTitle: 'Global Encyclopedia of Nuclear Science, Reactors & Peaceful Technologies',
    heroSubtitle:
      'A multilingual academic reference uniting nuclear physics, civil reactor engineering, verified research repositories, global universities, and interactive 3D educational simulations.',
    searchPlaceholder: 'Search articles, reactors, universities, organizations, or terminology...',
    searchButton: 'Search',
    exploreEncyclopedia: 'Browse 7 Divisions',
    openVirtualLab: 'Open Virtual Lab',
    latestResearch: 'Featured Peer-Reviewed & Institutional Reports',
    academicCourses: 'Academic Courses & Assessments',
    libraryStats: 'Encyclopedia & Library Index',
    scientificSources: 'Global Scientific Repositories',
    globalUniversities: 'Global Universities Directory',
    intlOrganizations: 'International Organizations',
    scientificNews: 'Nuclear Research News',
    footerDisclaimer:
      'Independent academic encyclopedia dedicated strictly to peaceful, educational, and verifiable nuclear science.',
  },
  fr: {
    brandTitle: 'WISAM NUCLEAR SCIENCE',
    navEncyclopedia: 'Encyclopédie',
    navLab: 'Labo 3D',
    navLibrary: 'Bibliothèque',
    navUniversities: 'Universités',
    navOrganizations: 'Organisations',
    navGlossary: 'Glossaire',
    navAI: 'IA Scientifique',
    navAbout: 'À propos',
    navDashboard: 'Mon compte',
    navAdmin: 'Admin',
    signIn: 'Connexion',
    signOut: 'Déconnexion',
    heroTitle: 'Encyclopédie mondiale des sciences nucléaires, réacteurs et technologies pacifiques',
    heroSubtitle:
      'Référence académique multilingue réunissant physique nucléaire, réacteurs civils, universités mondiales et simulations éducatives 3D.',
    searchPlaceholder: 'Rechercher articles, réacteurs, universités ou termes scientifiques...',
    searchButton: 'Rechercher',
    exploreEncyclopedia: 'Explorer les 7 sections',
    openVirtualLab: 'Ouvrir le laboratoire 3D',
    latestResearch: 'Publications et rapports de référence',
    academicCourses: 'Cours académiques',
    libraryStats: 'Statistiques de la bibliothèque',
    scientificSources: 'Sources scientifiques mondiales',
    globalUniversities: 'Universités mondiales',
    intlOrganizations: 'Organisations internationales',
    scientificNews: 'Actualités scientifiques',
    footerDisclaimer:
      'Encyclopédie académique indépendante dédiée à la science nucléaire pacifique et vérifiable.',
  },
  de: {
    brandTitle: 'WISAM NUCLEAR SCIENCE',
    navEncyclopedia: 'Enzyklopädie',
    navLab: '3D-Labor',
    navLibrary: 'Bibliothek',
    navUniversities: 'Universitäten',
    navOrganizations: 'Organisationen',
    navGlossary: 'Glossar',
    navAI: 'KI-Forschung',
    navAbout: 'Über uns',
    navDashboard: 'Konto',
    navAdmin: 'Verwaltung',
    signIn: 'Anmelden',
    signOut: 'Abmelden',
    heroTitle: 'Weltweite Enzyklopädie der Kernwissenschaft, Reaktoren und friedlichen Technologien',
    heroSubtitle:
      'Mehrsprachige akademische Plattform für Kernphysik, zivile Reaktortechnik, Universitäten und interaktive 3D-Lernmodelle.',
    searchPlaceholder: 'Artikel, Reaktoren, Universitäten oder Fachbegriffe suchen...',
    searchButton: 'Suchen',
    exploreEncyclopedia: '7 Fachbereiche',
    openVirtualLab: 'Virtuelles Labor öffnen',
    latestResearch: 'Aktuelle Fachliteratur & Berichte',
    academicCourses: 'Akademische Kurse',
    libraryStats: 'Bibliotheksübersicht',
    scientificSources: 'Wissenschaftliche Quellen',
    globalUniversities: 'Globale Universitäten',
    intlOrganizations: 'Internationale Organisationen',
    scientificNews: 'Forschungsnachrichten',
    footerDisclaimer:
      'Unabhängige akademische Enzyklopädie ausschließlich für friedliche Bildungs- und Forschungszwecke.',
  },
  ru: {
    brandTitle: 'WISAM NUCLEAR SCIENCE',
    navEncyclopedia: 'Энциклопедия',
    navLab: '3D Лаборатория',
    navLibrary: 'Библиотека',
    navUniversities: 'Университеты',
    navOrganizations: 'Организации',
    navGlossary: 'Глоссарий',
    navAI: 'ИИ-поиск',
    navAbout: 'О проекте',
    navDashboard: 'Кабинет',
    navAdmin: 'Админ',
    signIn: 'Войти',
    signOut: 'Выйти',
    heroTitle: 'Мировая энциклопедия ядерной науки, реакторов и мирных технологий',
    heroSubtitle:
      'Многоязычный академический справочник по ядерной физике, гражданской энергетике, ведущим университетам и 3D-симуляциям.',
    searchPlaceholder: 'Поиск статей, реакторов, университетов или терминов...',
    searchButton: 'Поиск',
    exploreEncyclopedia: 'Открыть 7 разделов',
    openVirtualLab: 'Виртуальная лаборатория',
    latestResearch: 'Научные публикации и отчёты',
    academicCourses: 'Учебные курсы',
    libraryStats: 'Статистика библиотеки',
    scientificSources: 'Научные базы данных',
    globalUniversities: 'Мировые университеты',
    intlOrganizations: 'Международные организации',
    scientificNews: 'Научные новости',
    footerDisclaimer:
      'Независимая научная энциклопедия исключительно для мирных образовательных и исследовательских целей.',
  },
  zh: {
    brandTitle: 'WISAM NUCLEAR SCIENCE',
    navEncyclopedia: '百科全书',
    navLab: '3D 实验室',
    navLibrary: '科学图书馆',
    navUniversities: '全球大学',
    navOrganizations: '国际组织',
    navGlossary: '术语词典',
    navAI: 'AI 助手',
    navAbout: '关于我们',
    navDashboard: '个人中心',
    navAdmin: '管理后台',
    signIn: '登录',
    signOut: '退出',
    heroTitle: '全球核科学、反应堆与和平核技术百科全书',
    heroSubtitle:
      '多语言学术参考平台，汇集核物理基础、民用反应堆工程、国际权威机构、全球高校及三维互动教学实验。',
    searchPlaceholder: '搜索文章、反应堆、大学、国际组织或专业术语...',
    searchButton: '科学搜索',
    exploreEncyclopedia: '浏览七大分卷',
    openVirtualLab: '进入虚拟实验室',
    latestResearch: '精选同行评审与机构报告',
    academicCourses: '学术课程与测验',
    libraryStats: '图书馆数据概览',
    scientificSources: '全球权威文献数据库',
    globalUniversities: '全球核科学高校目录',
    intlOrganizations: '国际核能机构',
    scientificNews: '核科研动态',
    footerDisclaimer:
      '独立学术百科平台，严格服务于和平核科学教育、研究与核不扩散理念。',
  },
  ja: {
    brandTitle: 'WISAM NUCLEAR SCIENCE',
    navEncyclopedia: '百科事典',
    navLab: '3D実験室',
    navLibrary: '図書館',
    navUniversities: '世界大学',
    navOrganizations: '国際機関',
    navGlossary: '用語辞典',
    navAI: 'AIリサーチ',
    navAbout: '概要',
    navDashboard: 'マイページ',
    navAdmin: '管理画面',
    signIn: 'ログイン',
    signOut: 'ログアウト',
    heroTitle: '原子力科学・原子炉・平和利用技術の世界百科事典',
    heroSubtitle:
      '原子核物理、民生用原子炉工学、国際機関・世界の大学情報、3D教育シミュレーションを統合した多言語学術プラットフォーム。',
    searchPlaceholder: '記事、原子炉、大学、国際機関、専門用語を検索...',
    searchButton: '検索',
    exploreEncyclopedia: '7部門を閲覧',
    openVirtualLab: 'バーチャル実験室',
    latestResearch: '厳選論文・国際機関レポート',
    academicCourses: '学術コース・確認テスト',
    libraryStats: '百科事典・図書館指標',
    scientificSources: '世界の学術リポジトリ',
    globalUniversities: '世界の原子力大学',
    intlOrganizations: '国際原子力機関一覧',
    scientificNews: '最新研究ニュース',
    footerDisclaimer:
      '平和的・教育的・検証可能な原子力科学に特化した独立学術百科事典です。',
  },
};
