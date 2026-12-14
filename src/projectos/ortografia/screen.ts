import { tradicional } from "./grafia";
const ignored =
  "script,style,noscript,code,pre,textarea,kbd,samp,[contenteditable]:not([contenteditable=false]),[translate=no],[data-grafia-original]";
const labels = [
  "title",
  "aria-label",
  "alt",
  "placeholder",
  "aria-description",
  "aria-valuetext",
];
export function observe(root: Document | ShadowRoot) {
  function text(node: Text) {
    const parent = node.parentElement;
    if (!parent || parent.closest(ignored)) return;
    const old = node.data;
    const next = tradicional(old);
    if (next === old) return;
    const option = parent.closest("option");
    if (option && !option.hasAttribute("value")) option.value = option.value;
    node.data = next;
  }
  function attributes(el: Element) {
    if (el.closest(ignored)) return;
    for (const k of labels) {
      const old = el.getAttribute(k);
      if (!old) continue;
      const next = tradicional(old);
      if (next !== old) el.setAttribute(k, next);
    }
    if (el.matches('meta[name=description],meta[property="og:description"]')) {
      const v = el.getAttribute("content");
      if (v) el.setAttribute("content", tradicional(v));
    }
  }
  const shadows = new Map<ShadowRoot, () => void>();
  function visit(n: Node) {
    if (n.nodeType === 3) return text(n as Text);
    if (
      !(
        n instanceof Element ||
        n instanceof Document ||
        n instanceof ShadowRoot
      )
    )
      return;
    if (n instanceof Element && n.closest(ignored)) return;
    const walker = document.createTreeWalker(
      n,
      NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
      {
        acceptNode: (candidate) =>
          candidate instanceof Element && candidate.matches(ignored)
            ? NodeFilter.FILTER_REJECT
            : NodeFilter.FILTER_ACCEPT,
      }
    );
    let cur: Node | null = n;
    while (cur) {
      if (cur instanceof Text) text(cur);
      if (cur instanceof Element) {
        if (cur.hasAttributes()) attributes(cur);
        if (cur.shadowRoot && !shadows.has(cur.shadowRoot))
          shadows.set(cur.shadowRoot, observe(cur.shadowRoot));
      }
      cur = walker.nextNode();
    }
  }
  const observer = new MutationObserver((records) => {
    const nodes = new Set<Node>();
    for (const record of records) {
      if (record.type === "attributes") attributes(record.target as Element);
      else if (record.type === "characterData") nodes.add(record.target);
      else record.addedNodes.forEach((n) => nodes.add(n));
    }
    for (const n of Array.from(nodes)) {
      if (!n.isConnected) continue;
      let p = n.parentNode;
      while (p && !nodes.has(p)) p = p.parentNode;
      if (!p) visit(n);
    }
    for (const [s, stop] of Array.from(shadows))
      if (!s.host.isConnected) {
        stop();
        shadows.delete(s);
      }
  });
  visit(root);
  observer.observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: labels,
  });
  return () => {
    observer.disconnect();
    shadows.forEach((stop) => stop());
    shadows.clear();
  };
}
