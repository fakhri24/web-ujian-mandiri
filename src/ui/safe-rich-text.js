const SVG_NS = "http://www.w3.org/2000/svg";

const ALLOWED_HTML_TAGS = new Set([
  "STRONG",
  "EM",
  "B",
  "I",
  "BR",
  "P",
  "UL",
  "OL",
  "LI",
  "SUB",
  "SUP",
  "SPAN",
  "DIV",
]);

const ALLOWED_SVG_TAGS = new Set([
  "svg",
  "g",
  "polygon",
  "polyline",
  "line",
  "path",
  "circle",
  "ellipse",
  "rect",
  "text",
  "tspan",
]);

const ALLOWED_SVG_ATTRS = new Set([
  "viewBox",
  "width",
  "height",
  "points",
  "x",
  "y",
  "x1",
  "y1",
  "x2",
  "y2",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "d",
  "fill",
  "stroke",
  "stroke-width",
  "stroke-dasharray",
  "stroke-linecap",
  "font-family",
  "font-size",
  "font-weight",
  "text-anchor",
  "transform",
]);

/**
 * Menyalin subtree HTML secara rekursif hanya untuk tag pemformatan aman (anti-XSS, tanpa innerHTML).
 * @param {Node} sourceNode
 * @returns {Node | null}
 */
function cloneSafeHtmlNode(sourceNode) {
  if (sourceNode.nodeType === Node.TEXT_NODE) {
    return document.createTextNode(sourceNode.textContent ?? "");
  }
  if (!(sourceNode instanceof Element)) return null;

  const tag = sourceNode.tagName.toUpperCase();
  if (!ALLOWED_HTML_TAGS.has(tag)) {
    const fragment = document.createDocumentFragment();
    for (const child of sourceNode.childNodes) {
      const cloned = cloneSafeHtmlNode(child);
      if (cloned) fragment.append(cloned);
    }
    return fragment;
  }

  const cleanEl = document.createElement(tag.toLowerCase());
  for (const child of sourceNode.childNodes) {
    const cloned = cloneSafeHtmlNode(child);
    if (cloned) cleanEl.append(cloned);
  }
  return cleanEl;
}

/**
 * Mengisi kontainer dengan fragmen teks berformat ringan (strong/em/br/list) secara aman.
 * @param {HTMLElement} targetEl
 * @param {string} rawText
 */
export function renderSafeRichText(targetEl, rawText) {
  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(rawText, "text/html");
  /** @type {Node[]} */
  const cleanNodes = [];
  for (const child of parsedDoc.body.childNodes) {
    const cloned = cloneSafeHtmlNode(child);
    if (cloned) cleanNodes.push(cloned);
  }
  targetEl.replaceChildren(...cleanNodes);
}

/**
 * Menyalin node SVG murni dengan whitelist tag dan atribut (bebas script/event handler).
 * @param {Node} sourceNode
 * @returns {Node | null}
 */
function cloneSafeSvgNode(sourceNode) {
  if (sourceNode.nodeType === Node.TEXT_NODE) {
    return document.createTextNode(sourceNode.textContent ?? "");
  }
  if (!(sourceNode instanceof Element)) return null;

  const localName = sourceNode.localName;
  if (!ALLOWED_SVG_TAGS.has(localName)) return null;

  const cleanEl = document.createElementNS(SVG_NS, localName);
  for (const attr of sourceNode.attributes) {
    if (ALLOWED_SVG_ATTRS.has(attr.name)) {
      cleanEl.setAttribute(attr.name, attr.value);
    }
  }
  for (const child of sourceNode.childNodes) {
    const cloned = cloneSafeSvgNode(child);
    if (cloned) cleanEl.append(cloned);
  }
  return cleanEl;
}

/**
 * Merender gambar SVG geometri dari JSON soal ke dalam kontainer secara aman.
 * @param {HTMLElement} targetEl
 * @param {string} rawSvg
 */
export function renderSafeSvg(targetEl, rawSvg) {
  if (!rawSvg.trim()) {
    targetEl.replaceChildren();
    targetEl.dataset.state = "closed";
    return;
  }
  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(rawSvg, "image/svg+xml");
  const rootSvg = parsedDoc.documentElement;
  if (!rootSvg || rootSvg.localName !== "svg") {
    targetEl.replaceChildren();
    targetEl.dataset.state = "closed";
    return;
  }
  const safeSvg = cloneSafeSvgNode(rootSvg);
  if (safeSvg instanceof SVGElement) {
    safeSvg.setAttribute("role", "img");
    safeSvg.setAttribute("aria-label", "Ilustrasi geometri soal");
    targetEl.replaceChildren(safeSvg);
    targetEl.dataset.state = "open";
  } else {
    targetEl.replaceChildren();
    targetEl.dataset.state = "closed";
  }
}
