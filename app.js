// ===== მაღაზიის გვერდი =====

let PRODUCTS = [];
let CART = loadCart();
const F = { sizes: [], colors: [], styles: [], foot: null, q: "", sort: "new" };

// ---------- კალათა (ბრაუზერში ინახება) ----------
function loadCart() {
  try { return JSON.parse(localStorage.getItem("ps_cart") || "[]"); }
  catch { return []; }
}
function saveCart() {
  try { localStorage.setItem("ps_cart", JSON.stringify(CART)); } catch {}
  paintCartCount();
}
function cartTotal() {
  return CART.reduce((s, i) => s + Number(i.price) * i.qty, 0);
}
function paintCartCount() {
  const n = CART.reduce((s, i) => s + i.qty, 0);
  const el = document.getElementById("cartCount");
  el.textContent = n;
  el.hidden = n === 0;
}
// რამდენი ცალი აქვს უკვე კალათაში ამ ფერისა და ზომის
function inCart(productId, size, color) {
  const it = CART.find(i => String(i.id) === String(productId) && String(i.size) === String(size) && i.color === color);
  return it ? it.qty : 0;
}

// ---------- ფილტრები: მხოლოდ ის, რაც მართლა არის მაღაზიაში ----------
function buildFilters() {
  const sizes = [], colors = [], styles = [];
  PRODUCTS.forEach(p => {
    sizesInStock(p).forEach(s => { if (!sizes.includes(s)) sizes.push(s); });
    colorsInStock(p).forEach(c => { if (!colors.includes(c)) colors.push(c); });
    if (p.style && !styles.includes(p.style)) styles.push(p.style);
  });
  sizes.sort((a, b) => a - b);
  // ფერები და სტილები config.js-ის რიგით დავალაგოთ, რომ ყოველთვის ერთნაირად ჩანდეს
  const byList = (list, arr) => arr.slice().sort((a, b) => {
    const ia = list.indexOf(a), ib = list.indexOf(b);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
  });
  const colorNames = byList(COLORS.map(c => c.name), colors);
  const styleNames = byList(STYLES, styles);

  const group = (id, html) => {
    const el = document.getElementById(id);
    el.innerHTML = html;
    el.closest(".filter-group").hidden = !html;
  };

  group("fSizes", sizes.map(s =>
    `<button class="chip ${F.sizes.includes(String(s)) ? "on" : ""}" data-k="sizes" data-v="${s}">${s}</button>`).join(""));

  group("fColors", colorNames.map(name =>
    `<button class="swatch ${F.colors.includes(name) ? "on" : ""}" data-k="colors" data-v="${esc(name)}" title="${esc(name)}"
       style="background:${colorHex(name)};--mark:${markOn(colorHex(name))}"></button>`).join(""));

  group("fStyles", styleNames.map(s =>
    `<button class="chip ${F.styles.includes(s) ? "on" : ""}" data-k="styles" data-v="${esc(s)}">${esc(s)}</button>`).join(""));

  // ტერფის ფილტრი ჩანს მხოლოდ მაშინ, თუ სიგრძეები მითითებულია
  document.getElementById("footGroup").hidden = !PRODUCTS.some(hasSizeChart);
}

// ---------- რამდენი სურათი ერთ რიგში (1 / 3 / 5) ----------
function wireViewSwitch() {
  const grid = document.getElementById("grid");
  const sw = document.getElementById("viewSwitch");
  // ტელეფონზე 3 და 5 ვიწროა — იქ მხოლოდ 1 და 2 გვთავაზობს
  const options = () => window.innerWidth <= 860 ? ["1", "2"] : ["1", "3", "5"];

  const apply = v => {
    grid.dataset.cols = v;
    sw.querySelectorAll("[data-cols]").forEach(b => b.classList.toggle("on", b.dataset.cols === v));
    try { localStorage.setItem("ps_cols", v); } catch {}
  };

  const build = () => {
    const opts = options();
    let cur = "";
    try { cur = localStorage.getItem("ps_cols") || ""; } catch {}
    if (!opts.includes(cur)) cur = opts.includes("2") ? "2" : "3";   // ნაგულისხმევი
    sw.innerHTML = opts.map(v => `<button data-cols="${v}">${v}</button>`).join("");
    sw.querySelectorAll("[data-cols]").forEach(b => b.onclick = () => apply(b.dataset.cols));
    apply(cur);
  };
  build();

  let last = window.innerWidth <= 860;
  let t = null;
  window.addEventListener("resize", () => {
    clearTimeout(t);
    t = setTimeout(() => {
      const now = window.innerWidth <= 860;
      if (now !== last) { last = now; build(); }   // ეკრანი შეიცვალა — ღილაკებიც
    }, 200);
  });
}

// ტერფის ფილტრის მინიშნება
function paintFootUI() {
  const note = document.getElementById("footNote");
  const clr = document.getElementById("footClear");
  if (!note) return;
  clr.hidden = !F.foot;
  note.textContent = F.foot
    ? `ვეძებთ მოდელებს, რომლებიც ${footText(F.foot)} ტერფს მოერგება.`
    : "გაზომე ბავშვის ტერფი და ჩაწერე — ვაჩვენებთ, რომელი მოდელი მოერგება.";
}

// ---------- ფილტრის ფურცელი ტელეფონზე ----------
function activeFilterCount() {
  return F.sizes.length + F.colors.length + F.styles.length + (F.foot ? 1 : 0);
}
function paintFilterCount() {
  const el = document.getElementById("filterCount");
  const n = activeFilterCount();
  el.textContent = n;
  el.hidden = n === 0;
}
function openSheet(open) {
  const bar = document.getElementById("sidebar");
  const bg = document.getElementById("sheetBg");
  bar.classList.toggle("open", open);
  bg.hidden = !open;
  document.body.style.overflow = open ? "hidden" : "";
}
function wireSheet() {
  document.getElementById("filterBtn").onclick = () => openSheet(true);
  document.getElementById("sheetClose").onclick = () => openSheet(false);
  document.getElementById("sheetDone").onclick = () => openSheet(false);
  document.getElementById("sheetBg").onclick = () => openSheet(false);
}

