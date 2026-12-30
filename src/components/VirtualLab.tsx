import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ThreeNuclearScene, type SceneMode } from './ThreeNuclearScene';
import { MathFormula } from './MathFormula';

type LabTab = '3d' | 'decay' | 'fission' | 'heat' | 'compare' | 'shielding' | 'dose' | 'fusion';

const ISOTOPES = [
  { id: 'tc99m', name: 'Tc-99m (الطب النووي)', halfLife: 6.0, unit: 'ساعة' },
  { id: 'i131', name: 'I-131 (اليود الطبي)', halfLife: 8.02, unit: 'يوم' },
  { id: 'co60', name: 'Co-60 (التعقيم الإشعاعي)', halfLife: 5.27, unit: 'سنة' },
  { id: 'c14', name: 'C-14 (التأريخ الكربوني)', halfLife: 5730, unit: 'سنة' },
];

const SHIELD_MATERIALS = [
  { id: 'lead', name: 'الرصاص (Pb)', mu: 0.78 },
  { id: 'concrete', name: 'الخرسانة الكثيفة', mu: 0.16 },
  { id: 'water', name: 'الماء النقي', mu: 0.068 },
  { id: 'steel', name: 'الفولاذ', mu: 0.44 },
];

const REACTOR_COMPARISON = [
  {
    type: 'PWR (مائي مضغوط)',
    moderator: 'ماء خفيف',
    coolant: 'ماء مضغوط (15.5 MPa)',
    fuel: 'UO₂ (3–5% U-235)',
    safety: 'دائرتان معزولتان + حواجز متعددة',
    temp: '~315°C',
  },
  {
    type: 'BWR (مائي مغلي)',
    moderator: 'ماء خفيف',
    coolant: 'ماء/بخار (7 MPa)',
    fuel: 'UO₂ (3–4% U-235)',
    safety: 'دائرة بخار مباشرة + تدريع توربين',
    temp: '~285°C',
  },
  {
    type: 'PHWR / CANDU',
    moderator: 'ماء ثقيل (D₂O)',
    coolant: 'ماء ثقيل مضغوط',
    fuel: 'يورانيوم طبيعي',
    safety: 'تبديل وقود مستمر + أمان سلبي',
    temp: '~310°C',
  },
  {
    type: 'HTGR (غازي حرارة عالية)',
    moderator: 'غرافيت',
    coolant: 'غاز الهيليوم',
    fuel: 'جسيمات TRISO مغلفة',
    safety: 'استقرار حراري ذاتي فائق',
    temp: '750–950°C',
  },
  {
    type: 'Fast Reactor (سريع)',
    moderator: 'لا يوجد',
    coolant: 'معدن سائل / غاز',
    fuel: 'وقود معاد تدويره',
    safety: 'دورة وقود أكثر استدامة',
    temp: '500–550°C',
  },
  {
    type: 'SMR (نمطي صغير)',
    moderator: 'ماء / غرافيت',
    coolant: 'ماء / ملح / هيليوم',
    fuel: 'LEU / HALEU مدني',
    safety: 'تبريد بالحمل الطبيعي السلبي',
    temp: 'متفاوت حسب التصميم',
  },
];

