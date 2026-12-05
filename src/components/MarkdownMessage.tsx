import { Fragment, useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownMessageProps {
  content: string;
}

const CODE_KEYWORDS = new Set([
  'def',
  'return',
  'while',
  'if',
  'elif',
  'else',
  'for',
  'in',
  'and',
  'or',
  'not',
  'True',
  'False',
  'None',
  'public',
  'private',
  'static',
  'class',
  'int',
  'void',
  'boolean',
  'const',
  'let',
  'var',
  'function',
  'true',
  'false',
  'null',
  'vector',
  'size_t',
  'static_cast',
  'list',
  'len',
  'Math',
  'floor',
]);

function highlightCodeLine(line: string, lineIdx: number): ReactNode {
  // Single-line comment support (// or #)
  const trimmed = line.trimStart();
  if (trimmed.startsWith('//') || trimmed.startsWith('#')) {
    return (
      <span key={lineIdx} className="text-[#6B7280] italic">
        {line}
      </span>
    );
  }

  const tokenRegex =
    /("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|\b\d+\b|\b[A-Za-z_][A-Za-z0-9_]*\b|\/\/.*$|#.*$)/g;
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('//') || token.startsWith('#')) {
      parts.push(
        <span key={`${lineIdx}-${match.index}`} className="text-[#6B7280] italic">
          {token}
        </span>
      );
    } else if (token.startsWith('"') || token.startsWith("'")) {
      parts.push(
        <span key={`${lineIdx}-${match.index}`} className="text-[#047857]">
          {token}
        </span>
      );
    } else if (/^\d+$/.test(token)) {
      parts.push(
        <span key={`${lineIdx}-${match.index}`} className="text-[#B45309]">
          {token}
        </span>
      );
    } else if (CODE_KEYWORDS.has(token)) {
      parts.push(
        <span
          key={`${lineIdx}-${match.index}`}
          className="text-[#4F46E5] font-medium"
        >
          {token}
        </span>
      );
    } else {
      parts.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return <Fragment key={lineIdx}>{parts.length > 0 ? parts : ' '}</Fragment>;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted iframe context
    }
  };

  const lines = code.split('\n');

  return (
    <div className="my-3 rounded-lg border border-[#E5E7EB] bg-[#F7F7F8] overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 bg-[#ECECF1]/80 border-b border-[#E5E7EB] text-xs text-[#565869]">
        <span className="font-mono font-medium lowercase">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#565869] hover:text-[#202123] transition-colors whitespace-nowrap shrink-0"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#10A37F]" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13px] leading-relaxed font-mono text-[#202123]">
        <code>
          {lines.map((line, idx) => (
            <div key={idx} className="min-h-[1.35em]">
              {highlightCodeLine(line, idx)}
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}

function renderInline(text: string): ReactNode[] {
  const inlineRegex =
    /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = inlineRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`${match.index}-code`}
          className="px-1.5 py-0.5 rounded bg-[#F7F7F8] border border-[#E5E7EB] font-mono text-[0.87em] text-[#202123]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`${match.index}-b`} className="font-semibold text-[#202123]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`${match.index}-i`} className="italic text-[#374151]">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/.exec(token);
      if (linkMatch) {
        nodes.push(
          <a
            key={`${match.index}-a`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#10A37F] underline underline-offset-2 hover:text-[#0E8C6D]"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(token);
      }
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function renderTextSegment(segment: string, keyPrefix: string): ReactNode[] {
  const lines = segment.split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = renderInline(headingMatch[2]);
      if (level === 1) {
        blocks.push(
          <h2
            key={`${keyPrefix}-h1-${i}`}
            className="text-lg font-bold text-[#202123] mt-4 mb-2 first:mt-0"
          >
            {headingText}
          </h2>
        );
      } else if (level === 2) {
        blocks.push(
          <h3
            key={`${keyPrefix}-h2-${i}`}
            className="text-base font-semibold text-[#202123] mt-4 mb-1.5 first:mt-0"
          >
            {headingText}
          </h3>
        );
      } else {
        blocks.push(
          <h4
            key={`${keyPrefix}-h3-${i}`}
            className="text-sm font-semibold text-[#202123] mt-3 mb-1 first:mt-0"
          >
            {headingText}
          </h4>
        );
      }
      i++;
      continue;
    }

    // Markdown Table
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      /^\s*\|[\s:-]+\|/.test(lines[i + 1])
    ) {
      const parseRow = (rowLine: string) =>
        rowLine
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());

      const headers = parseRow(trimmed);
      i += 2; // Skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseRow(lines[i]));
        i++;
      }

      blocks.push(
        <div
          key={`${keyPrefix}-table-${i}`}
          className="my-3 overflow-x-auto rounded-lg border border-[#E5E7EB]"
        >
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead className="bg-[#F7F7F8] border-b border-[#E5E7EB]">
              <tr>
                {headers.map((h, hIdx) => (
                  <th
                    key={hIdx}
                    className="px-3 py-2 font-semibold text-[#202123]"
                  >
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] bg-white">
              {rows.map((r, rIdx) => (
                <tr key={rIdx}>
                  {r.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-[#374151]">
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote
          key={`${keyPrefix}-bq-${i}`}
          className="my-2.5 border-l-2 border-[#D1D5DB] pl-3.5 text-sm text-[#565869] italic"
        >
          {renderInline(quoteLines.join(' '))}
        </blockquote>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol
          key={`${keyPrefix}-ol-${i}`}
          className="my-2 space-y-1.5 list-decimal pl-5 text-[15px] leading-relaxed text-[#202123]"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul
          key={`${keyPrefix}-ul-${i}`}
          className="my-2 space-y-1.5 list-disc pl-5 text-[15px] leading-relaxed text-[#202123]"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Paragraph (collect consecutive plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,3}\s+|[-*]\s+|\d+\.\s+|>\s?|\|)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push(
      <p
        key={`${keyPrefix}-p-${i}`}
        className="my-2 text-[15px] leading-[1.65] text-[#202123] first:mt-0 last:mb-0"
      >
        {renderInline(paraLines.join(' '))}
      </p>
    );
  }

  return blocks;
}

export function MarkdownMessage({ content }: MarkdownMessageProps) {
  // Split fenced code blocks cleanly from prose
  const segments: Array<{ kind: 'text' | 'code'; value: string; lang?: string }> =
    [];
  const fenceRegex = /```([A-Za-z0-9_+-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        kind: 'text',
        value: content.slice(lastIndex, match.index),
      });
    }
    segments.push({
      kind: 'code',
      lang: match[1] || 'code',
      value: match[2].replace(/\n$/, ''),
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    segments.push({
      kind: 'text',
      value: content.slice(lastIndex),
    });
  }

  return (
    <div className="space-y-1">
      {segments.map((seg, idx) =>
        seg.kind === 'code' ? (
          <CodeBlock
            key={`cb-${idx}`}
            language={seg.lang ?? 'code'}
            code={seg.value}
          />
        ) : (
          <Fragment key={`txt-${idx}`}>
            {renderTextSegment(seg.value, `seg-${idx}`)}
          </Fragment>
        )
      )}
    </div>
  );
}
