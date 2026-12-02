import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";

// Renders plain copy that may contain internal links written as
// <a href="/path">text</a>. Only same-site paths become links; everything
// else stays as plain text, so no raw HTML is ever injected.
const LINK_RE = /<a href="(\/[^"\s]*)">([^<]+)<\/a>/g;

export function renderInlineLinks(text: string): ReactNode {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(LINK_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(<Fragment key={`t${i}`}>{text.slice(last, idx)}</Fragment>);
    out.push(
      <Link key={`l${i}`} to={m[1]} className="text-primary underline underline-offset-2 hover:text-primary/80">
        {m[2]}
      </Link>,
    );
    last = idx + m[0].length;
    i++;
  }
  if (last < text.length) out.push(<Fragment key="end">{text.slice(last)}</Fragment>);
  return out;
}

