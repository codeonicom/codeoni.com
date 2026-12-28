// A small stand-in for the page, enough for the blog's scripts to run under Node.
// It knows only the selectors those scripts use: a tag, classes, one inside
// another, and ":scope > " for a child.

function matches(node, selector) {
  const [tag, ...classes] = selector.split('.');
  return (!tag || node.tagName === tag) && classes.every((name) => node.classes().includes(name));
}

export class FakeElement {
  constructor(tagName, className = '', ...nodes) {
    this.tagName = tagName;
    this.className = className;
    this.hidden = false;
    this.parent = null;
    this.nodes = [];
    this.append(...nodes);
    this.classList = {
      toggle: (name, on) => {
        const others = this.classes().filter((other) => other !== name);
        this.className = (on ? [...others, name] : others).join(' ');
      },
    };
  }
  classes() {
    return this.className.split(' ').filter(Boolean);
  }
  adopt(nodes) {
    for (const node of nodes) if (node instanceof FakeElement) node.parent = this;
    return nodes;
  }
  append(...nodes) {
    this.nodes.push(...this.adopt(nodes));
  }
  prepend(...nodes) {
    this.nodes.unshift(...this.adopt(nodes));
  }
  replaceChildren(...nodes) {
    this.nodes = [];
    this.append(...nodes);
  }
  remove() {
    this.parent.nodes = this.parent.nodes.filter((node) => node !== this);
  }
  get children() {
    return this.nodes.filter((node) => node instanceof FakeElement);
  }
  get textContent() {
    return this.nodes.map((node) => (typeof node === 'string' ? node : node.textContent)).join('');
  }
  set textContent(text) {
    this.nodes = [text];
  }
  get innerHTML() {
    return this.nodes.map((node) => (typeof node === 'string' ? node : node.outerHTML)).join('');
  }
  get outerHTML() {
    const attributes =
      (this.className ? ' class="' + this.className + '"' : '') +
      (this.href ? ' href="' + this.href + '"' : '');
    return '<' + this.tagName + attributes + '>' + this.innerHTML + '</' + this.tagName + '>';
  }
  getAttribute(name) {
    return this[name] ?? null;
  }
  descendants() {
    return this.children.flatMap((child) => [child, ...child.descendants()]);
  }
  querySelectorAll(selector) {
    if (selector.startsWith(':scope > '))
      return this.children.filter((child) => matches(child, selector.slice(9)));
    const [first, second] = selector.split(' ');
    const found = this.descendants().filter((node) => matches(node, first));
    return second ? found.flatMap((node) => node.querySelectorAll(second)) : found;
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
}

/* Puts a stand-in "document" in place. Call before importing a script that reads it. */
export function useFakeDocument() {
  globalThis.document = {
    documentElement: { dataset: {} },
    getElementById: () => ({ textContent: '{}' }),
    createElement: (tagName) => new FakeElement(tagName),
  };
}
