// Which language the current request is being answered in.
import { AsyncLocalStorage } from "node:async_hooks";
import { speak } from "./js/i18n.mjs";

const current = new AsyncLocalStorage();
speak(() => current.getStore() || "en");
export const LANGUAGES = ["en", "gu"];
export const inLanguage = (language, work) => current.run(language, work);
