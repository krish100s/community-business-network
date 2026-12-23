// The drawn street: one elevation system for every building on the site.
// A trade decides what a shop is (its door, awning, window goods); the listing's id decides whose it is.
import { esc } from "./view.mjs";

const hash = (text) => {
  const h = [...String(text)].reduce((n, c) => Math.imul(n ^ c.codePointAt(0), 0x01000193), 0x811c9dc5);
  return Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
};

// wall, stone trim, lettering, awning, joinery, ground behind the building on cards
const TONES = [
  ["#CC5F3A", "#F9E3CC", "#5A1F0D", "#0C5C45", "#5A1F0D", "#F2DFC0"],
  ["#E48A2C", "#FFF1D2", "#4A2B08", "#B83F20", "#0C5C45", "#DCEBDD"],
  ["#0F6E53", "#D9EBD9", "#06382B", "#F4B23C", "#06382B", "#F2DFC0"],
  ["#2A7F8C", "#DDEEEC", "#0F4049", "#F6CDB4", "#0F4049", "#F7DCC9"],
  ["#F2BFA2", "#FFF0E3", "#6B2A15", "#2A7F8C", "#8C3518", "#D9E8E4"],
  ["#FBE9C6", "#FFFFFF", "#0C5C45", "#CC5F3A", "#0C5C45", "#F6CDB4"]
];

const row = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const ticks = (x0, x1, y, h, step) => { const n = Math.round((x1 - x0) / step); return row(n + 1, (i) => `M${+(x0 + (i * (x1 - x0)) / n).toFixed(1)} ${y}v${h}`); };
const ring = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

