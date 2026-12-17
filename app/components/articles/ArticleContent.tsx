'use client';

import { useEffect, useId, useRef, useState, isValidElement } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';

/* ---------- ڈایاگرام / نقشہ (mermaid) ---------- */
function Diagram({ code }: { code: string }) {
  const baseId = 'm' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const version = useRef(0);
  const [svg, setSvg] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);

    (async () => {
      try {
        const mermaid = (await import('mermaid')).default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          suppressErrorRendering: true,
          theme: 'base',
          themeVariables: {
            primaryColor: '#ecfdf5',
            primaryBorderColor: '#047857',
            primaryTextColor: '#0f172a',
            lineColor: '#047857',
          },
        });
        version.current += 1;
        const result = await mermaid.render(`${baseId}-${version.current}`, code);
        if (active) setSvg(result.svg);
      } catch {
        if (active) setFailed(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [code, baseId]);

  if (failed) {
    return (
      <div className="not-prose my-6 rounded-xl border border-amber-300 bg-amber-50 p-4">
        <p className="mb-2 text-sm font-semibold text-amber-800">
          ڈایاگرام نہیں بن سکا، اس کا کوڈ چیک کریں
        </p>
        <pre dir="ltr" className="overflow-x-auto text-xs text-slate-700">{code}</pre>
      </div>
    );
  }

  if (!svg) {
    return <p className="not-prose my-6 text-center text-sm text-slate-500">ڈایاگرام بن رہا ہے…</p>;
  }

  return (
    <div
      dir="ltr"
      className="not-prose my-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4 [&>svg]:mx-auto"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

/* ---------- مضمون کا مواد ---------- */
export default function ArticleContent({ content }: { content: string }) {
  return (
    <div className="break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        rehypePlugins={[rehypeRaw, rehypeSanitize]}
        components={{
          pre({ children }) {
            if (
              isValidElement<{ className?: string; children?: unknown }>(children) &&
              children.props.className?.includes('language-mermaid')
            ) {
              return <Diagram code={String(children.props.children).trim()} />;
            }
            return <pre dir="ltr" className="overflow-x-auto">{children}</pre>;
          },
          table({ children }) {
            return (
              <div className="overflow-x-auto">
                <table>{children}</table>
              </div>
            );
          },
          img({ src, alt }) {
            if (!src) return null;
            return (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={src}
                alt={alt || ''}
                loading="lazy"
                className="mx-auto h-auto max-w-full rounded-2xl border border-slate-200"
              />
            );
          },
          a({ href, children }) {
            const external = /^https?:\/\//i.test(href || '');
            return (
              <a
                href={href}
                target={external ? '_blank' : undefined}
                rel={external ? 'noopener noreferrer' : undefined}
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}