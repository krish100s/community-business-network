// Fills the local emulators with sample data: `npm run seed [0|1|3|many]`. Refuses to run against a real project.
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

const projectId = "demo-growcommunitybiz";
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:18181";
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:19199";
initializeApp({ projectId });
const db = getFirestore();
const size = { 0: 0, 1: 1, 3: 3, 18: 18 }[process.argv[2]] ?? 17; // 18 adds a listing whose name is raw markup

for (const url of [`http://127.0.0.1:18181/emulator/v1/projects/${projectId}/databases/(default)/documents`, `http://127.0.0.1:19199/emulator/v1/projects/${projectId}/accounts`]) await fetch(url, { method: "DELETE", headers: { authorization: "Bearer owner" } });

const people = [["owner", "Nisha Trivedi"], ["admin", "Site Admin"], ["other", "Aleksandra Wiśniewska-Kowalczyk"]];
await Promise.all(people.map(async ([uid, fullname]) => {
  const email = `${uid}@example.test`;
  await getAuth().createUser({ uid, email, password: "sample-pass" });
  if (uid === "admin") await getAuth().setCustomUserClaims(uid, { admin: true });
  await db.doc(`users/${uid}`).set({ uid, email, fullname, createdAt: Timestamp.now(), ...(uid === "admin" && { role: "admin" }) });
}));

// Invented businesses with believable details, so spacing and tone can be judged. They exist only in the emulator.
const photo = (name) => `http://127.0.0.1:4173/${/^(hands|tools|pots|clay)/.test(name) ? "seed" : "images"}/${name}`;
const rows = [
  ["Mitti Studio Pottery", "Interior Design", "Sargasan, Gandhinagar", "Stoneware bowls, planters and lamps, thrown on the wheel and fired in small batches.\n\nThe studio is open to visitors from Tuesday to Saturday. Dinner sets are made to order and take about four weeks. Weekend classes run for six people at a time.", { photos: ["pots.webp", "clay.webp", "hands.webp"], phone: "+91 90000 00001", whatsapp: "919000000001", email: "hello@mitti.example", instagram: "@mitti.example" }],
  ["Teak & Tenon", "Construction", "Infocity, Gandhinagar", "Solid-wood doors, windows and kitchens, built in our own workshop and fitted by the people who made them.", { photos: ["workshop-1024.webp", "tools.webp"], phone: "+91 90000 00002", email: "workshop@teaktenon.example" }],
  ["Oza & Rao Architects", "Architecture", "Kudasan, Gandhinagar", "Homes and small offices designed around shade, cross-ventilation and local brick.", { phone: "+91 90000 00003", linkedin: "oza-rao-example" }],
  ["Chai Pe Charcha", "Food & Restaurant", "Sector 21, Gandhinagar", "Kulhad chai, maska bun and a quiet table by the window.", { phone: "+91 90000 00004" }],
  ["Dhatu Brass House", "Other", "Manek Chowk, Ahmedabad", "Brass and copper vessels: new, repaired and re-tinned while you wait.", { photos: ["hero-900.webp"], phone: "+91 90000 00005", whatsapp: "919000000005" }],
  ["Meera Joshi Photography", "Photography", "Vavol, Gandhinagar", "Family portraits and small weddings, in natural light.", { instagram: "@meerajoshi.example" }],
  ["Akshar Maths Classes", "Education", "Kudasan, Gandhinagar", "Evening batches for classes 8 to 12, never more than fifteen students.", { phone: "+91 90000 00007" }],
  ["રાજ ટેલર્સ", "Other", "Kalol", "Tailoring and alterations.", { phone: "+91 90000 00008" }],
  ["Harbour Physiotherapy", "Healthcare", "Sargasan, Gandhinagar", "Back, knee and sports injuries. Home visits for older patients.", { phone: "+91 90000 00009" }],
  ["Ledger & Leaf Accountants", "Finance", "Infocity, Gandhinagar", "GST, payroll and year-end accounts for shops and studios.", { email: "office@ledgerleaf.example" }],
  ["Two Spanners Garage", "Automobile", "Vavol, Gandhinagar", "Servicing and honest estimates for two-wheelers.", { phone: "+91 90000 00011" }],
  ["Pixel & Paper", "Graphic Design", "Kudasan, Gandhinagar", "Packaging, menus and shop signs, from sketch to print.", { instagram: "@pixelpaper.example" }],
  ["Northlight Web Works", "Technology", "Infocity, Gandhinagar", "Websites and repairs for small businesses.", { email: "hi@northlight.example" }],
  ["Saanjh Events", "Event Management", "Sector 11, Gandhinagar", "Small weddings and family functions, planned to the minute.", { phone: "+91 90000 00014" }],
  ["Rann & River Travel", "Travel & Tourism", "Sector 16, Gandhinagar", "Weekend trips across Gujarat with local guides.", { whatsapp: "919000000015" }],
  ["The Courtyard Rooms", "Hotel & Hospitality", "Old City, Ahmedabad", "Five rooms around a quiet courtyard in a restored pol house.", { phone: "+91 90000 00016" }],
  // Awkward on purpose, and last: a very long name, a bad link, and markup typed into a name.
  ["Shree Annapurna Kathiyawadi Family Restaurant and Banquet Hall", "Food & Restaurant", "Manek Chowk, Ahmedabad", "Thali, farsan and sweets. ".repeat(60), { phone: "09000000017", linkedin: "javascript:alert(1)" }],
  ["<img src=x onerror=alert(1)>", "Technology", "Gandhinagar", "<script>alert(1)</script> Websites & repairs", { whatsapp: "919000000018" }]
];
const count = Math.min(size, rows.length);
const day = (n) => Timestamp.fromMillis(Date.now() - n * 864e5);
await Promise.all(rows.slice(0, count).map(([businessName, category, location, description, { photos = [], ...contact }], i) =>
  db.doc(`businesses/sample${String(i).padStart(2, "0")}`).set({ businessName, category, location, description, businessImages: photos.map(photo), logoURL: "", ownerUID: i % 2 ? "other" : "owner", createdAt: day(i), phone: "", email: "", whatsapp: "", instagram: "", linkedin: "", ...contact })));