export function VirtualLab() {
  const [tab, setTab] = useState<LabTab>('3d');
  const [sceneMode, setSceneMode] = useState<SceneMode>('reactor');

  // Decay simulation
  const [isotopeId, setIsotopeId] = useState('tc99m');
  const [initialN, setInitialN] = useState(1000);
  const [halfLifeCount, setHalfLifeCount] = useState(6);

  // Conceptual Fission chain reaction
  const [kEff, setKEff] = useState(1.0);
  const [generations, setGenerations] = useState(10);

  // Simplified Heat Transfer
  const [thermalMW, setThermalMW] = useState(3000);
  const [flowRate, setFlowRate] = useState(16000);

  // Shielding attenuation
  const [shieldId, setShieldId] = useState('lead');
  const [maxThickness, setMaxThickness] = useState(10);

  // Educational Dose calculator (safe natural/medical range)
  const [distanceM, setDistanceM] = useState(2);
  const [exposureHours, setExposureHours] = useState(1);
  const [refDoseMicroSvPerHr, setRefDoseMicroSvPerHr] = useState(0.15);

  // Fusion Lawson criterion conceptual curve
  const [plasmaTempKeV, setPlasmaTempKeV] = useState(15);

  const activeIsotope = ISOTOPES.find((i) => i.id === isotopeId) || ISOTOPES[0];
  const decayData = useMemo(() => {
    const pts = [];
    const totalTime = activeIsotope.halfLife * halfLifeCount;
    for (let i = 0; i <= 24; i++) {
      const t = (totalTime * i) / 24;
      const rem = initialN * Math.pow(0.5, t / activeIsotope.halfLife);
      pts.push({
        t: Number(t.toFixed(1)),
        remaining: Number(rem.toFixed(1)),
      });
    }
    return pts;
  }, [activeIsotope, initialN, halfLifeCount]);

  const chainData = useMemo(() => {
    const pts = [];
    let pop = 10;
    for (let g = 0; g <= generations; g++) {
      pts.push({ gen: g, neutrons: Number(Math.min(pop, 5000).toFixed(1)) });
      pop = pop * kEff;
    }
    return pts;
  }, [kEff, generations]);

  const activeShield = SHIELD_MATERIALS.find((m) => m.id === shieldId) || SHIELD_MATERIALS[0];
  const shieldData = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 20; i++) {
      const x = (maxThickness * i) / 20;
      const pct = 100 * Math.exp(-activeShield.mu * x);
      pts.push({ cm: Number(x.toFixed(1)), intensity: Number(pct.toFixed(2)) });
    }
    return pts;
  }, [activeShield, maxThickness]);

  // Simplified educational thermal-hydraulic delta T (Cp water ~ 4.2 kJ/kg·K under high pressure approx 5.2 kJ/kg·K)
  const deltaT = useMemo(() => {
    const cp = 5.2;
    return ((thermalMW * 1000) / (Math.max(1000, flowRate) * cp)).toFixed(1);
  }, [thermalMW, flowRate]);
  const electricMW = Math.round(thermalMW * 0.335);

  // Inverse-square dose estimate in microSieverts (safe educational scale)
  const doseAtDistance = useMemo(() => {
    return (refDoseMicroSvPerHr / Math.max(0.25, distanceM * distanceM)) * exposureHours;
  }, [refDoseMicroSvPerHr, distanceM, exposureHours]);

  // Conceptual D-T reactivity / confinement parameter curve
  const fusionCurve = useMemo(() => {
    const pts = [];
    for (let T = 5; T <= 40; T += 2.5) {
      // Qualitative Bosch-Hale shaped triple-product curve around optimal 14–20 keV
      const ideal = 3.0 * (Math.pow(15 / T, 0.85) + Math.pow(T / 22, 1.35)) * 0.55;
      pts.push({ T, tripleProduct: Number(ideal.toFixed(2)) });
    }
    return pts;
  }, []);

  const labs: { id: LabTab; label: string }[] = [
    { id: '3d', label: 'المجسمات ثلاثية الأبعاد' },
    { id: 'decay', label: 'التحلل ونصف العمر' },
    { id: 'fission', label: 'التفاعل المتسلسل' },
    { id: 'heat', label: 'انتقال الحرارة' },
    { id: 'compare', label: 'مقارنة المفاعلات' },
    { id: 'shielding', label: 'التوهين والتدريع' },
    { id: 'dose', label: 'حاسبة الجرعات' },
    { id: 'fusion', label: 'البلازما والاندماج' },
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8]">محاكاة تعليمية آمنة لأغراض الدراسة والفهم المفاهيمي</p>
          <h1 className="mt-1 text-3xl font-bold text-[#0B172A]">المختبر النووي الافتراضي</h1>
        </div>
        <p className="max-w-xl text-sm text-slate-600">
          جميع النماذج هنا مبسطة للأغراض الأكاديمية فقط ولا تمثل مواصفات تشغيلية لمفاعلات حقيقية أو أنظمة تخصيب.
        </p>
      </div>

      {/* Interactive filter/tab bar */}
      <div className="mb-6 flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-1.5">
        {labs.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => setTab(l.id)}
            className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === l.id
                ? 'bg-[#0B172A] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#0B172A]'
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>

      {tab === '3d' && (
        <div className="space-y-4">
          <ThreeNuclearScene mode={sceneMode} onModeChange={setSceneMode} />
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-base font-semibold text-[#0B172A]">إرشادات الاستكشاف ثلاثي الأبعاد</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                اسحب بالماوس أو اللمس لتدوير المجسم، واستخدم العجلة للتقريب والتبعيد. يتيح شريط التحكم السفلي تفكيك الطبقات لاستكشاف قلب الوقود وقضبان التحكم ومبنى الاحتواء في المفاعل، أو استعراض مستويات الإلكترونات في نموذج الذرة.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-base font-semibold text-[#0B172A]">المعادلات المرجعية للعرض</h3>
              <div className="mt-2 flex flex-wrap gap-4 text-sm text-[#0B172A]">
                <MathFormula latex="A = Z + N" />
                <MathFormula latex="k_{\text{eff}} = 1" />
                <MathFormula latex="R \approx R_0 A^{1/3}" />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                عند خفض قضبان التحكم داخل القلب يزداد امتصاص النيوترونات وتنخفض شدة وهج شيرينكوف التوضيحي.
              </p>
            </div>
          </div>
        </div>
      )}

      {tab === 'decay' && (
        <div className="grid gap-6 rounded-lg border border-slate-200 bg-white p-6 lg:grid-cols-3">
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-[#0B172A]">محاكاة التحلل الإشعاعي ونصف العمر</h2>
            <MathFormula latex="N(t) = N_0 e^{-\lambda t}, \quad \lambda = \frac{\ln 2}{T_{1/2}}" display />
            <label className="block text-sm">
              <span className="font-medium text-slate-700">اختر النظير المشع</span>
              <select
                value={isotopeId}
                onChange={(e) => setIsotopeId(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {ISOTOPES.map((i) => (
                  <option key={i.id} value={i.id}>{i.name}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <div className="flex justify-between">
                <span className="font-medium text-slate-700">العدد الابتدائي للنوى</span>
                <span className="font-mono tabular-nums text-[#1D4ED8]">{initialN}</span>
              </div>
              <input type="range" min={100} max={5000} step={100} value={initialN} onChange={(e) => setInitialN(Number(e.target.value))} className="mt-2 w-full accent-[#1D4ED8]" />
            </label>
            <label className="block text-sm">
              <div className="flex justify-between">
                <span className="font-medium text-slate-700">عدد فترات نصف العمر</span>
                <span className="font-mono tabular-nums text-[#1D4ED8]">{halfLifeCount} × T½</span>
              </div>
              <input type="range" min={2} max={10} step={1} value={halfLifeCount} onChange={(e) => setHalfLifeCount(Number(e.target.value))} className="mt-2 w-full accent-[#1D4ED8]" />
            </label>
            <div className="border-t border-slate-200 pt-4 text-sm text-slate-600">
              <p>نصف العمر: <span className="font-mono font-semibold text-[#0B172A] tabular-nums">{activeIsotope.halfLife}</span> {activeIsotope.unit}</p>
              <p className="mt-1">النوى المتبقية في نهاية المدة: <span className="font-mono font-semibold text-[#1D4ED8] tabular-nums">{(initialN * Math.pow(0.5, halfLifeCount)).toFixed(1)}</span></p>
            </div>
          </div>
          <div className="lg:col-span-2 h-[340px]" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={decayData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="t" tick={{ fontSize: 11 }} label={{ value: `Time (${activeIsotope.unit})`, position: 'insideBottom', offset: -4, fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="remaining" stroke="#1D4ED8" fill="#DBEAFE" strokeWidth={2.5} name="Remaining Nuclei" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {tab === 'fission' && (
        <div className="grid gap-6 rounded-lg border border-slate-200 bg-white p-6 lg:grid-cols-3">
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-[#0B172A]">رسم بياني للتفاعل المتسلسل التعليمي</h2>
            <MathFormula latex="N_g = N_0 \cdot (k_{\text{eff}})^g" display />
            <label className="block text-sm">
              <div className="flex justify-between">
                <span className="font-medium text-slate-700">معامل التكاثر الفعال (k_eff)</span>
                <span className="font-mono tabular-nums font-semibold text-[#1D4ED8]">{kEff.toFixed(2)}</span>
              </div>
              <input type="range" min={0.6} max={1.35} step={0.05} value={kEff} onChange={(e) => setKEff(Number(e.target.value))} className="mt-2 w-full accent-[#1D4ED8]" />
            </label>
            <label className="block text-sm">
              <div className="flex justify-between">
                <span className="font-medium text-slate-700">عدد الأجيال</span>
                <span className="font-mono tabular-nums text-[#1D4ED8]">{generations}</span>
              </div>
              <input type="range" min={5} max={16} step={1} value={generations} onChange={(e) => setGenerations(Number(e.target.value))} className="mt-2 w-full accent-[#1D4ED8]" />
            </label>
            <div className="rounded border border-slate-200 bg-slate-50 p-3 text-sm">
              <span className="font-semibold text-[#0B172A]">الحالة التوضيحية: </span>
              <span className={kEff < 0.99 ? 'text-slate-700' : kEff <= 1.01 ? 'text-[#1D4ED8] font-semibold' : 'text-amber-700 font-semibold'}>
                {kEff < 0.99
                  ? 'دون الحرجة (Subcritical) — يتناقص التفاعل تدريجياً'
                  : kEff <= 1.01
                    ? 'حرجة مستقرة (Critical) — وضع التشغيل المدني المستمر'
                    : 'فوق الحرجة (Supercritical) — تتزايد الاستطاعة (تُقيّد بسقف تعليمي للرسم)'}
              </span>
            </div>
          </div>
          <div className="lg:col-span-2 h-[340px]" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chainData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="gen" tick={{ fontSize: 11 }} label={{ value: 'Generation', position: 'insideBottom', offset: -4, fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="neutrons" stroke="#0B172A" strokeWidth={2.5} dot={{ r: 3, fill: '#1D4ED8' }} name="Neutron Population" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {tab === 'heat' && (
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold text-[#0B172A]">نموذج مبسط لانتقال الحرارة في مفاعل افتراضي</h2>
          <p className="mt-1 text-sm text-slate-600">يوضح العلاقة الأساسية بين القدرة الحرارية ومعدل تدفق المبرد وارتفاع درجة الحرارة والكهرباء المولدة.</p>
          <div className="mt-4">
            <MathFormula latex="Q = \dot{m} \, c_p \, \Delta T \quad \Rightarrow \quad W_e \approx \eta_{\text{th}} \, Q" display />
          </div>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div className="space-y-4">
              <label className="block text-sm">
                <div className="flex justify-between">
                  <span className="font-medium text-slate-700">القدرة الحرارية (MWth)</span>
                  <span className="font-mono tabular-nums text-[#1D4ED8]">{thermalMW} MW</span>
                </div>
                <input type="range" min={300} max={4000} step={100} value={thermalMW} onChange={(e) => setThermalMW(Number(e.target.value))} className="mt-2 w-full accent-[#1D4ED8]" />
              </label>
              <label className="block text-sm">
                <div className="flex justify-between">
                  <span className="font-medium text-slate-700">معدل تدفق المبرد (kg/s)</span>
                  <span className="font-mono tabular-nums text-[#1D4ED8]">{flowRate.toLocaleString()} kg/s</span>
                </div>
                <input type="range" min={4000} max={25000} step={500} value={flowRate} onChange={(e) => setFlowRate(Number(e.target.value))} className="mt-2 w-full accent-[#1D4ED8]" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-5">
                <p className="text-xs text-slate-500">فارق الحرارة التقريبي (ΔT)</p>
                <p className="mt-2 font-mono text-3xl font-bold text-[#0B172A] tabular-nums">{deltaT} <span className="text-sm font-normal text-slate-500">°C</span></p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-5">
                <p className="text-xs text-slate-500">القدرة الكهربائية المقدّرة (33.5%)</p>
                <p className="mt-2 font-mono text-3xl font-bold text-[#1D4ED8] tabular-nums">{electricMW} <span className="text-sm font-normal text-slate-500">MWe</span></p>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'compare' && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-xl font-bold text-[#0B172A]">مقارنة تقنية بين أنواع المفاعلات المدنية</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">نوع المفاعل</th>
                  <th className="px-4 py-3">المهدئ</th>
                  <th className="px-4 py-3">المبرد</th>
                  <th className="px-4 py-3">الوقود</th>
                  <th className="px-4 py-3">خصائص الأمان</th>
                  <th className="px-4 py-3">حرارة التشغيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {REACTOR_COMPARISON.map((row) => (
                  <tr key={row.type} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-[#0B172A]">{row.type}</td>
                    <td className="px-4 py-3 text-slate-600">{row.moderator}</td>
                    <td className="px-4 py-3 text-slate-600">{row.coolant}</td>
                    <td className="px-4 py-3 text-slate-600">{row.fuel}</td>
                    <td className="px-4 py-3 text-slate-600">{row.safety}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#1D4ED8]">{row.temp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'shielding' && (
        <div className="grid gap-6 rounded-lg border border-slate-200 bg-white p-6 lg:grid-cols-3">
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-[#0B172A]">محاكاة التوهين الإشعاعي (أشعة غاما)</h2>
            <MathFormula latex="I(x) = I_0 e^{-\mu x}" display />
            <label className="block text-sm">
              <span className="font-medium text-slate-700">مادة التدريع</span>
              <select value={shieldId} onChange={(e) => setShieldId(e.target.value)} className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
                {SHIELD_MATERIALS.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} — μ ≈ {m.mu} cm⁻¹</option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <div className="flex justify-between">
                <span className="font-medium text-slate-700">السماكة القصوى (cm)</span>
                <span className="font-mono tabular-nums text-[#1D4ED8]">{maxThickness} cm</span>
              </div>
              <input type="range" min={2} max={40} step={2} value={maxThickness} onChange={(e) => setMaxThickness(Number(e.target.value))} className="mt-2 w-full accent-[#1D4ED8]" />
            </label>
            <p className="border-t border-slate-200 pt-3 text-sm text-slate-600">
              سمك النصف (HVL): <span className="font-mono font-semibold text-[#0B172A] tabular-nums">{(Math.LN2 / activeShield.mu).toFixed(2)} cm</span>
            </p>
          </div>
          <div className="lg:col-span-2 h-[340px]" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={shieldData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="cm" tick={{ fontSize: 11 }} label={{ value: 'Shield Thickness (cm)', position: 'insideBottom', offset: -4, fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit="%" />
                <Tooltip />
                <Area type="monotone" dataKey="intensity" stroke="#0B172A" fill="#E2E8F0" strokeWidth={2.5} name="Remaining Intensity (%)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {tab === 'dose' && (
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-bold text-[#0B172A]">حاسبة تعليمية للجرعات الإشعاعية (ضمن نطاق السلامة)</h2>
          <p className="mt-1 text-sm text-slate-600">تطبق قانون التربيع العكسي ومبدأ ALARA (الزمن والمسافة) ومقارنة النتيجة بمصادر إشعاعية مألوفة.</p>
          <div className="mt-4">
            <MathFormula latex="D = \dot{D}_0 \cdot \left(\frac{1}{d^2}\right) \cdot t" display />
          </div>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div className="space-y-4">
              <label className="block text-sm">
                <div className="flex justify-between">
                  <span className="font-medium text-slate-700">المسافة من المصدر (m)</span>
                  <span className="font-mono tabular-nums text-[#1D4ED8]">{distanceM.toFixed(1)} m</span>
                </div>
                <input type="range" min={0.5} max={10} step={0.5} value={distanceM} onChange={(e) => setDistanceM(Number(e.target.value))} className="mt-2 w-full accent-[#1D4ED8]" />
              </label>
              <label className="block text-sm">
                <div className="flex justify-between">
                  <span className="font-medium text-slate-700">مدة التواجد (ساعات)</span>
                  <span className="font-mono tabular-nums text-[#1D4ED8]">{exposureHours} hr</span>
                </div>
                <input type="range" min={0.5} max={24} step={0.5} value={exposureHours} onChange={(e) => setExposureHours(Number(e.target.value))} className="mt-2 w-full accent-[#1D4ED8]" />
              </label>
              <label className="block text-sm">
                <div className="flex justify-between">
                  <span className="font-medium text-slate-700">معدل مرجعي عند 1 متر (µSv/h)</span>
                  <span className="font-mono tabular-nums text-[#1D4ED8]">{refDoseMicroSvPerHr.toFixed(2)} µSv/h</span>
                </div>
                <input type="range" min={0.05} max={2} step={0.05} value={refDoseMicroSvPerHr} onChange={(e) => setRefDoseMicroSvPerHr(Number(e.target.value))} className="mt-2 w-full accent-[#1D4ED8]" />
              </label>
            </div>
            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-5">
              <p className="text-xs text-slate-500">الجرعة التراكمية المقدّرة</p>
              <p className="font-mono text-3xl font-bold text-[#0B172A] tabular-nums">
                {doseAtDistance.toFixed(3)} <span className="text-sm font-normal text-slate-500">µSv</span>
              </p>
              <div className="border-t border-slate-200 pt-3 text-xs leading-relaxed text-slate-600 space-y-1">
                <p>متوسط الخلفية الإشعاعية الطبيعية عالمياً: <span className="font-mono tabular-nums">~2,400 µSv/year</span> (UNSCEAR)</p>
                <p>صورة أشعة سينية للصدر: <span className="font-mono tabular-nums">~50–100 µSv</span></p>
                <p>الحد التنظيمي المهني الموصى به (ICRP): <span className="font-mono tabular-nums">20,000 µSv/year</span></p>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'fusion' && (
        <div className="grid gap-6 rounded-lg border border-slate-200 bg-white p-6 lg:grid-cols-3">
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-[#0B172A]">محاكاة تعليمية للبلازما ومعيار لوسون</h2>
            <MathFormula latex="n T \tau_E \ge 3 \times 10^{21}\text{ m}^{-3}\text{keV}\cdot\text{s}" display />
            <label className="block text-sm">
              <div className="flex justify-between">
                <span className="font-medium text-slate-700">حرارة البلازما (keV)</span>
                <span className="font-mono tabular-nums text-[#1D4ED8]">{plasmaTempKeV} keV</span>
              </div>
              <input type="range" min={5} max={40} step={1} value={plasmaTempKeV} onChange={(e) => setPlasmaTempKeV(Number(e.target.value))} className="mt-2 w-full accent-[#1D4ED8]" />
            </label>
            <div className="rounded border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
              <p>تعادل تقريباً: <span className="font-mono font-semibold text-[#0B172A] tabular-nums">{(plasmaTempKeV * 11.6).toFixed(0)}</span> مليون كلفن.</p>
              <p className="mt-1">النطاق الأمثل لتفاعل الديوتيريوم-التريتيوم (D-T) في التوكاماك يقع حول <span className="font-mono">14–20 keV</span>.</p>
            </div>
          </div>
          <div className="lg:col-span-2 h-[340px]" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={fusionCurve}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="T" tick={{ fontSize: 11 }} label={{ value: 'Plasma Temperature (keV)', position: 'insideBottom', offset: -4, fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} label={{ value: 'Relative nTτE (×10²¹)', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="tripleProduct" stroke="#1D4ED8" strokeWidth={2.5} name="Required Triple Product" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
  );
}
