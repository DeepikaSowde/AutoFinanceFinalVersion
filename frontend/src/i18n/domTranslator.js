import { translateText } from './tamil';

// Shows the app's interface text in Tamil by swapping the text the page
// renders, and puts the English back when switched off. Components keep
// rendering English and no state, value or stored data is touched: only
// text nodes and the placeholder / title / aria-label attributes change,
// and only when the whole text is an approved workbook entry. Form values
// (input, textarea), code and anything inside translate="no" are left
// alone. Native alert / confirm / prompt messages go through the same
// dictionary.

const ATTRIBUTES = ['placeholder', 'title', 'aria-label'];
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE']);
const SKIP_SELECTOR = '[translate="no"], [contenteditable="true"]';

// text node → { english, tamil } and element → { attribute: { english, tamil } }
const textRecords = new WeakMap();
const attributeRecords = new WeakMap();

let dictionary = null; // set while Tamil is on
let observer = null;

const isSkipped = (element) =>
  !element || SKIP_TAGS.has(element.tagName) || Boolean(element.closest?.(SKIP_SELECTOR));

const SINGULAR = { Days: 'Day', Weeks: 'Week', Months: 'Month', days: 'day', weeks: 'week', months: 'month' };

// The nearest neighbouring text that is not blank.
const neighbour = (node, side) => {
  let next = node[side];
  while (next?.nodeType === Node.TEXT_NODE && !next.nodeValue.trim()) next = next[side];
  return next?.nodeType === Node.TEXT_NODE ? next : null;
};

// A count and its unit are often two pieces of text ("1", "Days"); after a 1
// the unit is read as the singular.
const matchingCount = (node, english) => {
  const unit = english.trim();
  if (!SINGULAR[unit] || neighbour(node, 'previousSibling')?.nodeValue.trim() !== '1') return english;
  return english.replace(unit, SINGULAR[unit]);
};

// A word that means different things on different screens can carry
// data-tamil-context: inside it, "Paid" is looked up as "Paid [context]"
// first. The English on screen is unchanged.
const translateInContext = (element, text) => {
  const context = element?.getAttribute('data-tamil-context');
  const label = text.trim().replace(/\s*:$/, '');
  if (!context || !label) return undefined;
  return translateText(text.replace(label, () => `${label} [${context}]`), dictionary);
};

const translateTextNode = (node) => {
  if (isSkipped(node.parentElement)) return;
  const current = node.nodeValue;
  const record = textRecords.get(node);
  // Already shown in Tamil: translate again from the English it came from
  // (the dictionary may have been refreshed from the server).
  const english = record && current === record.tamil ? record.english : current;
  const text = matchingCount(node, english);
  const tamil = translateInContext(node.parentElement, text) ?? translateText(text, dictionary);
  if (tamil === undefined) {
    textRecords.delete(node);
    if (record && current === record.tamil) node.nodeValue = record.english;
    return;
  }
  textRecords.set(node, { english, tamil });
  if (current !== tamil) node.nodeValue = tamil;
};

// A textarea's typed text is never touched, but its placeholder is interface
// wording like any other.
const isAttributeSkipped = (element) =>
  element.tagName === 'TEXTAREA' ? Boolean(element.closest(SKIP_SELECTOR)) : isSkipped(element);

const translateAttribute = (element, name) => {
  if (!element.hasAttribute(name) || isAttributeSkipped(element)) return;
  const current = element.getAttribute(name);
  const records = attributeRecords.get(element) || {};
  const record = records[name];
  const english = record && current === record.tamil ? record.english : current;
  const tamil = translateText(english, dictionary);
  if (tamil === undefined) {
    delete records[name];
    return;
  }
  records[name] = { english, tamil };
  attributeRecords.set(element, records);
  if (current !== tamil) element.setAttribute(name, tamil);
};

const walk = (root, onText, onElement) => {
  if (root.nodeType === Node.TEXT_NODE) {
    onText(root);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;
  if (root.nodeType === Node.ELEMENT_NODE) onElement(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) onText(node);
    else onElement(node);
  }
};

const translateTree = (root) =>
  walk(root, translateTextNode, (element) => ATTRIBUTES.forEach((name) => translateAttribute(element, name)));

const restoreTree = (root) =>
  walk(
    root,
    (node) => {
      const record = textRecords.get(node);
      if (record && node.nodeValue === record.tamil) node.nodeValue = record.english;
      textRecords.delete(node);
    },
    (element) => {
      const records = attributeRecords.get(element);
      if (!records) return;
      Object.entries(records).forEach(([name, record]) => {
        if (element.getAttribute(name) === record.tamil) element.setAttribute(name, record.english);
      });
      attributeRecords.delete(element);
    }
  );

const onMutations = (mutations) => {
  if (!dictionary) return;
  mutations.forEach((mutation) => {
    if (mutation.type === 'characterData') {
      translateTextNode(mutation.target);
      // A changed count may change its unit between singular and plural.
      const unit = neighbour(mutation.target, 'nextSibling');
      if (unit && textRecords.has(unit)) translateTextNode(unit);
    } else if (mutation.type === 'attributes') translateAttribute(mutation.target, mutation.attributeName);
    else mutation.addedNodes.forEach(translateTree);
  });
};

// Native dialogs cannot be reached through the page, so their message is
// translated on the way in. The answer they return is unchanged.
const nativeDialogs = {};
const patchDialogs = () => {
  ['alert', 'confirm', 'prompt'].forEach((name) => {
    if (nativeDialogs[name]) return;
    const original = window[name].bind(window);
    nativeDialogs[name] = original;
    window[name] = (message, ...rest) =>
      original(dictionary ? translateText(String(message ?? ''), dictionary) ?? message : message, ...rest);
  });
};

// Tamil on with this dictionary, or (dictionary = null) back to English.
export const applyTamil = (nextDictionary) => {
  const root = document.body;
  if (!nextDictionary) {
    observer?.disconnect();
    observer = null;
    dictionary = null;
    restoreTree(root);
    document.documentElement.lang = 'en';
    return;
  }

  patchDialogs();
  dictionary = nextDictionary;
  document.documentElement.lang = 'ta';
  translateTree(root);
  if (!observer) {
    observer = new MutationObserver(onMutations);
    observer.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRIBUTES,
    });
  }
};