// What stands in each window: [fill, path] pairs in a box 120 wide, resting on y = 0 and reaching up to -60.
const GOODS = {
  "Education": [["shut", "M8 0v-26h8v26zM26 0v-22h7v22zM8-32v-20h7v20zM30-32v-22h8v22z"], ["awn", "M16 0v-30h10v30zM33 0v-28h8v28zM15-32v-24h8v24z"], ["trim", `M23-32v-18h7v18zM70-6h28v6h-28z${ring(84, -26, 15)}`], ["", "M4-32h40M84-11v5M69-26h30M84-41c-9 8-9 22 0 30M84-41c9 8 9 22 0 30"]],
  "Technology": [["shut", "M8-12v-32h48v32zM70-5v-26h38v26z"], ["trim", "M12-16v-24h40v24zM74-9v-18h30v18zM64 0l4-5h42l4 5z"], ["", "M26-12l-4 12h20l-4-12M18-34h14M18-29h22M18-24h10M80-21h16"]],
  "Food & Restaurant": [["awn", "M10 0h34l4-20a21 16 0 0 0-42 0z"], ["trim", "M64 0l-3-14h16l-3 14zM82 0l-3-14h16l-3 14zM100 0l-3-14h16l-3 14zM73-16l-3-14h16l-3 14zM91-16l-3-14h16l-3 14z"], ["", "M46-14l12-12M14-32a13 14 0 0 1 26 0M27-36v-4M6-20h42"]],
  "Architecture": [["trim", "M6-10v-46h46v46z"], ["wall", "M70 0v-24h20v24z"], ["awn", "M90 0v-42h16v42z"], ["shut", "M64-24l16-12 16 12z"], ["", "M14-18v-18l15-12 15 12v18zM24-18v-12h10v12M10-10v10M48-10v10M94-36h8M94-28h8M94-20h8M94-12h8M76-16h8M76-8h8"]],
  "Interior Design": [["awn", "M8-40h26l-6-16H14z"], ["shut", "M46 0v-6h-3v-20h9v-14q0-6 6-6h22q6 0 6 6v14h9v20h-3v6z"], ["trim", "M52-26h34v10H52zM104 0q-9-11 0-20v-6h8v6q9 9 0 20z"], ["", "M21-40V0M13 0h16M108-26v-18M108-34l-7-8M108-32l7-9"]],
  "Construction": [["awn", "M56 0h48v-10H56zM62-10h42v-10H62zM56-20h36v-10H56z"], ["trim", "M8 0l12-56h5L13 0zM30 0l12-56h5L35 0z"], ["", "M14-8h22M17-20h22M19-32h22M22-44h22M72 0v-10M88 0v-10M78-10v-10M94-10v-10M70-20v-10M82-20v-10M108 0l4-54h4l-3 54"]],
  "Graphic Design": [["trim", "M6-4v-48h32v48zM44-4v-48h32v48zM82-4v-48h32v48z"], ["awn", `${ring(22, -32, 10)}M50-14h20v-8H50z`], ["shut", "M50-26h20v-20zM98-46l11 20H87z"], ["", "M12-14h20M12-10h12M88-18h20M88-13h14M4 0h112"]],
  "Photography": [["trim", "M6-28v-28h24v28zM36-36v-20h30v20zM6-4v-18h30v18zM42-4v-26h20v26z"], ["shut", "M78-28v-16h6l3-5h12l3 5h6v16z"], ["awn", ring(93, -36, 5)], ["", "M93-28v10M93-18L82 0M93-18l11 18M93-18V0M10-32l7-10 5 6 4-4v8M40-40l8-9 6 6 4-3 4 6M46-10h12M10-9l8-8 6 5 8-5"]],
  "Digital Marketing": [["trim", "M6-10v-42h56v42z"], ["awn", "M14-14v-12h8v12zM28-14v-20h8v20zM42-14v-30h8v30zM80-30v14h8l20 10v-34l-20 10z"], ["", "M20-10L14 0M48-10l6 10M88-30v14M90-15l4 13h7l-4-9M113-30q4 7 0 14"]],
  "Healthcare": [["awn", "M22-56h14v14h14v14H36v14H22v-14H8v-14h14z"], ["trim", "M66 0v-18h12v18zM82 0v-24h12v24zM98 0v-16h14v16zM68-32v-14h10v14zM84-32v-18h12v18zM102-32v-12h8v12z"], ["", "M62-32h54M69-18v-5h6v5M85-24v-5h6v5M8-4h42M66-9h12M82-12h12"]],
  "Finance": [["shut", "M8 0v-18h92v18z"], ["awn", "M22-38q0-12 13-12t13 12z"], ["trim", "M58-18v-4h28v4zM60-22v-4h26v4zM57-26v-4h28v4zM104 0v-44h12v44z"], ["", "M35-38v20M28-18h14M40-18V0M70-18V0M46-9h4M76-9h4M104-30h12M104-15h12M108-37h4M108-22h4"]],
  "Automobile": [["awn", "M14-8v-14q0-5 7-6l9-15q3-5 8-5h44q5 0 8 5l9 15q7 1 7 6v14z"], ["shut", "M20 0v-8h14v8zM86 0v-8h14v8z"], ["trim", `M34-29l6-13q1-2 4-2h32q3 0 4 2l6 13z${ring(24, -18, 4)}${ring(96, -18, 4)}`], ["", "M40-20h40M40-15h40M14-28h-6M106-28h6"]],
  "Event Management": [["awn", `${ring(8, -46, 3)}${ring(20, -38, 3)}${ring(34, -38, 3)}${ring(46, -46, 3)}${ring(60, -52, 3)}${ring(74, -46, 3)}${ring(86, -38, 3)}${ring(100, -38, 3)}${ring(112, -46, 3)}`], ["shut", "M16 0q-9-10-2-18h16q7 8-2 18zM92 0q-9-10-2-18h16q7 8-2 18z"], ["trim", "M46 0v-16h28V0zM50-16v-9h20v9zM54-25v-7h12v7z"], ["", "M2-54q18 30 36 10 12-14 22-9 10-5 22 9 18 20 36-10M22-18v-9M17-18l-4-7M27-18l4-7M98-18v-9M93-18l-4-7M103-18l4-7"]],
  "Travel & Tourism": [["shut", "M8 0v-24h44v24z"], ["awn", "M14-24v-16h32v16z"], ["trim", `M66-8v-46h46v46z`], ["", "M18 0v-24M42 0v-24M24-40v-5h12v5M22-40v16M38-40v16M70-18l12-18 9 11 6-8 11 15zM71-12h36M66-8v8M112-8v8"]],
  "Hotel & Hospitality": [["trim", "M10-24v-32h56v32z"], ["shut", "M6 0v-18h68v18z"], ["awn", "M88 0q-5-8 0-16h18q5 8 0 16zM44-18q0-6 6-6t6 6z"], ["", "M10-40h56M24-56v32M38-56v32M52-56v32M17-51v5M31-51v5M45-35v5M59-51v5M17-35v5M97-16v-26M97-28l-12-10M97-24l12-10M97-36l-7-9M97-36l8-10"]],
  "Consultancy": [["shut", "M12 0v-14h-3v-22h6v16h16v20h-3v-14h-13v14zM108 0v-14h3v-22h-6v16H89v20h3v-14h13v14z"], ["awn", "M36-20h48v5H36z"], ["trim", "M44-20v-8h14v8zM68-20v-10h8v10z"], ["", "M60-15V0M48 0h24M38-38h44M38-44h30M38-50h38"]],
  "Other": [["awn", "M8 0v-14q0-4 4-4h12q4 0 4 4V0zM80 0v-14q0-4 4-4h12q4 0 4 4V0zM34-32v-12q0-4 4-4h10q4 0 4 4v12z"], ["trim", "M34 0v-14q0-4 4-4h10q4 0 4 4V0zM58 0v-14q0-4 4-4h10q4 0 4 4V0zM10-32v-12q0-4 4-4h10q4 0 4 4v12zM84-32v-12q0-4 4-4h12q4 0 4 4v12z"], ["shut", "M60-32v-16h16v16z"], ["", "M4-32h112M12-18v-4h12v4M38-18v-4h10v4M62-18v-4h10v4M84-18v-4h12v4M60-40h16"]]
};