function wireFilters() {
  document.querySelector(".sidebar").addEventListener("click", e => {
    const b = e.target.closest("[data-k]");
    if (!b) return;
    const arr = F[b.dataset.k];
    const i = arr.indexOf(b.dataset.v);
    if (i >= 0) arr.splice(i, 1); else arr.push(b.dataset.v);
    b.classList.toggle("on");
    paintFilterCount();
    render();
  });

  document.getElementById("clearFilters").onclick = () => {
    F.sizes = []; F.colors = []; F.styles = []; F.foot = null;
    document.getElementById("footInput").value = "";
    paintFootUI();
    document.querySelectorAll(".sidebar .on").forEach(e => e.classList.remove("on"));
    paintFilterCount();
    render();
  };

  // --- ტერფის სიგრძე ---
  const footIn = document.getElementById("footInput");
  let ft = null;
  footIn.oninput = () => {
    clearTimeout(ft);
    ft = setTimeout(() => {
      const v = Number(footIn.value);
      F.foot = (v >= 8 && v <= 30) ? v : null;
      paintFootUI();
      paintFilterCount();
      render();
    }, 350);
  };
  document.getElementById("footClear").onclick = () => {
    footIn.value = ""; F.foot = null;
    paintFootUI(); paintFilterCount(); render();
  };

  document.getElementById("search").oninput = e => { F.q = e.target.value.trim().toLowerCase(); render(); };
  document.getElementById("sort").onchange  = e => { F.sort = e.target.value; render(); };
}

// ---------- ჩატვირთვა ----------
async function load() {
  const grid = document.getElementById("grid");
  if (!CONFIGURED) {
    document.getElementById("banner").innerHTML = notConfiguredBanner();
    grid.innerHTML = "";
    return;
  }
  grid.innerHTML = Array(8).fill('<div class="skeleton"></div>').join("");

  const { data, error } = await sb.from("products").select("*")
    .order("sort_order", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) {
    grid.innerHTML = "";
    document.getElementById("banner").innerHTML =
      `<div class="msg err">პროდუქტები ვერ ჩაიტვირთა: ${esc(error.message)}</div>`;
    return;
  }
  PRODUCTS = data || [];
  buildFilters();
  render();
  openFromUrl();   // თუ ლინკში კონკრეტული პროდუქტია
}

// ---------- გაფილტვრა + დალაგება ----------
function visible() {
  const wantSizes = F.sizes.map(Number);
  let out = PRODUCTS.filter(p => {
    if (F.styles.length && !F.styles.includes(p.style)) return false;
    if (F.q && !searchText(p).includes(F.q)) return false;
    if (F.foot && !sizeForFoot(p, F.foot)) return false;   // ტერფის სიგრძე

    // ფერი და ზომა ერთად — უნდა არსებობდეს ზუსტად ასეთი კომბინაცია
    if (F.colors.length && wantSizes.length) {
      if (hasStockData(p)) {
        return variantsOf(p).some(v =>
          (Number(v.qty) || 0) > 0 && F.colors.includes(v.color) && wantSizes.includes(Number(v.size)));
      }
      return F.colors.some(c => (p.colors || []).includes(c))
          && wantSizes.some(s => (p.sizes || []).includes(s));
    }
    if (F.colors.length && !F.colors.some(c => colorsInStock(p).includes(c))) return false;
    if (wantSizes.length && !wantSizes.some(s => sizesInStock(p).includes(s))) return false;
    return true;
  });
  if (F.sort === "asc")  out.sort((a, b) => finalPrice(a) - finalPrice(b));   // ფასდაკლებული ფასით
  if (F.sort === "desc") out.sort((a, b) => finalPrice(b) - finalPrice(a));
  return out;
}

// რომელი ფერი ვაჩვენოთ ნაგულისხმევად (პროდუქტის გვერდისთვის):
function pickColor(p, colors) {
  const list = colors && colors.length ? colors : colorsInStock(p);
  if (!list.length) return null;
  const wantSizes = F.sizes.map(Number);
  const fits = c => (!wantSizes.length || sizesInStock(p, c).some(s => wantSizes.includes(s)))
                 && (!F.foot || !!sizeForFoot(p, F.foot, c));
  const byFilter = F.colors.find(c => list.includes(c));
  if (byFilter) return byFilter;
  return list.find(fits) || list[0];
}

// თითო ფერი — ცალკე ბარათი კატალოგში.
// აბრუნებს იმ ფერებს, რომლებიც ამ ფილტრით უნდა გამოჩნდეს.
function colorCards(p) {
  const all = colorsInStock(p);
  if (!all.length) return [null];               // ფერები არ აქვს — ერთი ბარათი
  let list = all;
  if (F.colors.length) {
    const sel = list.filter(c => F.colors.includes(c));
    if (sel.length) list = sel;                 // ფილტრში არჩეული ფერები მხოლოდ
  }
  const wantSizes = F.sizes.map(Number);
  const fits = c => (!wantSizes.length || sizesInStock(p, c).some(s => wantSizes.includes(s)))
                 && (!F.foot || !!sizeForFoot(p, F.foot, c));
  const ok = list.filter(fits);
  return ok.length ? ok : list;
}

