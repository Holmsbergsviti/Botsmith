import React, { useState } from 'react';
import { hasRich, parseRich, type RichRange } from '@hob/flow';
import { splitLinks } from './flow/links';

// Shows a text that may have bold, italic and the like in it (see richText.ts in @hob/flow), as real elements: nothing
// in the text is ever put in as HTML.

function Spoiler({ children }: { children: React.ReactNode }) {
  const [shown, setShown] = useState(false);
  return (
    <span
      role="button"
      tabIndex={0}
      title={shown ? undefined : 'Spoiler'}
      onClick={() => setShown((s) => !s)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setShown((s) => !s)}
      className={shown ? 'cursor-pointer rounded bg-black/10' : 'cursor-pointer select-none rounded bg-gray-500 text-transparent'}
    >
      {children}
    </span>
  );
}

function wrap(range: RichRange, children: React.ReactNode, key: number): React.ReactNode {
  switch (range.style) {
    case 'bold':
      return <strong key={key}>{children}</strong>;
    case 'italic':
      return <em key={key}>{children}</em>;
    case 'underline':
      return <u key={key}>{children}</u>;
    case 'strike':
      return <s key={key}>{children}</s>;
    case 'code':
      return <code key={key} className="rounded bg-black/10 px-1 font-mono text-[0.9em]">{children}</code>;
    case 'spoiler':
      return <Spoiler key={key}>{children}</Spoiler>;
    case 'link':
      return (
        <a key={key} href={range.url} target="_blank" rel="noopener noreferrer" className="underline">
          {children}
        </a>
      );
  }
}

/** Plain words, with web addresses made into links when `autolink` is set */
function plain(text: string, autolink: boolean): React.ReactNode {
  if (!autolink) return text;
  return splitLinks(text).map((part, i) =>
    part.href ? (
      <a key={i} href={part.href} target="_blank" rel="noopener noreferrer" className="text-sky-700 underline">
        {part.text}
      </a>
    ) : (
      part.text
    ),
  );
}

export default function RichText({ text, autolink = false }: { text: string; autolink?: boolean }) {
  if (!hasRich(text)) return <>{plain(text, autolink)}</>;
  const rich = parseRich(text);
  if (!rich.ranges.length) return <>{plain(rich.text, autolink)}</>;
  const cuts = [...new Set([0, rich.text.length, ...rich.ranges.flatMap((r) => [r.start, r.end])])].sort((a, b) => a - b);
  const pieces: React.ReactNode[] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [from, to] = [cuts[i]!, cuts[i + 1]!];
    // Outermost first, so the innermost style wraps the words directly
    const active = rich.ranges.filter((r) => r.start <= from && r.end >= to).sort((a, b) => a.start - b.start || b.end - a.end);
    let node: React.ReactNode = plain(rich.text.slice(from, to), autolink && !active.some((r) => r.style === 'link' || r.style === 'code'));
    for (let k = active.length - 1; k >= 0; k--) node = wrap(active[k]!, node, k);
    pieces.push(<React.Fragment key={i}>{node}</React.Fragment>);
  }
  return <>{pieces}</>;
}
