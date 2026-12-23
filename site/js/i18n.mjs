// English is written in the code and doubles as the key; gu.mjs holds the Gujarati. A page is Gujarati when its address starts with /gu.
const server = typeof document === "undefined";
// English pages never download the dictionary.
const gu = server || document.documentElement.lang === "gu" ? (await import("./gu.mjs")).default : {};

let language = () => (server ? "en" : document.documentElement.lang === "gu" ? "gu" : "en");
/** The server answers several requests at once, so it supplies its own per-request answer (site/language.mjs). */
export const speak = (source) => { language = source; };
export const isGujarati = () => language() === "gu";
/** "en-IN" or "gu-IN", for dates and lists. */
export const locale = () => (isGujarati() ? "gu-IN" : "en-IN");

/** Interface text. "About|business" tells two uses of one English word apart; only the part before the bar is shown. `{name}` in the text is filled from `vars`, which the caller escapes when the result is HTML. */
export const t = (text, vars = {}) => ((isGujarati() && gu[text]) || text.replace(/\|\w+$/, "")).replace(/\{(\w+)\}/g, (m, key) => (key in vars ? vars[key] : m));
/** Put in front of every internal path: "" or "/gu". */
export const at = () => (isGujarati() ? "/gu" : "");