function render() {
  const list = visible();
  const grid = document.getElementById("grid");

  // ყველა მოდელის ყველა ფერს თავისი ადგილი აქვს
  const cards = [];
  list.forEach(p => colorCards(p).forEach(c => cards.push({ p, c })));

  document.getElementById("count").textContent =
    PRODUCTS.length ? `${cards.length} პროდუქტი` : "";

  if (!cards.length) {
    grid.innerHTML = `<div class="empty" style="grid-column:1/-1">
      <div class="big">👟</div>
      ${PRODUCTS.length ? "ამ ფილტრით პროდუქტი ვერ მოიძებნა." : "მაღაზია ჯერ ცარიელია — პროდუქტები მალე დაემატება."}
    </div>`;
    return;
  }

  grid.innerHTML = cards.map(({ p, c }) => {
    const inStock = productInStock(p);
    const colors = colorsInStock(p);
    const sizes = c ? sizesInStock(p, c) : sizesInStock(p);
    const photos = photosOf(p, c);
    const label = publicName(p, c);
    const img = photos.length
      ? `<img src="${esc(photoUrl(photos[0]))}" alt="${esc(label)}" loading="lazy">`
      : `<div class="ph">👟</div>`;
    const dots = photos.length > 1
      ? `<div class="dots">${photos.map((_, i) => `<i class="${i === 0 ? "on" : ""}"></i>`).join("")}</div>` : "";
    const tag = !inStock
      ? `<span class="pill out">არ არის მარაგში</span>`
      : (hasDiscount(p) ? `<span class="pill sale">${esc(discountBadge(p))}</span>`
                        : (p.old_price ? `<span class="pill">ფასდაკლება</span>` : ""));
    // იმავე მოდელის სხვა ფერები — დაჭერით პირდაპირ ის ფერი იხსნება
    const others = colors.length > 1
      ? `<div class="mini-colors" title="იგივე მოდელი სხვა ფერში">${colors.map(x =>
          `<i class="${x === c ? "on" : ""}" title="${esc(x)}"
              data-jump="${esc(p.id)}|${esc(x)}"
              style="background:${colorHex(x)}"></i>`).join("")}</div>` : "";
    return `<article class="card">
      <div class="card-img" data-open="${esc(p.id)}" data-color="${esc(c || "")}">${img}${tag}${dots}</div>
      <div class="card-body">
        <div class="card-title code">${labelHtml(p, c)}</div>
        <div class="card-meta">${esc(p.style || "")}${sizes.length ? " · ზომა " + sizeList(sizes) : ""}</div>
        ${F.foot && sizeForFoot(p, F.foot, c)
          ? `<div class="fit-hint">შენთვის: ზომა <b>${sizeForFoot(p, F.foot, c).size}</b></div>` : ""}
        ${others}
        <div class="price">${strikePrice(p) ? `<s>${money(strikePrice(p))}</s>` : ""}${money(finalPrice(p))}</div>
        <button class="btn sm wide" data-open="${esc(p.id)}" data-color="${esc(c || "")}"
          style="margin-top:auto">ნახვა</button>
      </div>
    </article>`;
  }).join("");

  grid.querySelectorAll("[data-open]").forEach(el =>
    el.onclick = () => openProduct(el.dataset.open, el.dataset.color || null));

  // ბარათზე სხვა ფერის წერტილი — იმ ფერის გვერდი იხსნება
  grid.querySelectorAll("[data-jump]").forEach(el => el.onclick = e => {
    e.stopPropagation();
    const [id, col] = el.dataset.jump.split("|");
    openProduct(id, col);
  });
}

