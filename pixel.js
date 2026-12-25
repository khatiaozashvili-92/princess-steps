// ===== Meta Pixel — მოვლენების აღრიცხვა =====
// საიტი ერთგვერდიანია (გვერდი არ იტვირთება ხელახლა), ამიტომ
// PageView-ის გარდა ყველა მოვლენა აქედან, ხელით იგზავნება.
//
// თუ Pixel დაბლოკილია (რეკლამის ბლოკერი) ან ID არ არის მითითებული —
// ყველაფერი ჩუმად გამოტოვდება და საიტი ნორმალურად მუშაობს.

function psPixelOn() {
  return typeof fbq === "function"
      && typeof PIXEL_ID === "string" && PIXEL_ID.length > 5;
}

// უნიკალური ნომერი თითო მოვლენაზე — სერვერულ ასლთან რომ არ გაორმაგდეს
function psEventId() {
  try { if (crypto && crypto.randomUUID) return crypto.randomUUID(); } catch {}
  return "e" + Date.now() + "-" + Math.random().toString(36).slice(2, 10);
}

function psTrack(name, data, eventId) {
  if (!psPixelOn()) return null;
  const id = eventId || psEventId();
  try { fbq("track", name, data || {}, { eventID: id }); } catch {}
  return id;
}

// პროდუქტის იდენტიფიკატორი — ზუსტად ისეთი, როგორიც api/feed.js-ში,
// რომ კატალოგის რეკლამამ სწორად მიაბას.
function psId(id, color) {
  return String(id) + (color ? "-" + color : "");
}

// კალათის ნივთების სია Meta-ს ფორმატში
function psCartContents() {
  return (typeof CART === "undefined" ? [] : CART).map(i => ({
    id: psId(i.id, i.color),
    quantity: Number(i.qty) || 1,
    item_price: Number(i.price) || 0,
  }));
}