// width, awning, entrance, windows, and the one thing left out on the pavement
const TRADE = {
  "Education": [300, "plain", "door", "shutter", "bicycle"], "Technology": [240, "flat", "door", "wide", ""], "Food & Restaurant": [360, "stripe", "door", "shutter", "table"],
  "Architecture": [300, "flat", "double", "wide", "planter"], "Interior Design": [360, "scallop", "double", "arch", "planter"], "Construction": [300, "chajja", "double", "plain", "timber"],
  "Graphic Design": [240, "stripe", "door", "wide", "board"], "Photography": [300, "scallop", "door", "plain", "board"], "Digital Marketing": [240, "plain", "door", "plain", ""],
  "Healthcare": [300, "plain", "double", "plain", "bench"], "Finance": [300, "chajja", "double", "arch", ""], "Automobile": [360, "chajja", "roller", "plain", "tyres"],
  "Event Management": [300, "scallop", "double", "arch", "planter"], "Travel & Tourism": [240, "stripe", "door", "shutter", "board"], "Hotel & Hospitality": [360, "chajja", "double", "jharokha", "planter"],
  "Consultancy": [240, "flat", "door", "wide", "planter"], "Other": [300, "scallop", "door", "jharokha", "baskets"]
};

const PAVEMENT = {
  planter: [["shut", "M0 0l-3-20h26l-3 20z"], ["leafy", "M10-20c-16-6-14-24-6-30 0 8 4 10 6 14 0-12 2-20 8-26 4 10 2 18-2 26 4-4 8-4 12-4-2 10-8 18-18 20z"], ["", "M10-20v-22"]],
  bicycle: [["pale", `${ring(12, -13, 13)}${ring(56, -13, 13)}M12-13l12-20h22L30-13zM24-33l6 20M46-33l10 20M20-36h9M46-33l-2-8h9M30-13h6`]],
  table: [["trim", "M0-26h34v4H0zM42-16h16v4H42z"], ["awn", "M10-26l-2-9h10l-2 9z"], ["pale", "M17-22V0M8 0h18M45-12L42 0M55-12l3 12"]],
  board: [["trim", "M3-38h24l5 38H-2z"], ["shut", "M6-34h18l3 24H3z"], ["", "M9-27h12M9-21h9M-2 0l4-5M32 0l-4-5"]],
  bench: [["trim", "M0-17h54v5H0zM2-34h50v6H2z"], ["pale", "M6-12V0M48-12V0M6-28v11M48-28v11"]],
  timber: [["trim", "M0 0L10-74h6L6 0zM10 0l8-66h6L16 0z"], ["awn", "M20 0l6-56h6L26 0z"]],
  tyres: [["shut", `${ring(14, -14, 14)}M32 0v-9h28v9zM32-9v-9h28v9zM32-18v-9h28v9z`], ["trim", ring(14, -14, 6)]],
  baskets: [["trim", "M0 0l-4-18h30l-4 18zM30 0l-3-13h24l-3 13z"], ["awn", "M-2-18q13-14 26 0zM29-13q10-10 20 0z"], ["", "M-3-12h28M28-8h22"]]
};
const paint = (parts) => parts.map(([fill, d]) => `<path${fill ? ` class="${fill}"` : ""} d="${d}"/>`).join("");