// ---------- პროდუქტის გვერდი ----------
function openProduct(id, preferColor) {
  const p = PRODUCTS.find(x => String(x.id) === String(id));
  if (!p) return;
  const colors = colorsInStock(p);
  const available = productInStock(p);
  // ფერი, რომელზეც კატალოგში იდგა — ოღონდ თუ ფილტრში ზომაა არჩეული,
  // ის ფერი ავიღოთ, რომელსაც ეს ზომა მართლა აქვს
  const wantSizes = F.sizes.map(Number);
  const fits = c => (!wantSizes.length || sizesInStock(p, c).some(s => wantSizes.includes(s)))
                 && (!F.foot || !!sizeForFoot(p, F.foot, c));
  let start = (preferColor && colors.includes(preferColor)) ? preferColor : null;
  if (!start || !fits(start)) {
    start = (F.colors.find(c => colors.includes(c) && fits(c)))
         || colors.find(fits)
         || start
         || (colors.length === 1 ? colors[0] : null);
  }
  let photoIx = 0, size = null, color = start, qty = 1;

  // 📊 პროდუქტი ნანახია
  psTrack("ViewContent", {
    content_type: "product",
    content_ids: [psId(p.id, start)],
    content_name: publicName(p, start),
    value: finalPrice(p), currency: "GEL",
  });
  // ფილტრში არჩეული ზომა (ან ტერფზე მორგებული) მაშინვე მოინიშნოს
  if (start) {
    if (wantSizes.length) {
      const hit = sizesInStock(p, start).find(s => wantSizes.includes(s));
      if (hit) size = String(hit);
    }
    if (!size && F.foot) {
      const m = sizeForFoot(p, F.foot, start);
      if (m) size = String(m.size);
    }
  }
  const photosNow = () => photosOf(p, color);
  setUrl(p, start);

  const box = modal(`
    <div class="detail">
      <div class="detail-gallery">
        <div class="big-photo" id="bigPhoto"></div>
        <div class="thumbs" id="thumbs"></div>
      </div>
      <div class="detail-info">
        <h2 id="pTitle" class="code">${labelHtml(p, start)}</h2>
        <div class="card-meta" style="margin-bottom:10px">${esc(p.style || "")}</div>
        <div class="price" style="font-size:24px;margin-bottom:14px">
          ${strikePrice(p) ? `<s>${money(strikePrice(p))}</s>` : ""}${money(finalPrice(p))}
          ${hasDiscount(p) ? `<span class="sale-tag">${esc(discountBadge(p))}</span>` : ""}
        </div>
        ${p.description ? `<p style="white-space:pre-wrap">${esc(p.description)}</p>` : ""}

        ${colors.length ? `<div class="filter-group"><h4>აირჩიე ფერი</h4>
          <div class="swatches" id="pColors">
            ${colors.map(c => `<button class="swatch ${c === color ? "on" : ""}" data-color="${esc(c)}" title="${esc(c)}"
                style="background:${colorHex(c)};--mark:${markOn(colorHex(c))}"></button>`).join("")}
          </div>
          <div class="note" id="colorName" style="margin-top:6px"></div>
          <div class="note" id="codeName"></div></div>` : ""}

        <div class="filter-group"><h4>აირჩიე ზომა</h4>
          <div class="chips" id="pSizes"></div>
          <div class="note" id="sizeNote" style="margin-top:6px"></div>
          <div id="fitNote"></div>
          ${hasSizeChart(p)
            ? `<button class="linkbtn chart" id="chartBtn">📏 ზომების ცხრილი და როგორ გავზომოთ</button>`
            : `<button class="linkbtn chart" id="chartBtn">📏 როგორ გავზომოთ ტერფი</button>`}
        </div>

        <div class="filter-group"><h4>რაოდენობა</h4>
          <div class="qty">
            <button id="qMinus">−</button><b id="qVal">1</b><button id="qPlus">+</button>
          </div>
        </div>

        <div id="addMsg"></div>
        <div class="buy-bar">
          <button class="btn ghost" id="addBtn" ${available ? "" : "disabled"}>
            ${available ? "🛍️ კალათაში" : "არ არის მარაგში"}
          </button>
          ${available ? `<button class="btn" id="buyNow">⚡ ახლავე შეკვეთა</button>` : ""}
        </div>
      </div>
    </div>`);

  function paintPhotos() {
    const photos = photosNow();
    if (photoIx >= photos.length) photoIx = 0;
    const big = box.querySelector("#bigPhoto");
    big.innerHTML = photos.length
      ? `<img src="${esc(photoUrl(photos[photoIx]))}" alt="${esc(publicName(p, color))}">`
      : `<div class="ph" style="height:100%;display:grid;place-items:center;font-size:54px;opacity:.4">👟</div>`;
    box.querySelector("#thumbs").innerHTML = photos.map((ph, i) =>
      `<button class="thumb ${i === photoIx ? "on" : ""}" data-ix="${i}">
         <img src="${esc(photoUrl(ph))}" alt="" loading="lazy"></button>`).join("");
    box.querySelectorAll("[data-ix]").forEach(b =>
      b.onclick = () => { photoIx = Number(b.dataset.ix); paintPhotos(); });
  }
  paintPhotos();

  // --- ზომები: ფერის მიხედვით ---
  function paintSizes() {
    const sizes = sizesInStock(p, color);
    const el = box.querySelector("#pSizes");
    if (!sizes.length) {
      el.innerHTML = `<span class="note">${color ? "ამ ფერში ზომები აღარ არის" : "ზომები არ არის მითითებული"}</span>`;
      size = null;
    } else {
      if (size && !sizes.includes(Number(size))) size = null;
      el.innerHTML = sizes.map(s =>
        `<button class="chip ${String(s) === String(size) ? "on" : ""}" data-size="${s}">${s}</button>`).join("");
      el.querySelectorAll("[data-size]").forEach(b => b.onclick = () => {
        size = b.dataset.size;
        qty = 1;
        paintSizes();
      });
    }
    paintNote();
  }

  function maxQty() {
    if (!size) return 20;
    const left = stockOf(p, color || (colors[0] || ""), size) - inCart(p.id, size, color || (colors[0] || ""));
    return Math.max(0, Math.min(20, left === Infinity ? 20 : left));
  }

  function paintNote() {
    const note = box.querySelector("#sizeNote");
    const cn = box.querySelector("#colorName");
    if (cn) cn.textContent = color ? "არჩეული: " + color : "";
    const title = box.querySelector("#pTitle");
    if (title) title.innerHTML = labelHtml(p, color, size);
    const code = box.querySelector("#codeName");
    if (code) code.textContent = "";
    // ტერფის სიგრძე არჩეულ ზომაზე
    const fit = box.querySelector("#fitNote");
    if (fit) {
      const len = size ? sizeCm(p, size) : null;
      fit.innerHTML = len
        ? `<div class="fit-note">ეს ზომა უხდება ტერფს <b>${footText(len)}</b></div>`
        : "";
    }
    if (!note) return;
    // რაოდენობაზე არაფერს ვწერთ — მხოლოდ მაშინ, თუ ეს ზომა აღარ არის ხელმისაწვდომი
    if (size && hasStockData(p) && maxQty() <= 0) {
      const c = color || colors[0] || "";
      note.textContent = inCart(p.id, size, c) > 0
        ? "ეს ზომა უკვე კალათაშია"
        : "ეს ზომა ამოიწურა";
      note.style.color = "var(--warn)";
    } else {
      note.textContent = "";
      note.style.color = "";
    }
    const m = maxQty();
    if (qty > m && m > 0) qty = m;
    box.querySelector("#qVal").textContent = qty;
  }

  box.querySelectorAll("[data-color]").forEach(b => b.onclick = () => {
    box.querySelectorAll("[data-color]").forEach(x => x.classList.remove("on"));
    b.classList.add("on");
    color = b.dataset.color;
    qty = 1;
    photoIx = 0;
    setUrl(p, color);
    paintPhotos();   // ფოტოები ამ ფერისა
    paintSizes();
  });
  paintSizes();

  // ცხრილიდან იმავე ფერზე ვბრუნდებით
  box.querySelector("#chartBtn").onclick = () => openSizeChart(p, () => openProduct(p.id, color));

  box.querySelector("#qMinus").onclick = () => { qty = Math.max(1, qty - 1); paintNote(); };
  box.querySelector("#qPlus").onclick  = () => {
    const m = maxQty();
    if (qty >= m) {
      box.querySelector("#addMsg").innerHTML =
        `<div class="msg warn">ამ ზომაში მეტი აღარ არის</div>`;
      return;
    }
    qty = qty + 1; paintNote();
  };

  // კალათაში დამატება; აბრუნებს true-ს თუ გამოვიდა
  function addToCart() {
    const msg = box.querySelector("#addMsg");
    if (colors.length > 1 && !color) {
      msg.innerHTML = `<div class="msg err">ჯერ აირჩიე ფერი</div>`; return false;
    }
    const c = color || colors[0] || "";
    if (sizesInStock(p, c).length && !size) {
      msg.innerHTML = `<div class="msg err">ჯერ აირჩიე ზომა</div>`; return false;
    }
    if (maxQty() < 1) {
      msg.innerHTML = `<div class="msg err">ეს ზომა ამოიწურა</div>`; return false;
    }
    const key = `${p.id}|${size || ""}|${c}`;
    const found = CART.find(i => i.key === key);
    if (found) found.qty = found.qty + qty;
    else CART.push({ key, id: p.id, name: p.name, label: publicName(p, c), price: finalPrice(p),
                     photo: photosOf(p, c)[0] || "", size: size || "", color: c, qty, code: codeOf(p, c),
                     sku: skuOf(p, c, size) });
    saveCart();

    // 📊 კალათაში დაემატა
    psTrack("AddToCart", {
      content_type: "product",
      content_ids: [psId(p.id, c)],
      contents: [{ id: psId(p.id, c), quantity: qty, item_price: finalPrice(p) }],
      value: finalPrice(p) * qty, currency: "GEL",
    });
    return true;
  }

  box.querySelector("#addBtn").onclick = () => {
    if (!addToCart()) return;
    closeModal();
    openCart();
  };
  const buy = box.querySelector("#buyNow");
  if (buy) buy.onclick = () => {
    if (!addToCart()) return;
    closeModal();
    openCheckout();            // კალათის გვერდის ავლით — პირდაპირ შეკვეთაზე
  };

  // ფოტოს გადაფურცვლა თითით (ტელეფონი)
  const gal = box.querySelector("#bigPhoto");
  let tx = null;
  gal.addEventListener("touchstart", e => { tx = e.changedTouches[0].clientX; }, { passive: true });
  gal.addEventListener("touchend", e => {
    if (tx === null) return;
    const dx = e.changedTouches[0].clientX - tx;
    tx = null;
    const n = photosNow().length;
    if (n < 2 || Math.abs(dx) < 40) return;
    photoIx = (photoIx + (dx < 0 ? 1 : -1) + n) % n;
    paintPhotos();
  }, { passive: true });
}

