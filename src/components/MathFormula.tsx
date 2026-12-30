import katex from 'katex';
import { useMemo } from 'react';

interface MathFormulaProps {
  latex: string;
  display?: boolean;
  className?: string;
}

export function MathFormula({ latex, display = false, className = '' }: MathFormulaProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode: display,
        throwOnError: false,
        trust: false,
        strict: 'ignore',
      });
    } catch {
      return '';
    }
  }, [latex, display]);

  if (!html) {
    return <code className={`font-mono text-sm ${className}`} dir="ltr">{latex}</code>;
  }

  if (display) {
    return (
      <div
        className={`my-3 overflow-x-auto rounded border border-slate-200 bg-slate-50 px-4 py-3 text-center text-[#0B172A] ${className}`}
        dir="ltr"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <span
      className={className}
      dir="ltr"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