/** Lettering that fits its board: one line, then two, then a cut. Indic scripts are set wider, so they get more room. */
export function signage(name, width) {
  const text = String(name || "Your name here").replace(/\s+/g, " ").trim();
  const em = (s) => [...s].reduce((n, c) => n + (/\p{M}/u.test(c) ? 0.16 : /[\u0900-\u0DFF]/.test(c) ? 0.62 : /[MWmw@&]/.test(c) ? 0.8 : /[iljtfrI.,'’ ]/.test(c) ? 0.31 : /[A-Z\d]/.test(c) ? 0.62 : 0.5), 0) || 1;
  const fit = (s, max) => Math.min(max, width / em(s));
  if (fit(text, 19) >= 13) return { size: fit(text, 19), lines: [text] };
  const words = text.split(" ");
  let best = [text];
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    if (best.length < 2 || Math.max(...pair.map(em)) < Math.max(...best.map(em))) best = pair;
  }
  const size = Math.max(10, Math.min(13, ...best.map((s) => fit(s, 13))));
  return { size, lines: best.map((s) => { let out = s; while (em(out) * size > width && out.length > 1) out = out.replace(/…$/, "").slice(0, -1).trimEnd() + "…"; return out; }) };
}

/**
 * One building in elevation, feet at y = h. Returns the drawing, its size and its colours.
 * The same seed always gives the same building, on every page and every visit.
 */
export function facade(name, category, seed = name, floors = 0) {
  const n = hash(seed), trade = TRADE[category] ? category : "Other";
  const [baseWidth, awning, entrance, windows, outside] = TRADE[trade];
  const W = baseWidth, R = W - 20, C = W / 2;
  const [wall, trim, letters, awn, door, ground] = TONES[(n >>> 16) % TONES.length];
  const top = 48, y = top + floors * 96, h = y + 196, sill = y + 164;

  // Roofline
  const cornice = `<path class="trim" d="M12 ${top - 12}h${W - 24}v5H12zM17 ${top - 7}h${W - 34}v7H17z"/><path d="${ticks(26, W - 26, top - 7, 7, 8)}"/>`;
  const roofs = [
    () => `${cornice}<path d="M24 ${top - 34}h${W - 48}M24 ${top - 31}h${W - 48}${ticks(24, W - 24, top - 34, 22, 12)}"/>`,
    () => `${cornice}<path class="wall" d="M22 ${top - 12}L${C} ${top - 42} ${W - 22} ${top - 12}z"/><path d="M46 ${top - 15}L${C} ${top - 37} ${W - 46} ${top - 15}z"/>`,
    () => `${cornice}<path class="wall" d="M${C - 54} ${top - 12}v-18h108v18z"/><path class="trim" d="M${C - 60} ${top - 35}h120v5h-120z"/><path d="M${C - 44} ${top - 26}h88v9h-88z"/>`,
    () => cornice,
    // Kangura: the scalloped parapet of old Gujarati houses
    () => `${cornice}<path class="wall" d="M22 ${top - 12}v-10${row(Math.round((W - 44) / 16), () => `q${((W - 44) / Math.round((W - 44) / 16) / 2).toFixed(2)}-15 ${((W - 44) / Math.round((W - 44) / 16)).toFixed(2)} 0`)}v10z"/><path d="M22 ${top - 19}h${W - 44}"/>`,
    // Chhatri: a small open kiosk on the roof
    () => `${cornice}<path class="glass" d="M${C - 24} ${top - 12}v-15h48v15z"/><path class="trim" d="M${C - 30} ${top - 31}h60v4h-60zM${C - 24} ${top - 27}h4v15h-4zM${C + 20} ${top - 27}h4v15h-4zM${C - 2} ${top - 27}h4v15h-4z"/><path class="awn" d="M${C - 22} ${top - 31}q2-14 22-14t22 14z"/><path d="M${C} ${top - 45}v-3M22 ${top - 17}h${C - 52}M${C + 30} ${top - 17}h${C - 52}"/>`
  ];
  const roof = roofs[(n >>> 4) % (floors ? 6 : 5)]();

  // Upper floors
  const cols = W === 240 ? 2 : W === 300 ? 3 : 4;
  const wideWin = windows === "wide", ww = wideWin ? (W - 72 - 16) / 2 : 38;
  const xs = wideWin ? [36, 36 + ww + 16] : Array.from({ length: cols }, (_, i) => +(20 + ((W - 40) / cols) * (i + 0.5) - 19).toFixed(1));
  let upper = "";
  for (let f = 0; f < floors; f++) {
    const w = top + f * 96 + 18;
    let t = "", g = "", l = "", s = "", a = "";
    for (const x of xs) {
      if (windows === "arch") {
        t += `M${x - 5} ${w + 62}V${w + 19}a24 24 0 0 1 48 0v43z`; g += `M${x} ${w + 62}V${w + 19}a19 19 0 0 1 38 0v43z`; l += `M${x + 19} ${w}v62M${x} ${w + 19}h38M${x} ${w + 40}h38`;
      } else if (windows === "jharokha") {
        t += `M${x - 7} ${w + 62}V${w}h52v62zM${x - 10} ${w + 62}h58v5h-58zM${x - 5} ${w + 67}h10l-5 9zM${x + 33} ${w + 67}h10l-5 9z`; g += `M${x} ${w + 40}V${w + 20}q4-10 10-9 6-9 9-9t9 9q6-1 10 9v20z`; l += `M${x + 19} ${w + 2}v38M${x - 7} ${w + 42}h52${ticks(x, x + 38, w + 42, 20, 6.4)}`; a += `M${x - 13} ${w}l7-8h50l7 8z`;
      } else {
        t += `M${x - 4} ${w - 5}h${ww + 8}v69h${-ww - 8}z`; g += `M${x} ${w}h${ww}v62h${-ww}z`; l += wideWin ? `M${x + ww / 3} ${w}v62M${x + (2 * ww) / 3} ${w}v62M${x} ${w + 44}h${ww}` : `M${x + 19} ${w}v62M${x} ${w + 20}h38M${x} ${w + 41}h38`;
        if (windows === "shutter") { s += `M${x - 19} ${w}h15v62h-15zM${x + 42} ${w}h15v62h-15z`; l += row(8, (k) => `M${x - 16} ${w + 7 + k * 7}h9M${x + 45} ${w + 7 + k * 7}h9`); }
      }
      if (windows !== "jharokha") t += `M${x - 8} ${w + 64}h${ww + 16}v4h${-ww - 16}z`;
    }
    upper += `<path class="trim" d="${t}"/>${s && `<path class="shut" d="${s}"/>`}${a && `<path class="awn" d="${a}"/>`}<path class="glass" d="${g}"/><path d="${l}${f ? `M20 ${w - 18}h${W - 40}` : ""}"/>`;
    if (f === floors - 1 && windows === "plain" && (n >>> 9) % 2) upper += `<path d="M34 ${w + 36}h${W - 68}M34 ${w + 39}h${W - 68}${ticks(34, W - 34, w + 39, 25, 8)}"/><path class="trim" d="M28 ${w + 64}h${W - 56}v5H28z"/>`;
  }

  // Shopfront
  const sign = signage(name, W - 62), face = ["", ' class="it"', ' class="sans"'][(n >>> 21) % 3];
  const baseline = (i) => +(y + 22 + sign.size * 0.33 + (sign.lines.length > 1 ? (i ? 6.6 : -6.6) : 0)).toFixed(1);
  const board = `<path class="trim" d="M20 ${y + 6}h${W - 40}v32H20z"/><path d="M20 ${y + 9.5}h${W - 40}M20 ${y + 34.5}h${W - 40}"/><text${face} x="${C}" font-size="${sign.size.toFixed(1)}" text-anchor="middle">${sign.lines.map((l, i) => `<tspan x="${C}" y="${baseline(i)}">${esc(l)}</tspan>`).join("")}</text>`;
  const roller = entrance === "roller", dw = roller ? 0 : entrance === "double" ? 66 : 48, left = (n >>> 11) % 2;
  const dx = left ? 36 : W - 36 - dw, wx = roller ? 36 : left ? 36 + dw + 14 : 36, vw = W - 72 - (roller ? 0 : dw + 14);
  const scale = Math.min(1.24, (vw - 14) / 122), goods = `<g class="goods" transform="translate(${(wx + vw / 2 - 60 * scale).toFixed(1)} ${roller ? h : sill}) scale(${scale.toFixed(3)})">${paint(GOODS[trade])}</g>`;
  const bays = Math.max(2, Math.round((vw - 12) / 54));
  const lampAt = Array.from({ length: bays }, (_, i) => +(wx + 6 + ((vw - 12) / bays) * (i + 0.5)).toFixed(1));
  const front = roller
    ? `<path class="glass" d="M${wx} ${y + 50}h${vw}v146H${wx}z"/>${goods}<g class="door roll"><path class="shut" d="M${wx} ${y + 50}h${vw}v62H${wx}z"/><path class="slats" d="${row(7, (i) => `M${wx} ${y + 58 + i * 8}h${vw}`)}"/></g><path d="M${wx} ${y + 50}v146M${wx + vw} ${y + 50}v146"/>`
    : `<path class="shut" d="M${wx} ${y + 58}h${vw}v138H${wx}z"/><path class="glass" d="M${wx + 6} ${y + 64}h${vw - 12}v100H${wx + 6}z"/>${goods}<path d="M${wx + 6} ${y + 86}h${vw - 12}${row(bays - 1, (i) => `M${(wx + 6 + ((vw - 12) / bays) * (i + 1)).toFixed(1)} ${y + 64}v22`)}M${wx + 10} ${y + 172}h${vw - 20}v18h${20 - vw}z"/><path class="lamps" d="${lampAt.map((x) => `M${x} ${y + 64}v28m-7 7q0-7 7-7t7 7z`).join("")}"/>
<path class="glass" d="M${dx} ${y + 58}h${dw}v22h${-dw}z"/><path class="room" d="M${dx} ${y + 84}h${dw}v112h${-dw}z"/><g class="door"><path class="leaf" d="M${dx} ${y + 84}h${dw}v112h${-dw}z"/>${dw > 50 ? `<path class="glass" d="M${dx + 6} ${y + 92}h22v56h-22zM${dx + dw - 28} ${y + 92}h22v56h-22z"/><path d="M${dx + dw / 2} ${y + 84}v112M${dx + 6} ${y + 156}h22v32h-22zM${dx + dw - 28} ${y + 156}h22v32h-22zM${dx + dw / 2 - 3} ${y + 146}v10M${dx + dw / 2 + 3} ${y + 146}v10"/>` : `<path class="glass" d="M${dx + 8} ${y + 92}h32v56h-32z"/><path d="M${dx + 8} ${y + 156}h32v32h-32zM${dx + 44} ${y + 146}v12"/>`}</g>`;

  // Awning: cloth over the window, or a stone chajja across the front
  const a0 = roller ? 30 : wx - 2, a1 = roller ? W - 30 : wx + vw + 2, t = y + 42, b = y + 72, span = a1 - a0;
  const slope = `M${a0} ${t}H${a1}l9 30H${a0 - 9}z`, stripes = 2 * Math.round(span / 28) + 1;
  const at = (i, low) => +(low ? a0 - 9 + ((span + 18) * i) / stripes : a0 + (span * i) / stripes).toFixed(1);
  const drop = (k) => { const step = (span + 18) / k; return `M${a0 - 9} ${b}${row(k, () => `v5q${(step / 2).toFixed(2)} 9 ${step.toFixed(2)} 0v-5`)}z`; };
  const cover = {
    plain: () => `<path class="awn" d="${slope}M${a0 - 9} ${b}h${span + 18}v7H${a0 - 9}z"/>`,
    stripe: () => `<path class="awn" d="${slope}"/><path class="trim" d="${row((stripes - 1) / 2, (i) => `M${at(2 * i + 1)} ${t}H${at(2 * i + 2)}L${at(2 * i + 2, 1)} ${b}H${at(2 * i + 1, 1)}z`)}"/><path class="awn" d="${drop(stripes)}"/>`,
    scallop: () => `<path class="awn" d="${slope}${drop(Math.round(span / 18))}"/><path d="M${a0 - 6} ${b - 9}h${span + 12}"/>`,
    flat: () => `<path class="awn" d="M${a0 - 8} ${y + 46}h${span + 16}v8H${a0 - 8}z"/><path d="M${a0 + 8} ${y + 46}l-8-8M${a1 - 8} ${y + 46}l8-8"/>`,
    chajja: () => `<path class="awn" d="M22 ${y + 42}h${W - 44}l10 12H12z"/><path class="trim" d="M12 ${y + 54}h${W - 24}v4H12z"/>`
  }[awning]();

  const things = PAVEMENT[outside], side = left ? wx + vw - (outside === "table" || outside === "bicycle" || outside === "bench" || outside === "tyres" ? 62 : outside === "baskets" ? 52 : 34) : wx + 6;
  const pavement = things ? `<g class="out" transform="translate(${side.toFixed(1)} ${h})">${paint(things)}</g>` : "";
  const art = `<path class="wall" d="M20 ${top}h${W - 40}v${h - top}H20z"/>${roof}${upper}<path d="M29 ${top}v${h - top}M${R - 9} ${top}v${h - top}"/>${board}${front}<g class="awning">${cover}</g>${pavement}`;
  return { h, w: W, art, ground, colors: { wall, trim, letters, awn, door }, sign: { x: C, size: sign.size, lines: sign.lines.map((text, i) => [text, baseline(i)]) }, vars: `--wall:${wall};--trim:${trim};--letters:${letters};--awn:${awn};--door:${door}` };
}

/** A building on its own, for rows of shops. `--w` keeps every building in a row at one scale. */
export function building(name, category, seed, floors) {
  const { h, w, art, vars } = facade(name, category, seed, floors);
  return `<svg class="art" viewBox="8 0 ${w - 16} ${h}" style="${vars}" aria-hidden="true" focusable="false">${art}</svg>`;
}
export const widthOf = (category) => (TRADE[category] || TRADE.Other)[0] - 16;

const FIXTURES = {
  lamp: [44, '<path class="post" d="M19 0h6v-10h-1v-104h-4v104h-1z"/><path class="glow" d="M13-138h18l-4 22H17z"/><path class="post" d="M11-138l11-11 11 11zM17-116h10v3H17z"/>'],
  tree: [92, '<path class="post" d="M42 0l2-74h5l2 74z"/><path class="leafy" d="M46-62c-26 6-44-10-38-32-8-20 8-38 26-36 8-16 32-14 36 2 18 2 24 22 14 36 4 22-16 34-38 30z"/><path d="M46-62v-44M46-84l-16-14M46-76l18-16M46-100l10-14"/><path class="shut" d="M30 0v-8h33v8z"/>']
};
export const fixture = (kind) => `<span class="fixture" style="--w:${FIXTURES[kind][0]}"><svg class="art" viewBox="0 -170 ${FIXTURES[kind][0]} 170" aria-hidden="true" focusable="false">${FIXTURES[kind][1]}</svg></span>`;

/** 4:3 picture for listings without photography: the building with the name on its fascia. */
export function shopfront(name, category, seed = name) {
  const { h, w, art, vars, ground } = facade(name, category, seed, 1), x = 260 - w / 2, n = hash(seed);
  const beside = w > 320 ? "" : `<g transform="translate(${n % 2 ? x - 44 : x + w} 372)">${FIXTURES.lamp[1]}</g>${w < 260 ? `<g transform="translate(${n % 2 ? x + w : x - 92} 372)">${FIXTURES.tree[1]}</g>` : ""}`;
  return `<svg class="art shopfront" viewBox="0 0 520 390" preserveAspectRatio="xMidYMax slice" style="${vars};--ground:${ground}" aria-hidden="true" focusable="false">${beside}<g transform="translate(${x} ${372 - h})">${art}</g><path class="kerb" d="M0 372h520v18H0z"/></svg>`;
}
/** Wide opening picture for a profile without photos: its own building, the neighbours in outline. */
export function scene(name, category, id) {
  const { h, w, art, vars, ground } = facade(name, category, id, 1), x = 600 - w / 2;
  const near = (c, seed, floors, from) => { const b = facade(" ", c, seed, floors), at = from < 0 ? x + from - b.w : x + w + from; return `<g class="outline" transform="translate(${at} ${440 - b.h})">${b.art.replace(/<text.*?<\/text>/g, "")}</g>`; };
  return `<svg class="art scene" viewBox="0 0 1200 460" preserveAspectRatio="xMidYMax slice" style="${vars};--ground:${ground === "#F2DFC0" ? "#F6CDB4" : ground}" aria-hidden="true">${near("Finance", id + "a", 0, -390)}${near("Other", id + "b", 1, -76)}${near("Architecture", id + "c", 1, 76)}${near("Technology", id + "d", 0, 390)}<g transform="translate(${x - 92 + 10} 440)">${FIXTURES.tree[1]}</g><g transform="translate(${x + w + 14} 440)">${FIXTURES.lamp[1]}</g><g transform="translate(${x} ${440 - h})">${art}</g><path class="kerb" d="M0 440h1200v20H0z"/></svg>`;
}
