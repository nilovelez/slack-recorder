// Interface texts, from _locales/<language>/messages.json (chrome.i18n picks
// the browser's language, English by default).
globalThis.SR = globalThis.SR || {};

SR.t = (key, ...substitutions) => {
  let text = '';
  try {
    text = chrome.i18n.getMessage(key, substitutions.map(String));
  } catch {
    // Orphaned content script after an extension reload.
  }
  return text || key;
};