const posts = [
  ["sample15", "<p>One courtyard room is free for the kite festival weekend.</p>", "market-1400.webp"],
  ["sample00", "<h2>The spring glazes are out of the kiln</h2><p>A <strong>deep green</strong> and a warm white. Come and see them on Saturday.</p>", "clay.webp"],
  ["sample06", "<p>Admissions are open for the new term.</p><ul><li>Classes 8 to 10, from 5 pm</li><li>Classes 11 and 12, from 6.30 pm</li></ul>", ""],
  ["sample01", "<p>We finished a pair of teak doors for a house in Sector 8. Six weeks, no nails.</p>", "workshop-1024.webp"],
  ["sample04", "<p onclick=alert(1)>Re-tinning day is Thursday. Bring your copper before noon and collect it by evening.<img src=x onerror=alert(1)></p>", "hero-900.webp"],
  ["sample00", "<p>Two places left in the Sunday wheel class.</p>", "hands.webp"],
  ["sample03", "<p>Ginger is back in the chai. That is the whole announcement.</p>", ""],
  ["sample01", "<p>Old tools, sharpened and back at work.</p>", "tools.webp"]
];
const shown = size > 3 ? posts : posts.slice(0, Math.min(size, 1));
await Promise.all(shown.map(([businessId, caption, image], i) => db.doc(`business_posts/post${i}`).set({ businessId, caption, imageURL: image && photo(image), ownerUID: Number(businessId.slice(-2)) % 2 ? "other" : "owner", createdAt: day(i * 1.5) })));
console.log(`Seeded ${count} listings and ${shown.length} posts. Sign in as owner@, admin@ or other@example.test with "sample-pass".`);