// ---------- ჩემი შეკვეთები (ძიება ტელეფონის ნომრით) ----------
const STATUS_STEP = { "ახალი": 1, "დადასტურებული": 2, "გაგზავნილი": 3, "დასრულებული": 4 };

function openMyOrders() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem("ps_buyer") || "{}"); } catch {}

  const box = modal(`<div class="modal-pad">
    <h3>📦 ჩემი შეკვეთა</h3>
    <div class="note" style="margin-bottom:12px">
      ჩაწერე ის ტელეფონის ნომერი, რომლითაც შეკვეთა გააფორმე — ვნახავთ, რა ეტაპზეა.
    </div>
    <div class="field"><label>ტელეფონი</label>
      <input type="tel" id="qPhone" inputmode="tel" placeholder="5xx xx xx xx"
        value="${esc(saved.phone || "")}"></div>
    <button class="btn wide" id="qGo">ძებნა</button>
    <div id="qOut" style="margin-top:16px"></div>
  </div>`, true);

  const run = async () => {
    const phone = box.querySelector("#qPhone").value.trim();
    const out = box.querySelector("#qOut");
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 9) {
      out.innerHTML = `<div class="msg err">ჩაწერე სრული ნომერი (9 ციფრი მაინც)</div>`; return;
    }
    out.innerHTML = `<div class="note">ვეძებ…</div>`;
    const { data, error } = await sb.rpc("orders_by_phone", { p_phone: phone });
    if (error) {
      out.innerHTML = `<div class="msg err">ვერ მოხერხდა: ${esc(error.message)}</div>`; return;
    }
    if (!data || !data.length) {
      out.innerHTML = `<div class="empty"><div class="big">🔍</div>
        ამ ნომრით შეკვეთა ვერ ვიპოვე.<br>
        <span class="note">შეამოწმე ნომერი, ან დაგვიკავშირდი.</span></div>`;
      return;
    }
    try { localStorage.setItem("ps_buyer", JSON.stringify({ ...saved, phone })); } catch {}
    out.innerHTML = data.map(o => orderCard(o)).join("");
  };

  box.querySelector("#qGo").onclick = run;
  box.querySelector("#qPhone").addEventListener("keydown", e => { if (e.key === "Enter") run(); });
  if (saved.phone) run();
}

function orderCard(o) {
  const cancelled = o.status === "გაუქმებული";
  const step = STATUS_STEP[o.status] || 0;
  const steps = ["ახალი", "დადასტურებული", "გაგზავნილი", "დასრულებული"];
  const items = (o.items || []).map(i =>
    `<div class="ord-item">
       <span class="code">${i.code ? `<span class="k">კოდი</span> ${esc(i.code)}` : esc(i.name || "")}</span>
       <span class="note">${i.color ? esc(i.color) : ""}${i.size ? " · ზომა " + esc(i.size) : ""} × ${i.qty}</span>
     </div>`).join("");

  return `<div class="ord">
    <div class="ord-head">
      <b>შეკვეთა #${o.id}</b>
      <span class="note">${fmtDate(o.created_at)}</span>
    </div>
    ${items}
    <div class="ord-total"><span>ჯამი</span><b>${money(o.total)}</b></div>
    ${cancelled
      ? `<div class="msg err" style="margin:10px 0 0">გაუქმებულია</div>`
      : `<div class="ord-steps">${steps.map((s, i) =>
          `<div class="st ${i + 1 <= step ? "done" : ""}">
             <i>${i + 1 <= step ? "✓" : ""}</i><span>${s}</span>
           </div>`).join("")}</div>`}
  </div>`;
}

