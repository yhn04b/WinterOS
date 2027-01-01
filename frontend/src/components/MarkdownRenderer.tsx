import ReactMarkdown from 'react-markdown';
import type { Components } from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

function safeUrlTransform(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('#') ||
    (trimmed.startsWith('/') && !trimmed.startsWith('//'))
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'http:' ||
      parsed.protocol === 'https:' ||
      parsed.protocol === 'mailto:'
    ) {
      return trimmed;
    }
    return '';
  } catch {
    return '';
  }
}

const MARKDOWN_COMPONENTS: Components = {
  h1: ({ children }) => (
    <h1 className="border-b border-slate-200 pb-1 text-lg font-bold text-slate-900">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="pt-1 text-base font-bold text-slate-900">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="text-sm font-bold text-slate-900">{children}</h3>
  ),
  p: ({ children }) => <p className="leading-relaxed">{children}</p>,
  ul: ({ children }) => (
    <ul className="list-disc space-y-1 pl-5">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal space-y-1 pl-5">{children}</ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-4 border-sky-300 bg-sky-50/50 py-1.5 pl-3 pr-2 text-slate-600">
      {children}
    </blockquote>
  ),
  code: ({ className: codeClassName, children }) => {
    const isBlock = Boolean(codeClassName?.includes('language-'));
    if (isBlock) {
      return (
        <code className={`font-mono text-xs ${codeClassName ?? ''}`}>
          {children}
        </code>
      );
    }
    return (
      <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
        {children}
      </code>
    );
  },
  pre: ({ children }) => (
    <pre className="overflow-x-auto rounded-xl bg-slate-900 p-3 text-xs leading-relaxed text-slate-100">
      {children}
    </pre>
  ),
  a: ({ href, children }) => {
    if (!href) {
      return <span className="text-slate-600">{children}</span>;
    }
    const isExternal = !href.startsWith('#') && !href.startsWith('/');
    return (
      <a
        href={href}
        target={isExternal ? '_blank' : undefined}
        rel={isExternal ? 'noopener noreferrer' : undefined}
        className="font-medium text-sky-700 underline decoration-sky-300 underline-offset-2 hover:text-sky-800"
      >
        {children}
      </a>
    );
  },
  hr: () => <hr className="border-slate-200" />,
  table: ({ children }) => (
    <div className="overflow-x-auto">
      <table className="min-w-full border-collapse text-xs">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left font-semibold text-slate-700">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border border-slate-200 px-2.5 py-1.5 text-slate-700">
      {children}
    </td>
  ),
};

const REMARK_PLUGINS = [remarkMath];
const REHYPE_PLUGINS = [rehypeKatex];

interface MarkdownRendererProps {
  content: string;
  emptyText?: string;
  className?: string;
}

export function MarkdownRenderer({
  content,
  emptyText = '暂无内容',
  className = '',
}: MarkdownRendererProps) {
  if (!content.trim()) {
    return <p className="text-xs italic text-slate-400">{emptyText}</p>;
  }

  return (
    <div
      className={`space-y-2.5 break-words text-sm leading-relaxed text-slate-700 [&_.katex-display]:overflow-x-auto [&_.katex-display]:py-1 [&_.katex-display]:my-2 ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        rehypePlugins={REHYPE_PLUGINS}
        urlTransform={safeUrlTransform}
        components={MARKDOWN_COMPONENTS}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
