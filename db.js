// ===== ბაზასთან კავშირი და საერთო დამხმარე ფუნქციები =====

const CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_KEY);

const sb = CONFIGURED
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

// ფოტოს სრული მისამართი (ბაზაში მხოლოდ ფაილის სახელი ინახება)
function photoUrl(path) {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `${SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${path}`;
}

// ტექსტის უსაფრთხო ჩასმა HTML-ში
function esc(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

// ფასის ჩვენება: 89 → "89 ₾", 89.5 → "89.50 ₾"
function money(n) {
  const v = Number(n || 0);
  const s = Number.isInteger(v) ? v.toString() : v.toFixed(2);
  return `${s} ${SHOP.currency}`;
}

function colorHex(name) {
  const c = COLORS.find(c => c.name === name);
  return c ? c.hex : "#DDD";
}

// თეთრ/ღია ფერზე შავი ნიშანი დაიხატოს
function markOn(hex) {
  if (typeof hex !== "string") return "#fff";
  // ფერადი გადასვლისთვის (ცისარტყელა, მარგალიტი) პირველ ფერს ვუყურებთ
  if (!hex.startsWith("#")) {
    const found = hex.match(/#[0-9a-fA-F]{6}/);
    if (!found) return "#fff";
    hex = found[0];
  }
  const h = hex.replace("#", "");
  if (h.length !== 6) return "#fff";
  const r = parseInt(h.slice(0,2),16), g = parseInt(h.slice(2,4),16), b = parseInt(h.slice(4,6),16);
  return (r*299 + g*587 + b*114) / 1000 > 160 ? "#1C1C1C" : "#fff";
}

// ===== მარაგი ფერისა და ზომის მიხედვით =====
// variants: [{color:"ვარდისფერი", size:20, qty:3}, ...]
// თუ პროდუქტს variants ჯერ არ აქვს (ძველი ჩანაწერი), ძველებურად მუშაობს:
// ზომები და ფერები sizes/colors ველებიდან, რაოდენობა შეუზღუდავი.

function variantsOf(p) {
  return Array.isArray(p?.variants) ? p.variants.filter(v => v && v.color) : [];
}
function hasStockData(p) {
  return variantsOf(p).length > 0;
}
function totalStock(p) {
  return variantsOf(p).reduce((s, v) => s + (Number(v.qty) || 0), 0);
}
// რამდენი ცალია კონკრეტულ ფერსა და ზომაში (უსაზღვროდ = Infinity)
function stockOf(p, color, size) {
  if (!hasStockData(p)) return Infinity;
  const v = variantsOf(p).find(v => v.color === color && Number(v.size) === Number(size));
  return v ? (Number(v.qty) || 0) : 0;
}
// ფერები, რომლებზეც მარაგი დარჩა
function colorsInStock(p) {
  if (!hasStockData(p)) return p.colors || [];
  const out = [];
  variantsOf(p).forEach(v => {
    if ((Number(v.qty) || 0) > 0 && !out.includes(v.color)) out.push(v.color);
  });
  return out;
}
// ზომები, რომლებზეც მარაგი დარჩა (თუ ფერი მითითებულია — მხოლოდ იმ ფერში)
function sizesInStock(p, color) {
  if (!hasStockData(p)) return p.sizes || [];
  const out = [];
  variantsOf(p).forEach(v => {
    if ((Number(v.qty) || 0) <= 0) return;
    if (color && v.color !== color) return;
    const s = Number(v.size);
    if (!out.includes(s)) out.push(s);
  });
  return out.sort((a, b) => a - b);
}
// ===== ფოტოები ფერების მიხედვით =====
// photos_by_color: {"ვარდისფერი": ["a.jpg","b.jpg"], "ცისფერი": ["c.jpg"]}
// თუ ფერს ფოტო არ აქვს, ვაჩვენებთ პირველ არსებულს (ან ძველ საერთო სიას).
function photosByColor(p) {
  const m = p?.photos_by_color;
  return (m && typeof m === "object" && !Array.isArray(m)) ? m : {};
}
function photosOf(p, color) {
  const m = photosByColor(p);
  if (color && Array.isArray(m[color]) && m[color].length) return m[color];
  const order = (p?.colors || []).concat(Object.keys(m));
  for (const c of order) if (Array.isArray(m[c]) && m[c].length) return m[c];
  return Array.isArray(p?.photos) ? p.photos : [];
}
function photoCount(p, color) {
  const m = photosByColor(p);
  return Array.isArray(m[color]) ? m[color].length : 0;
}

// ზომების ჩამონათვალი: ერთია — „30", რამდენიმეა — „30, 31, 32"
// ძალიან ბევრი რომ არ გაიწელოს, 8-ზე მეტს ჭრის
function sizeList(sizes, max = 8) {
  const a = (sizes || []).slice().sort((x, y) => x - y);
  if (!a.length) return "";
  if (a.length <= max) return a.join(", ");
  return a.slice(0, max).join(", ") + "…";
}

function productInStock(p) {
  if (!hasStockData(p)) return p.in_stock !== false;
  return totalStock(p) > 0;
}

// ===== ზომების სიგრძე (სმ) =====
// size_cm: {"26": 16.0, "27": 16.7}
// ეს არის ᲢᲔᲠᲤᲘᲡ სიგრძე — ანუ რა ზომის ტერფს უხდება ეს ნომერი
// (ასე აძლევს მომწოდებელი: "длина стопы" / "foot length").

function sizeCmMap(p) {
  const m = p?.size_cm;
  return (m && typeof m === "object" && !Array.isArray(m)) ? m : {};
}
function sizeCm(p, size) {
  const v = Number(sizeCmMap(p)[String(size)]);
  return Number.isFinite(v) && v > 0 ? v : null;
}
function hasSizeChart(p) {
  return Object.values(sizeCmMap(p)).some(v => Number(v) > 0);
}
const num1 = v => (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, "");
function footText(cm) {
  return `${num1(cm)} სმ`;
}

// რამდენად დიდი ფეხსაცმელი მივიჩნიოთ „მორგებულად" — ტერფზე 1 სმ-მდე მეტი
const FOOT_TOLERANCE = 1.0;
// რომელი ზომა უხდება ამ ტერფს (მარაგში არსებულიდან ყველაზე ახლო)
function sizeForFoot(p, cm, color) {
  const want = Number(cm);
  if (!want || !hasSizeChart(p)) return null;
  let best = null;
  sizesInStock(p, color).forEach(s => {
    const len = sizeCm(p, s);
    if (!len) return;
    // ზომა არ უნდა იყოს ტერფზე პატარა, და ზედმეტად დიდიც არ გამოდგება
    if (len + 0.05 >= want && len <= want + FOOT_TOLERANCE) {
      if (!best || len < best.len) best = { size: s, len };
    }
  });
  return best;
}

// ===== კოდი (არტიკული) ფერების მიხედვით =====
function codesOf(p) {
  const m = p?.codes;
  return (m && typeof m === "object" && !Array.isArray(m)) ? m : {};
}
function codeOf(p, color) {
  const c = codesOf(p)[color];
  return typeof c === "string" ? c.trim() : "";
}
// მყიდველს დასახელების ნაცვლად კოდი ეჩვენება.
// თუ ამ ფერს კოდი არ აქვს — სხვა ფერის კოდი, თორემ სტილი.
function publicName(p, color) {
  const own = codeOf(p, color);
  if (own) return own;
  const any = Object.values(codesOf(p)).map(v => String(v || "").trim()).find(Boolean);
  return any || p?.style || "მოდელი";
}
// აქვს თუ არა ამ პროდუქტს კოდი (თუ არა — publicName სტილს აბრუნებს)
function hasCode(p) {
  return Object.values(codesOf(p)).some(v => String(v || "").trim());
}
// ფერის ნომერი: ვარდისფერი → 1
function colorCode(color) {
  if (typeof COLOR_CODES === "undefined" || !color) return "";
  const n = COLOR_CODES[color];
  return (n === 0 || n) ? String(n) : "";
}
// სრული კოდი: მოდელი/ფერი/ზომა  →  „104/1/30"
// რომელიმე ნაწილი თუ არ არის, უბრალოდ გამოტოვდება (104/1 ან 104)
function skuOf(p, color, size) {
  const base = codeOf(p, color) || publicName(p, color);
  if (!base) return "";
  const out = [base];
  const cc = colorCode(color);
  if (cc) out.push(cc);
  if (size || size === 0) out.push(String(size));
  return out.join("/");
}
// სათაური ბარათზე: „კოდი 104" — რომ ფასად არ აგერიოს
function labelHtml(p, color, size) {
  const txt = esc(skuOf(p, color, size) || publicName(p, color));
  return hasCode(p) ? `<span class="k">კოდი</span> ${txt}` : txt;
}

// ძებნა — კოდით და სტილით (დასახელება მყიდველს არ ეჩვენება)
function searchText(p) {
  return (Object.values(codesOf(p)).join(" ") + " " + (p?.style || "")).toLowerCase();
}

// ===== ფასდაკლება =====
// ძირითადი ფასი უცვლელია; ფასდაკლება ცალკე ინახება და ნებისმიერ დროს იხსნება.
function discountOf(p) {
  const t = p?.discount_type;
  const v = Number(p?.discount_value) || 0;
  return (t === "percent" || t === "amount") && v > 0 ? { type: t, value: v } : null;
}
// საბოლოო ფასი, რასაც მყიდველი იხდის
function finalPrice(p) {
  const base = Number(p?.price) || 0;
  const d = discountOf(p);
  if (!d) return base;
  const out = d.type === "percent" ? base * (1 - d.value / 100) : base - d.value;
  // ფასდაკლებული ფასი მთელ რიცხვამდე: 52.2 → 52, 52.9 → 53
  return Math.max(0, Math.round(out));
}
function hasDiscount(p) {
  return finalPrice(p) < (Number(p?.price) || 0);
}
// გადახაზული ფასი (ან null, თუ ფასდაკლება არ არის)
function strikePrice(p) {
  if (hasDiscount(p)) return Number(p.price);
  const o = Number(p?.old_price) || 0;
  return o > 0 ? o : null;
}
// რამდენი პროცენტით არის იაფი — ნიშნულისთვის („-10%")
function discountBadge(p) {
  const d = discountOf(p);
  if (!d) return "";
  if (d.type === "percent") return `−${num1(d.value)}%`;
  return `−${num1(d.value)} ${SHOP.currency}`;
}

function fmtDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const p = n => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth()+1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function notConfiguredBanner() {
  return `<div class="msg warn">
    <b>ბაზა ჯერ არ არის მიერთებული.</b><br>
    გახსენი ფაილი <code>config.js</code> და ჩაწერე Supabase-ის <b>Project URL</b> და <b>anon public</b> გასაღები.
    ინსტრუქცია: ფაილი <code>ინსტრუქცია.txt</code>.
  </div>`;
}
