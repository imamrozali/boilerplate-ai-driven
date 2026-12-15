import { Alert, Button } from '@heroui/react';
import { Children, cloneElement, isValidElement, useState } from 'react';
import type { ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { resolveRelativeDocPath, slugifyHeading } from '../utils';
import { MermaidBlock } from './MermaidBlock';

interface MdxRendererProps {
  content: string;
  currentDocPath?: string;
  knownIssueIds?: Set<string>;
  onNavigateDoc?: (docPath: string) => void;
  onOpenIssue?: (issueId: string) => void;
}

const ISSUE_REF_REGEX = /\b([A-Z]{2,8}-\d+)\b/g;

function extractPlainText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractPlainText).join('');
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractPlainText(node.props.children);
  }
  return '';
}

function renderIssueLinksInText(
  text: string,
  knownIssueIds: Set<string> | undefined,
  onOpenIssue: ((issueId: string) => void) | undefined,
): ReactNode {
  if (!onOpenIssue || !knownIssueIds || knownIssueIds.size === 0) {
    return text;
  }

  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  ISSUE_REF_REGEX.lastIndex = 0;

  while ((match = ISSUE_REF_REGEX.exec(text)) !== null) {
    const issueId = match[1];
    if (!knownIssueIds.has(issueId)) {
      continue;
    }
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    parts.push(
      <button
        key={`${issueId}-${match.index}`}
        type="button"
        onClick={() => onOpenIssue(issueId)}
        className="mx-0.5 inline-flex items-center rounded border border-separator bg-accent-soft px-1.5 py-0.5 font-mono text-xs font-medium text-accent-soft-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
      >
        {issueId}
      </button>,
    );
    lastIndex = match.index + issueId.length;
  }

  if (parts.length === 0) {
    return text;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function enhanceChildrenWithIssueLinks(
  children: ReactNode,
  knownIssueIds: Set<string> | undefined,
  onOpenIssue: ((issueId: string) => void) | undefined,
): ReactNode {
  return Children.map(children, (child) => {
    if (typeof child === 'string') {
      return renderIssueLinksInText(child, knownIssueIds, onOpenIssue);
    }
    if (isValidElement<{ children?: ReactNode }>(child) && child.type !== 'code' && child.type !== 'a') {
      if (child.props.children !== undefined) {
        return cloneElement(child, {
          children: enhanceChildrenWithIssueLinks(child.props.children, knownIssueIds, onOpenIssue),
        });
      }
    }
    return child;
  });
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="my-4 overflow-hidden rounded-lg border border-separator bg-surface-secondary">
      <div className="flex items-center justify-between border-b border-separator px-3 py-1.5 text-xs text-muted">
        <span className="font-mono uppercase">{language || 'text'}</span>
        <Button size="sm" variant="ghost" onPress={handleCopy} className="h-7 min-h-7 px-2 text-xs">
          {copied ? 'Tersalin' : 'Salin'}
        </Button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-foreground">
        <code>{code}</code>
      </pre>
    </div>
  );
}

const ALERT_TYPE_MAP: Record<
  string,
  { title: string; status: 'default' | 'accent' | 'success' | 'warning' | 'danger' }
> = {
  NOTE: { title: 'Catatan', status: 'accent' },
  TIP: { title: 'Tips', status: 'success' },
  IMPORTANT: { title: 'Penting', status: 'accent' },
  WARNING: { title: 'Peringatan', status: 'warning' },
  CAUTION: { title: 'Perhatian', status: 'danger' },
};

export function MdxRenderer({
  content,
  currentDocPath,
  knownIssueIds,
  onNavigateDoc,
  onOpenIssue,
}: MdxRendererProps) {
  return (
    <div className="space-y-4 text-sm leading-relaxed text-foreground sm:text-[15px]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => {
            const id = slugifyHeading(extractPlainText(children));
            return (
              <h1
                id={id}
                className="scroll-mt-24 border-b border-separator pb-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
              >
                {children}
              </h1>
            );
          },
          h2: ({ children }) => {
            const id = slugifyHeading(extractPlainText(children));
            return (
              <h2
                id={id}
                className="mt-8 scroll-mt-24 border-b border-separator/70 pb-1.5 text-xl font-semibold tracking-tight text-foreground"
              >
                {children}
              </h2>
            );
          },
          h3: ({ children }) => {
            const id = slugifyHeading(extractPlainText(children));
            return (
              <h3 id={id} className="mt-6 scroll-mt-24 text-base font-semibold text-foreground sm:text-lg">
                {children}
              </h3>
            );
          },
          h4: ({ children }) => (
            <h4 className="mt-4 text-sm font-semibold text-foreground">{children}</h4>
          ),
          p: ({ children }) => (
            <p className="leading-7 text-foreground/90">
              {enhanceChildrenWithIssueLinks(children, knownIssueIds, onOpenIssue)}
            </p>
          ),
          ul: ({ children }) => (
            <ul className="my-3 list-disc space-y-1.5 pl-6 text-foreground/90">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="my-3 list-decimal space-y-1.5 pl-6 text-foreground/90">{children}</ol>
          ),
          li: ({ children }) => (
            <li className="leading-relaxed">
              {enhanceChildrenWithIssueLinks(children, knownIssueIds, onOpenIssue)}
            </li>
          ),
          hr: () => <hr className="my-6 border-separator" />,
          a: ({ href = '', children }) => {
            const targetDoc =
              currentDocPath && onNavigateDoc ? resolveRelativeDocPath(currentDocPath, href) : null;

            if (targetDoc && onNavigateDoc) {
              return (
                <button
                  type="button"
                  onClick={() => onNavigateDoc(targetDoc)}
                  className="inline font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  {children}
                </button>
              );
            }

            if (href.startsWith('#')) {
              return (
                <a
                  href={href}
                  className="font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
                >
                  {children}
                </a>
              );
            }

            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
              >
                {children}
              </a>
            );
          },
          blockquote: ({ children }) => {
            const rawText = extractPlainText(children).trim();
            const alertMatch = rawText.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*([\s\S]*)/);
            if (alertMatch) {
              const meta = ALERT_TYPE_MAP[alertMatch[1]] ?? ALERT_TYPE_MAP.NOTE;
              return (
                <Alert.Root status={meta.status} className="my-4">
                  <Alert.Indicator />
                  <Alert.Content>
                    <Alert.Title>{meta.title}</Alert.Title>
                    <Alert.Description>{alertMatch[2]}</Alert.Description>
                  </Alert.Content>
                </Alert.Root>
              );
            }

            return (
              <blockquote className="my-4 rounded-lg border border-separator bg-surface-secondary px-4 py-2.5 text-sm text-muted">
                {children}
              </blockquote>
            );
          },
          table: ({ children }) => (
            <div className="my-4 w-full overflow-x-auto rounded-lg border border-separator">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead className="bg-surface-secondary text-foreground">{children}</thead>,
          th: ({ children }) => (
            <th className="border-b border-separator px-3 py-2 font-semibold whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-separator/60 px-3 py-2 align-top text-foreground/90">
              {enhanceChildrenWithIssueLinks(children, knownIssueIds, onOpenIssue)}
            </td>
          ),
          pre: ({ children }) => {
            const child = Children.toArray(children)[0];
            if (isValidElement<{ className?: string; children?: ReactNode }>(child)) {
              const className = child.props.className || '';
              const langMatch = className.match(/language-(\S+)/);
              const lang = langMatch?.[1]?.toLowerCase() ?? '';
              const codeText = extractPlainText(child.props.children).replace(/\n$/, '');
              if (lang === 'mermaid') {
                return <MermaidBlock code={codeText} />;
              }
              return <CodeBlock language={lang} code={codeText} />;
            }
            return (
              <pre className="my-4 overflow-x-auto rounded-lg border border-separator bg-surface-secondary p-3.5 font-mono text-xs">
                {children}
              </pre>
            );
          },
          code: ({ className, children, ...props }) => {
            if (className?.includes('language-')) {
              return (
                <code className={className} {...props}>
                  {children}
                </code>
              );
            }
            const text = extractPlainText(children);
            if (onOpenIssue && knownIssueIds?.has(text)) {
              return (
                <button
                  type="button"
                  onClick={() => onOpenIssue(text)}
                  className="rounded border border-separator bg-accent-soft px-1.5 py-0.5 font-mono text-xs font-medium text-accent-soft-foreground hover:bg-accent hover:text-accent-foreground"
                >
                  {text}
                </button>
              );
            }
            return (
              <code className="rounded bg-surface-secondary px-1.5 py-0.5 font-mono text-[0.85em] text-foreground">
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