// ---------- ზომების ცხრილი და გაზომვის ინსტრუქცია ----------
function openSizeChart(p, back) {
  const sizes = [...new Set(variantsOf(p).map(v => Number(v.size)).concat(p.sizes || []))]
    .filter(Number.isFinite).sort((a, b) => a - b);
  const rows = sizes.map(s => ({ s, cm: sizeCm(p, s) })).filter(r => r.cm);

  const box = modal(`<div class="modal-pad">
    <h3>📏 ზომები და გაზომვა</h3>
    ${rows.length ? `
      <div class="note" style="margin-bottom:10px">
        გაზომე ბავშვის ტერფი და იპოვე სვეტში. თუ ზუსტად ორ ზომას შორისაა —
        <b>აიღე დიდი</b>.
      </div>
      <table class="size-table">
        <thead><tr><th>ზომა</th><th>ტერფის სიგრძე</th></tr></thead>
        <tbody>${rows.map(r =>
          `<tr><td><b>${r.s}</b></td><td>${footText(r.cm)}</td></tr>`).join("")}</tbody>
      </table>`
      : `<div class="msg warn">ამ მოდელზე სიგრძეები ჯერ არ არის მითითებული —
           ზომის დასაზუსტებლად დაგვიკავშირდით.</div>`}

    <div class="howto">
      <h4>როგორ გავზომოთ ბავშვის ტერფი</h4>
      <ol>
        <li>ბავშვი ფეხშიშველი (ან თხელწინდებიანი) დააყენე ქაღალდზე, ქუსლით კედელთან.</li>
        <li>მონიშნე ყველაზე გრძელი თითის წვერი — ყოველთვის დიდი თითი არ არის.</li>
        <li>გაზომე სახაზავით ქუსლიდან ნიშნულამდე.</li>
        <li>ორივე ფეხი გაზომე და <b>დიდი</b> აიღე.</li>
        <li>უმჯობესია საღამოს გაზომო — დღის ბოლოს ფეხი ოდნავ დიდდება.</li>
        <li>მიღებული სანტიმეტრი ზემოთ ცხრილს შეადარე. ორ ზომას შორის — დიდი აიღე.</li>
      </ol>
    </div>
    <button class="btn wide" id="chartBack" style="margin-top:14px">
      ${back ? "← პროდუქტთან დაბრუნება" : "გასაგებია"}</button>
  </div>`, true);

  box.querySelector("#chartBack").onclick = () => {
    closeModal();
    if (back) back();
  };
}

// ---------- კალათა ----------
function openCart() {
  const box = modal(`<div class="modal-pad">
    <h3>🛍️ კალათა</h3>
    <div id="cartList"></div>
    <div id="cartFoot"></div>
  </div>`, true);

  function paint() {
    const list = box.querySelector("#cartList");
    if (!CART.length) {
      list.innerHTML = `<div class="empty"><div class="big">🛍️</div>კალათა ცარიელია</div>`;
      box.querySelector("#cartFoot").innerHTML = "";
      return;
    }
    list.innerHTML = CART.map(i => `
      <div class="cart-row">
        ${i.photo ? `<img src="${esc(photoUrl(i.photo))}" alt="">` : `<div class="ph">👟</div>`}
        <div class="g">
          <div style="font-weight:600" class="code">${(i.sku || i.code) ? `<span class="k">კოდი</span> ${esc(i.sku || i.code)}` : esc(i.label || i.name)}</div>
          <div class="card-meta">${i.size ? "ზომა " + esc(i.size) : ""}${i.color ? " · " + esc(i.color) : ""}</div>
          <div class="price" style="font-size:15px">${money(i.price)}</div>
        </div>
        <div class="qty">
          <button data-m="${esc(i.key)}">−</button><b>${i.qty}</b><button data-p="${esc(i.key)}">+</button>
        </div>
        <button class="btn danger sm" data-x="${esc(i.key)}">წაშლა</button>
      </div>`).join("");

    box.querySelector("#cartFoot").innerHTML = `
      <div class="total-row"><span>ჯამი</span><span>${money(cartTotal())}</span></div>
      ${shippingNote()}
      <div class="buy-bar"><button class="btn wide" id="toOrder">შეკვეთის გაფორმება →</button></div>`;

    list.querySelectorAll("[data-m]").forEach(b => b.onclick = () => {
      const it = CART.find(i => i.key === b.dataset.m);
      it.qty--; if (it.qty < 1) CART = CART.filter(i => i.key !== b.dataset.m);
      saveCart(); paint();
    });
    list.querySelectorAll("[data-p]").forEach(b => b.onclick = () => {
      const it = CART.find(i => i.key === b.dataset.p);
      const p = PRODUCTS.find(x => String(x.id) === String(it.id));
      const left = p ? stockOf(p, it.color, it.size) : Infinity;
      if (it.qty >= Math.min(20, left)) return;
      it.qty = it.qty + 1; saveCart(); paint();
    });
    list.querySelectorAll("[data-x]").forEach(b => b.onclick = () => {
      CART = CART.filter(i => i.key !== b.dataset.x); saveCart(); paint();
    });
    const t = box.querySelector("#toOrder");
    if (t) t.onclick = () => { closeModal(); openCheckout(); };
  }
  paint();
}

