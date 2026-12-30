export type LanguageCode = 'ar' | 'en' | 'fr' | 'de' | 'ru' | 'zh' | 'ja';

export type PageRoute =
  | 'home'
  | 'encyclopedia'
  | 'organizations'
  | 'universities'
  | 'library'
  | 'lab'
  | 'ai'
  | 'glossary'
  | 'dashboard'
  | 'admin'
  | 'about';

export interface SectionInfo {
  id: string;
  order: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  image?: string;
  safetyNoteAr?: string;
  chapters: string[];
}

export interface EncyclopediaArticle {
  id: string;
  sectionId: string;
  bookTitle: string;
  chapterTitle: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  bodyAr: string;
  equations?: string[];
  contentType: 'academic' | 'educational';
  reviewStatus: 'peer-reviewed' | 'verified-editorial' | 'pending';
  status: 'published' | 'draft' | 'archived';
  authorName: string;
  sourceName: string;
  sourceUrl?: string;
  readTimeMin: number;
  updatedDate: string;
}

export interface InternationalOrg {
  id: string;
  acronym: string;
  nameAr: string;
  nameEn: string;
  headquarters: string;
  foundedYear: number;
  overviewAr: string;
  mandateAr: string;
  publicationsAr: string;
  databasesAr: string;
  educationAr: string;
  conferencesAr: string;
  websiteUrl: string;
  researchUrl: string;
}

export interface UniversityRecord {
  id: string;
  name: string;
  countryAr: string;
  cityAr: string;
  region: 'north-america' | 'europe' | 'asia';
  departmentName: string;
  specializationsAr: string[];
  degreesAr: string;
  curriculumNoteAr: string;
  labsAr: string[];
  scholarshipsAr: string;
  admissionsAr: string;
  officialUrl: string;
  departmentUrl: string;
  admissionsUrl: string;
}

export interface ResearchPaperRecord {
  id: string;
  title: string;
  authors: string;
  institution: string;
  year: number;
  category: 'physics' | 'reactors' | 'fusion' | 'medicine' | 'safety' | 'policy';
  repository: string;
  abstractAr: string;
  doi?: string;
  sourceUrl: string;
}

export interface GlossaryEntry {
  id: string;
  termAr: string;
  termEn: string;
  level: 'basic' | 'intermediate' | 'advanced';
  definitionAr: string;
  equation?: string;
  applicationsAr: string;
  relatedTerms: string[];
}

export interface NewsRecord {
  id: string;
  titleAr: string;
  summaryAr: string;
  sourceName: string;
  sourceUrl: string;
  date: string;
}

export interface CourseRecord {
  id: string;
  titleAr: string;
  titleEn: string;
  levelAr: string;
  sectionId: string;
  lessons: { titleAr: string; durationMin: number }[];
  quiz: {
    questionAr: string;
    optionsAr: string[];
    correctIndex: number;
  }[];
}
