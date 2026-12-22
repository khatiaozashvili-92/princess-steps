// ===== პროდუქტების არხი Meta-ს კატალოგისთვის =====
// მისამართი: https://princessteps.com/api/feed
// Meta თვითონ კითხულობს ამ ფაილს და აახლებს კატალოგს.
// თითო ფერი ცალკე ჩანაწერია — კარუსელში სწორი ფოტო და ლინკი რომ იყოს.

const SUPABASE_URL = "https://ugcybhrepnfrklrntbah.supabase.co";
const SUPABASE_KEY = "sb_publishable_gPuwxBPymjCj4Apk5N9ZNg_rcqFH9Rs";
const BUCKET = "product-photos";
const SITE = "https://princessteps.com";
const BRAND = "Princess Steps Georgia";
const CURRENCY = "GEL";

// --- დამხმარეები (იგივე ლოგიკა, რაც საიტზე) ---
const variantsOf = p => Array.isArray(p?.variants) ? p.variants.filter(v => v && v.color) : [];
const hasStockData = p => variantsOf(p).length > 0;

function colorsInStock(p) {
  if (!hasStockData(p)) return p.colors || [];
  const out = [];
  variantsOf(p).forEach(v => {
    if ((Number(v.qty) || 0) > 0 && !out.includes(v.color)) out.push(v.color);
  });
  return out;
}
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
function photosOf(p, color) {
  const m = (p?.photos_by_color && typeof p.photos_by_color === "object" && !Array.isArray(p.photos_by_color))
    ? p.photos_by_color : {};
  if (color && Array.isArray(m[color]) && m[color].length) return m[color];
  for (const c of (p?.colors || []).concat(Object.keys(m))) {
    if (Array.isArray(m[c]) && m[c].length) return m[c];
  }
  return Array.isArray(p?.photos) ? p.photos : [];
}
function finalPrice(p) {
  const base = Number(p?.price) || 0;
  const t = p?.discount_type, v = Number(p?.discount_value) || 0;
  if ((t !== "percent" && t !== "amount") || v <= 0) return base;
  const out = t === "percent" ? base * (1 - v / 100) : base - v;
  return Math.max(0, Math.round(out));
}
function codeOf(p, color) {
  const m = (p?.codes && typeof p.codes === "object") ? p.codes : {};
  const c = m[color];
  if (typeof c === "string" && c.trim()) return c.trim();
  const any = Object.values(m).map(x => String(x || "").trim()).find(Boolean);
  return any || "";
}
const photoUrl = path =>
  !path ? "" : (String(path).startsWith("http")
    ? path : `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`);

const cell = v => `"${String(v ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
const money = n => `${(Number(n) || 0).toFixed(2)} ${CURRENCY}`;

const HEAD = [
  "id", "item_group_id", "title", "description", "availability", "condition",
  "price", "sale_price", "link", "image_link", "additional_image_link",
  "brand", "color", "product_type", "custom_label_0",
];

module.exports = async (req, res) => {
  try {
    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/products?select=*&order=sort_order.desc,created_at.desc`,
      { headers: { apikey: SUPABASE_KEY, Accept: "application/json" } }
    );
    if (!r.ok) throw new Error("ბაზა არ პასუხობს: " + r.status);
    const rows = await r.json();

    const lines = [HEAD.join(",")];
    rows.forEach(p => {
      const colors = colorsInStock(p);
      const list = colors.length ? colors : [null];
      const base = Number(p.price) || 0;
      const sale = finalPrice(p);
      const style = p.style || "";

      list.forEach(color => {
        const photos = photosOf(p, color);
        if (!photos.length) return;                 // უფოტო ჩანაწერს Meta არ იღებს
        const sizes = sizesInStock(p, color);
        const code = codeOf(p, color);
        const inStock = hasStockData(p)
          ? sizes.length > 0
          : p.in_stock !== false;

        const link = `${SITE}/?p=${encodeURIComponent(p.id)}` +
                     (color ? `&c=${encodeURIComponent(color)}` : "");
        const title = (code ? `კოდი ${code}` : style || "ფეხსაცმელი") +
                      (color ? ` · ${color}` : "");
        const desc = [
          style ? `${style} ფეხსაცმელი.` : "საბავშვო ფეხსაცმელი.",
          color ? `ფერი: ${color}.` : "",
          sizes.length ? `ზომები: ${sizes.join(", ")}.` : "",
          "მიწოდება მთელ საქართველოში.",
        ].filter(Boolean).join(" ");

        lines.push([
          cell(`${p.id}${color ? "-" + color : ""}`),
          cell(p.id),
          cell(title.slice(0, 150)),
          cell(desc.slice(0, 900)),
          cell(inStock ? "in stock" : "out of stock"),
          cell("new"),
          cell(money(base)),
          cell(sale < base ? money(sale) : ""),
          cell(link),
          cell(photoUrl(photos[0])),
          cell(photos.slice(1, 11).map(photoUrl).join(",")),
          cell(BRAND),
          cell(color || ""),
          cell(style),
          cell(code),
        ].join(","));
      });
    });

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'inline; filename="princess-steps-feed.csv"');
    res.setHeader("Cache-Control", "public, s-maxage=1800, stale-while-revalidate=3600");
    res.status(200).send("﻿" + lines.join("\n"));
  } catch (e) {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.status(500).send("არხი ვერ აეწყო: " + (e && e.message ? e.message : e));
  }
};
