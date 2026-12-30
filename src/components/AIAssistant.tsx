import { useState, type FormEvent } from 'react';
import { ExternalLink, Loader2, Search } from 'lucide-react';
import type { LanguageCode } from '../data/types';

interface SourceLink {
  url: string;
  title: string;
}

interface Message {
  role: 'user' | 'assistant';
  text: string;
  sources?: SourceLink[];
  error?: boolean;
}

interface AIAssistantProps {
  lang: LanguageCode;
  initialQuery?: string;
}

const MODES = [
  { id: 'qa', label: 'إجابة علمية موثقة' },
  { id: 'simplify', label: 'تبسيط مفهوم' },
  { id: 'translate', label: 'ترجمة مصطلحات' },
  { id: 'compare_reactors', label: 'مقارنة المفاعلات' },
  { id: 'summarize', label: 'تلخيص بحث' },
  { id: 'references', label: 'اقتراح مراجع' },
];

const LEVELS = [
  { id: 'beginner', label: 'مبتدئ' },
  { id: 'university', label: 'جامعي' },
  { id: 'researcher', label: 'باحث متخصص' },
];

const QUICK_PROMPTS = [
  'اشرح الفرق بين المفاعل المائي المضغوط PWR والمفاعل المائي المغلي BWR',
  'كيف يعمل مشروع ITER وما التحديات الفيزيائية لحصر البلازما؟',
  'اقترح مراجع علمية موثوقة عن الحماية من الإشعاع ومبدأ ALARA',
  'ترجم وشرح المصطلحات: Binding Energy, Cross-Section, Moderator',
];

function safeExternalUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
    return null;
  } catch {
    return null;
  }
}

export function AIAssistant({ lang, initialQuery = '' }: AIAssistantProps) {
  const [question, setQuestion] = useState(initialQuery);
  const [mode, setMode] = useState('qa');
  const [level, setLevel] = useState('university');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);

  async function askAI(queryText: string) {
    const trimmed = queryText.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setLoading(true);
    setQuestion('');

    try {
      const resp = await fetch('/api/ai/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: trimmed, lang, level, mode }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: data.details || data.error || 'تعذر الوصول إلى الخدمة البحثية حالياً.',
            error: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: data.answer || 'لم يتم إرجاع نص.',
            sources: Array.isArray(data.sources) ? data.sources : [],
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'حدث خطأ في الاتصال بالخادم. يرجى المحاولة مرة أخرى.',
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    askAI(question);
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <p className="text-xs font-medium text-[#1D4ED8]">محرك البحث العلمي الذكي المدعوم بالمصادر القابلة للتحقق</p>
        <h1 className="mt-1 text-3xl font-bold text-[#0B172A]">WISAM NUCLEAR AI</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          يميز المساعد بين الحقائق العلمية المثبتة والفرضيات البحثية والآراء الهندسية، ويرفق مصادر مؤسسية قابلة للتحقق مع الالتزام الكامل بمعايير السلامة ومنع الانتشار.
        </p>
      </div>

      {/* Controls */}
      <div className="mb-6 grid gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <div>
          <span className="text-xs font-semibold text-slate-600">وظيفة المساعد</span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`rounded px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  mode === m.id ? 'bg-[#0B172A] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="text-xs font-semibold text-slate-600">مستوى الشرح الأكاديمي</span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {LEVELS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLevel(l.id)}
                className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  level === l.id ? 'bg-[#1D4ED8] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Conversation Transcript */}
      <div className="min-h-[280px] space-y-5 rounded-lg border border-slate-200 bg-white p-6">
        {messages.length === 0 ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-500">اختر سؤالاً مقترحاً أو اكتب سؤالك العلمي أدناه:</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => askAI(qp)}
                  className="rounded-md border border-slate-200 bg-slate-50 p-3 text-right text-xs leading-relaxed text-[#0B172A] hover:border-[#1D4ED8] hover:bg-blue-50/40 transition-colors"
                >
                  {qp}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div
              key={idx}
              className={`rounded-lg p-4 ${
                msg.role === 'user'
                  ? 'bg-[#0B172A] text-white'
                  : msg.error
                    ? 'border border-red-200 bg-red-50 text-red-900'
                    : 'border border-slate-200 bg-slate-50 text-[#0B172A]'
              }`}
            >
              <p className="mb-1.5 text-xs font-medium opacity-75">
                {msg.role === 'user' ? 'سؤالك العلمي' : 'WISAM NUCLEAR AI'}
              </p>
              <div className="whitespace-pre-line text-sm leading-relaxed">{msg.text}</div>
              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-4 border-t border-slate-200 pt-3">
                  <p className="mb-2 text-xs font-semibold text-slate-700">المصادر والروابط القابلة للتحقق:</p>
                  <ul className="space-y-1.5">
                    {msg.sources.map((src, sIdx) => {
                      const safeHref = safeExternalUrl(src.url);
                      if (!safeHref) return null;
                      return (
                        <li key={sIdx}>
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs text-[#1D4ED8] hover:underline"
                          >
                            <ExternalLink className="h-3 w-3 shrink-0" />
                            <span>{src.title}</span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          ))
        )}

        {loading && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#1D4ED8]" />
            <span>جاري البحث في المصادر الأكاديمية وصياغة الإجابة الموثقة...</span>
          </div>
        )}
      </div>

      {/* Input form */}
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="اكتب سؤالك العلمي أو الصق ملخص ورقة بحثية..."
          className="flex-1 rounded-md border border-slate-300 bg-white px-4 py-3 text-sm text-[#0B172A] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length < 3}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Search className="h-4 w-4" />
          إرسال الاستفسار
        </button>
      </form>
    </section>
  );
}