// ---------- შეკვეთის გაფორმება ----------
function openCheckout() {
  // 📊 შეკვეთის გაფორმება დაიწყო
  psTrack("InitiateCheckout", {
    content_type: "product",
    content_ids: CART.map(i => psId(i.id, i.color)),
    contents: psCartContents(),
    num_items: CART.reduce((t, i) => t + (Number(i.qty) || 1), 0),
    value: cartTotal(), currency: "GEL",
  });

  // წინა შეკვეთის მონაცემები — რომ ხელახლა არ აკრიფოს
  let me = {};
  try { me = JSON.parse(localStorage.getItem("ps_buyer") || "{}"); } catch {}

  const box = modal(`<div class="modal-pad">
    <h3>შეკვეთის გაფორმება</h3>
    <div class="note" style="margin-bottom:14px">შეკვეთის მიღების შემდეგ დაგიკავშირდებით დასადასტურებლად.</div>
    <div class="field"><label>სახელი და გვარი *</label>
      <input type="text" id="oName" autocomplete="name" value="${esc(me.name || "")}"></div>
    <div class="field"><label>ტელეფონი *</label>
      <input type="tel" id="oPhone" placeholder="5xx xx xx xx" inputmode="tel" autocomplete="tel"
        value="${esc(me.phone || "")}"></div>
    <div class="field"><label>მისამართი (ქალაქი, ქუჩა) *</label>
      <input type="text" id="oAddr" autocomplete="street-address" value="${esc(me.address || "")}"></div>
    <div class="field"><label>კომენტარი</label><textarea id="oNote" placeholder="მაგ: დამირეკეთ 18:00-ის შემდეგ"></textarea></div>
    <div class="total-row"><span>გადასახდელი</span><span>${money(cartTotal())}</span></div>
    ${shippingNote()}
    <div id="oMsg"></div>
    <div class="buy-bar"><button class="btn wide" id="oSend">შეკვეთის გაგზავნა</button></div>
  </div>`, true);

  box.querySelector("#oSend").onclick = async () => {
    const name  = box.querySelector("#oName").value.trim();
    const phone = box.querySelector("#oPhone").value.trim();
    const addr  = box.querySelector("#oAddr").value.trim();
    const note  = box.querySelector("#oNote").value.trim();
    const msg   = box.querySelector("#oMsg");

    if (!name || !phone || !addr) {
      msg.innerHTML = `<div class="msg err">შეავსე სახელი, ტელეფონი და მისამართი</div>`; return;
    }
    if (!CART.length) { msg.innerHTML = `<div class="msg err">კალათა ცარიელია</div>`; return; }

    const btn = box.querySelector("#oSend");
    btn.disabled = true; btn.textContent = "იგზავნება…";

    // კალათა შევინახოთ, სანამ გასუფთავდება — Purchase-ს დასჭირდება
    const bought = psCartContents();
    const boughtIds = CART.map(i => psId(i.id, i.color));
    const boughtQty = CART.reduce((t, i) => t + (Number(i.qty) || 1), 0);
    const paid = cartTotal();

    const { error } = await sb.from("orders").insert({
      customer_name: name, phone, address: addr, note,
      items: CART.map(i => ({ id: i.id, name: i.name, size: i.size, color: i.color,
                              qty: i.qty, price: Number(i.price), code: i.code || "",
                            sku: i.sku || "" })),
      total: cartTotal(),
    });

    if (error) {
      msg.innerHTML = `<div class="msg err">შეკვეთა ვერ გაიგზავნა: ${esc(error.message)}</div>`;
      btn.disabled = false; btn.textContent = "შეკვეთის გაგზავნა";
      return;
    }

    // 📊 შეკვეთა ნამდვილად ჩაიწერა ბაზაში — მხოლოდ ახლა ვთვლით გაყიდვად
    psTrack("Purchase", {
      content_type: "product",
      content_ids: boughtIds,
      contents: bought,
      num_items: boughtQty,
      value: paid, currency: "GEL",
    });

    try { localStorage.setItem("ps_buyer", JSON.stringify({ name, phone, address: addr })); } catch {}
    CART = []; saveCart();
    box.querySelector(".modal-pad").innerHTML = `
      <div class="empty" style="border-style:solid">
        <div class="big">✅</div>
        <h3 style="margin:0 0 6px">შეკვეთა მიღებულია!</h3>
        <p>მადლობა, ${esc(name)}. მალე დაგიკავშირდებით ნომერზე ${esc(phone)}.</p>
        <button class="btn" onclick="closeModal()">დახურვა</button>
      </div>`;
  };
}

// ---------- პირდაპირი ლინკი პროდუქტზე ----------
// princessteps.com/?p=104  ან  ?code=104  — პროდუქტი მაშინვე იხსნება
function openFromUrl() {
  const q = new URLSearchParams(location.search);
  const id = q.get("p"), code = q.get("code"), col = q.get("c");
  if (!id && !code) return;
  const p = id
    ? PRODUCTS.find(x => String(x.id) === String(id))
    : PRODUCTS.find(x => Object.values(codesOf(x))
        .some(v => String(v || "").trim().toLowerCase() === String(code).trim().toLowerCase()));
  if (p) openProduct(p.id, col || null);
}
// გახსნილი პროდუქტის მისამართი — რომ გაზიარება შეიძლებოდეს
function setUrl(p, color) {
  try {
    const q = new URLSearchParams();
    q.set("p", p.id);
    if (color) q.set("c", color);
    history.replaceState(null, "", location.pathname + "?" + q.toString());
  } catch {}
}
function clearUrl() {
  try { history.replaceState(null, "", location.pathname); } catch {}
}

// ---------- მოდალის მექანიკა ----------
function modal(html, narrow) {
  const root = document.getElementById("modals");
  root.innerHTML = `<div class="modal" id="modalBg">
    <div class="modal-box ${narrow ? "narrow" : ""}">
      <button class="x-btn" onclick="closeModal()">✕</button>${html}
    </div></div>`;
  document.body.style.overflow = "hidden";
  root.querySelector("#modalBg").onclick = e => { if (e.target.id === "modalBg") closeModal(); };
  return root.querySelector(".modal-box");
}
function closeModal() {
  document.getElementById("modals").innerHTML = "";
  document.body.style.overflow = "";
  clearUrl();
}
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });

// ---------- ადმინის ღილაკი: მხოლოდ მაშინ, როცა შესული ხარ ----------
async function showAdminLinkIfOwner() {
  if (!CONFIGURED) return;
  try {
    const { data } = await sb.auth.getSession();
    if (data?.session) {
      document.getElementById("adminLink").hidden = false;
      const gear = document.getElementById("quietGear");
      if (gear) gear.hidden = true;   // ზედა ღილაკი უკვე აქვს, ქვედა აღარ სჭირდება
    }
  } catch {}
}

// ---------- სოციალური ქსელების ხატულები ----------
const IG_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="none" stroke="currentColor" stroke-width="1.9"/>
  <circle cx="12" cy="12" r="4.1" fill="none" stroke="currentColor" stroke-width="1.9"/>
  <circle cx="17.4" cy="6.6" r="1.25" fill="currentColor"/></svg>`;
const FB_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor"
  d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.51 1.5-3.9 3.78-3.9 1.1 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12z"/></svg>`;

function paintSocial() {
  const box = document.getElementById("socialLinks");
  if (!box) return;
  const out = [];
  if (SHOP.instagram)
    out.push(`<a class="soc ig" href="https://instagram.com/${encodeURIComponent(SHOP.instagram)}"
       target="_blank" rel="noopener" title="Instagram" aria-label="Instagram">${IG_SVG}</a>`);
  if (SHOP.facebook)
    out.push(`<a class="soc fb" href="https://facebook.com/${encodeURIComponent(SHOP.facebook)}"
       target="_blank" rel="noopener" title="Facebook" aria-label="Facebook">${FB_SVG}</a>`);
  box.innerHTML = out.join("");
}

