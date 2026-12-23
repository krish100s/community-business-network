import gu from "./js/gu.mjs";

// Directory search. Listings are already in memory for the page, so a search costs no extra database reads.
// Words people type for a trade, in English, Gujarati and Hindi, that its category name does not contain.
const TRADE_WORDS = {
  "Education": "tuition tutor coaching classes school teacher maths ટ્યુશન શિક્ષણ ક્લાસ ट्यूशन शिक्षा कोचिंग",
  "Technology": "computer laptop software website web app repair કમ્પ્યુટર कंप्यूटर",
  "Food & Restaurant": "cafe coffee tea chai khana food restaurant thali sweets farsan bakery dining રેસ્ટોરન્ટ ચા નાસ્તો મીઠાઈ खाना रेस्टोरेंट चाय मिठाई",
  "Architecture": "architect building plans house design આર્કિટેક્ટ वास्तुकार",
  "Interior Design": "interiors decor furniture home pottery ceramics ઇન્ટિરિયર ફર્નિચર फर्नीचर इंटीरियर",
  "Construction": "builder contractor carpenter mason plumber electrician wood doors સુથાર બાંધકામ बढ़ई निर्माण",
  "Graphic Design": "logo print printing packaging poster banner ડિઝાઇન डिज़ाइन",
  "Photography": "photographer photo wedding portrait studio video ફોટો ફોટોગ્રાફર फोटो फोटोग्राफर",
  "Digital Marketing": "seo ads social media promotion માર્કેટિંગ मार्केटिंग",
  "Healthcare": "doctor clinic hospital physio dentist medical pharmacy ડૉક્ટર દવાખાનું डॉक्टर क्लिनिक दवा",
  "Finance": "accountant ca tax gst loan insurance audit હિસાબ ટેક્સ लेखाकार टैक्स",
  "Automobile": "car bike garage mechanic scooter tyre service ગેરેજ મિકેનિક गैरेज मैकेनिक",
  "Event Management": "events wedding party decorator planner catering લગ્ન ઇવેન્ટ शादी इवेंट",
  "Travel & Tourism": "tour tours trip taxi ticket holiday પ્રવાસ ટ્રાવેલ यात्रा ट्रैवल",
  "Hotel & Hospitality": "rooms stay guesthouse lodge hotel હોટેલ होटल",
  "Consultancy": "consultant advice advisor legal lawyer સલાહકાર वकील सलाहकार",
  "Other": ""
};
const IGNORED = new Set(["a", "an", "and", "the", "in", "at", "of", "for", "near", "me", "my", "best"]);

export const words = (text) => String(text ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];

/** Letters to add, drop or change to get from a to b, up to `max`; anything further counts as max + 1. */
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}
const exact = (word, text) => {
  const stem = word.length > 4 ? word.replace(/s$/, "") : word;
  return text.some((t) => t.startsWith(stem) || (stem.length > 4 && t.includes(stem)));
};
const close = (word, text) => {
  const max = word.length < 4 ? 0 : word.length < 8 ? 1 : 2;
  return exact(word, text) || (max > 0 && text.some((t) => distance(word, t, max) <= max));
};

/** Listings that match every word, those with the words in their name first. Falls back to near spellings only when nothing matches. */
export function search(list, query) {
  const wanted = words(query).filter((w, _, all) => all.length === 1 || !IGNORED.has(w));
  if (!wanted.length) return { found: list, close: false };
  const indexed = list.map((b) => ({ b, name: words(b.businessName), all: words(`${b.businessName} ${b.category} ${b.location} ${b.description} ${gu[b.category] || ""} ${TRADE_WORDS[b.category] || ""}`) }));
  for (const test of [exact, close]) {
    const hits = indexed.filter(({ all }) => wanted.every((w) => test(w, all)));
    if (hits.length) return { found: [...hits.filter((h) => wanted.some((w) => test(w, h.name))), ...hits.filter((h) => !wanted.some((w) => test(w, h.name)))].map((h) => h.b), close: test === close };
  }
  return { found: [], close: false };
}
