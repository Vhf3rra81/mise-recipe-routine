import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Prints only the given content (browser print dialog also offers "Save as PDF"). */
export function usePrintSheet() {
  const [content, setContent] = useState<ReactNode>(null);
  useEffect(() => {
    if (!content) return;
    const html = document.documentElement;
    const done = () => { html.classList.remove("print-one"); setContent(null); };
    html.classList.add("print-one");
    window.addEventListener("afterprint", done, { once: true });
    const id = window.setTimeout(() => window.print(), 50);
    return () => { window.clearTimeout(id); window.removeEventListener("afterprint", done); html.classList.remove("print-one"); };
  }, [content]);
  const sheet = content && typeof document !== "undefined" ? createPortal(<div className="print-sheet">{content}</div>, document.body) : null;
  return { print: setContent, sheet };
}