// ---------- კონტაქტი და პირობები ----------
function contactRows() {
  const r = [];
  if (SHOP.phone) r.push(`<a class="c-row" href="tel:${SHOP.phone.replace(/\s/g, "")}">
    <span class="c-ico">📞</span><span><b>${esc(SHOP.phone)}</b><i>დარეკვა</i></span></a>`);
  if (SHOP.facebook) r.push(`<a class="c-row" href="https://m.me/${encodeURIComponent(SHOP.facebook)}" target="_blank" rel="noopener">
    <span class="c-ico">💬</span><span><b>Messenger</b><i>ფეისბუქით მოწერა</i></span></a>`);
  if (SHOP.instagram) r.push(`<a class="c-row" href="https://instagram.com/${encodeURIComponent(SHOP.instagram)}" target="_blank" rel="noopener">
    <span class="c-ico">📷</span><span><b>${esc(SHOP.instagram)}</b><i>Instagram</i></span></a>`);
  if (SHOP.email) r.push(`<a class="c-row" href="mailto:${esc(SHOP.email)}">
    <span class="c-ico">✉️</span><span><b>${esc(SHOP.email)}</b><i>ელფოსტა</i></span></a>`);
  return `<div class="c-list">${r.join("")}</div>`;
}

function openContact() {
  modal(`<div class="modal-pad">
    <h3>📞 კონტაქტი</h3>
    ${contactRows()}
    <p class="c-foot">📍 ${esc(SHOP.city)} · ${esc(SHOP.delivery)}${SHOP.deliveryNote ? `<br>🚚 ${esc(SHOP.deliveryNote)}` : ""}</p>
  </div>`, true);
}

function shippingNote() {
  if (typeof SHIPPING === "undefined" || !SHIPPING.length) return "";
  const rows = SHIPPING.map(r =>
    `<div class="sn-row"><span>${esc(r.area)} · ${esc(r.time)}</span>
     <b>${esc(r.price)} ${esc(SHOP.currency)}</b></div>`).join("");
  return `<div class="ship-note">
    <div class="sn-head">🚚 მიტანა — ფასს ემატება</div>${rows}
    <div class="sn-foot">იმავე დღეს მიტანა მხოლოდ თბილისშია</div>
  </div>`;
}

function shippingTable() {
  if (typeof SHIPPING === "undefined" || !SHIPPING.length) return "";
  const rows = SHIPPING.map(r => `<tr>
    <td>${esc(r.area)}</td><td>${esc(r.time)}</td>
    <td class="ship-p">${esc(r.price)} ${esc(SHOP.currency)}</td></tr>`).join("");
  return `<table class="ship-tbl">
    <thead><tr><th>სად</th><th>ვადა</th><th>ფასი</th></tr></thead>
    <tbody>${rows}</tbody></table>`;
}

function openPolicy() {
  const ex = POLICY.exchangeDays, rt = POLICY.returnDays;
  modal(`<div class="modal-pad policy">
    <h3>🔄 დაბრუნება და გადაცვლა</h3>

    <div class="pol-card">
      <b>გადაცვლა — ${ex} დღეში</b>
      <p>ზომა არ მოერგო? შეგვატყობინე ${ex} დღის განმავლობაში და გაგიცვლით
      სხვა ზომაზე ან სხვა მოდელზე.</p>
    </div>

    <div class="pol-card">
      <b>დაბრუნება — ${rt} დღეში</b>
      <p>ფეხსაცმელი შეგიძლია დააბრუნო ${rt} დღის განმავლობაში —
      თანხას სრულად დაგიბრუნებთ.</p>
    </div>

    <div class="pol-card pol-ship">
      <b>🚚 მიტანა</b>
      ${shippingTable()}
      <p class="pol-note">იმავე დღეს მიტანა მხოლოდ თბილისშია.
      მიტანისა და უკან გამოგზავნის ხარჯს მომხმარებელი ფარავს —
      როგორც შეძენისას, ისე გადაცვლისას.</p>
    </div>

    <h4>რა პირობით</h4>
    <ul class="pol-ul">
      <li>ფეხსაცმელი უნდა იყოს <b>ახალი</b> — მორგება, რა თქმა უნდა, შეიძლება</li>
      <li>შენარჩუნებული უნდა იყოს <b>ორიგინალი ყუთი</b> და იარლიყები</li>
      <li>თან უნდა ახლდეს <b>შეკვეთის ნომერი</b></li>
    </ul>

    <h4>თუ ჩვენი შეცდომაა</h4>
    <p>თუ არასწორი ზომა, სხვა მოდელი ან დაზიანებული ნივთი მოგივიდა —
    დაგვიკავშირდი და <b>დამატებითი ხარჯის გარეშე</b> მოვაგვარებთ.</p>

    <h4>როგორ დავიწყოთ</h4>
    <p>დაგვირეკე ან მოგვწერე და გვითხარი შეკვეთის ნომერი — დანარჩენს ჩვენ მოვაგვარებთ.</p>
    ${contactRows()}
  </div>`);
}

// ---------- გაშვება ----------
document.getElementById("cartBtn").onclick = openCart;
document.getElementById("myOrdersBtn").onclick = openMyOrders;
document.getElementById("linkContact").onclick = e => { e.preventDefault(); openContact(); };
document.getElementById("linkPolicy").onclick  = e => { e.preventDefault(); openPolicy(); };
document.getElementById("footerInfo").innerHTML =
  `<b>${esc(SHOP.name)}</b> · ${esc(SHOP.tagline)}`
  + (SHOP.phone ? ` · 📞 ${esc(SHOP.phone)}` : "")
  ;
paintSocial();

wireFilters();
wireSheet();
wireViewSwitch();
paintCartCount();
paintFilterCount();
load();
showAdminLinkIfOwner();
