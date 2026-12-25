// ===== ადმინის პანელი =====

const MAX_PHOTOS = 6;
const ORDER_STATUS = ["ახალი", "დადასტურებული", "გაგზავნილი", "დასრულებული", "გაუქმებული"];
// ამ სტატუსებზე ითვლება, რომ ნივთი გაიყიდა — მარაგი უნდა შემცირდეს
const SOLD_STATUS = ["დადასტურებული", "გაგზავნილი", "დასრულებული"];
let TAB = "products";

// ---------- გაშვება ----------
(async function init() {
  if (!CONFIGURED) {
    document.getElementById("banner").innerHTML = notConfiguredBanner();
    return;
  }
  const { data } = await sb.auth.getSession();
  if (data.session) showPanel(); else showLogin();
})();

function showLogin() {
  document.getElementById("loginBox").hidden = false;
  document.getElementById("panel").hidden = true;
  document.getElementById("logoutBtn").hidden = true;
}
function showPanel() {
  document.getElementById("loginBox").hidden = true;
  document.getElementById("panel").hidden = false;
  document.getElementById("logoutBtn").hidden = false;
  paintTab();
}

document.getElementById("loginBtn").onclick = async () => {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("pass").value;
  const msg = document.getElementById("loginMsg");
  msg.innerHTML = "";
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) { msg.innerHTML = `<div class="msg err">${esc(error.message)}</div>`; return; }
  showPanel();
};
document.getElementById("pass").addEventListener("keydown", e => {
  if (e.key === "Enter") document.getElementById("loginBtn").click();
});
document.getElementById("logoutBtn").onclick = async () => {
  await sb.auth.signOut();
  location.reload();
};

document.querySelectorAll(".tab").forEach(t => t.onclick = () => {
  document.querySelectorAll(".tab").forEach(x => x.classList.remove("on"));
  t.classList.add("on");
  TAB = t.dataset.tab;
  paintTab();
});

function paintTab() {
  if (TAB === "products") listProducts();
  if (TAB === "new") productForm(null);
  if (TAB === "orders") listOrders();
}

// ---------- პროდუქტების სია ----------
async function listProducts() {
  const body = document.getElementById("tabBody");
  body.innerHTML = `<div class="note">იტვირთება…</div>`;
  const { data, error } = await sb.from("products").select("*")
    .order("sort_order", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) { body.innerHTML = `<div class="msg err">${esc(error.message)}</div>`; return; }
  if (!data.length) {
    body.innerHTML = `<div class="empty"><div class="big">👟</div>ჯერ პროდუქტი არ გაქვს დამატებული.<br><br>
      <button class="btn" onclick="document.querySelector('[data-tab=new]').click()">➕ პირველი პროდუქტის დამატება</button></div>`;
    return;
  }
  body.innerHTML = `
  <div class="disc-bar">
    <label class="disc-all"><input type="checkbox" id="dSelAll"> ყველას მონიშვნა</label>
    <span class="note" id="dCount">0 მონიშნული</span>
    <span class="spacer"></span>
    <select id="dType" class="sort">
      <option value="percent">პროცენტით (%)</option>
      <option value="amount">თანხით (${SHOP.currency})</option>
    </select>
    <input type="number" id="dVal" class="search" min="0" step="0.01" placeholder="მაგ: 10" style="max-width:120px">
    <button class="btn sm" id="dApply">ფასდაკლების დადება</button>
    <button class="btn ghost sm" id="dClear">მოხსნა</button>
  </div>
  <div class="find-bar">
    <input type="search" id="fQ" class="search" placeholder="🔎 კოდი, დასახელება ან სტილი — მაგ: 104">
    <select id="fColor" class="sort">
      <option value="">ყველა ფერი</option>
      ${[...new Set(data.flatMap(p => p.colors || []))].sort()
        .map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
    </select>
    <button class="btn ghost sm" id="fClear">გასუფთავება</button>
    <span class="note" id="fCount"></span>
  </div>
  <table class="list-table">
    <thead><tr>
      <th></th><th title="კატალოგში რიგითობა">რიგი</th><th></th><th>პროდუქტი</th><th>ფერი</th>
      <th>ზომები და მარაგი</th><th>ფოტო</th><th>სულ</th><th></th>
    </tr></thead>
    <tbody>${data.map((p, pIx) => {
      const cols = (p.colors || []).length ? p.colors : [null];
      const n = cols.length;
      const first = photosOf(p, cols[0]);
      const head = `
        <td rowspan="${n}" class="tcell-img">${first.length
          ? `<img src="${esc(photoUrl(first[0]))}" alt="${esc(p.name)}">`
          : `<span class="noimg">👟</span>`}</td>
        <td rowspan="${n}" class="tcell-name">
          <b>${esc(p.name)}</b>
          <div class="note">${esc(p.style || "")} ·
            ${hasDiscount(p)
              ? `<s>${money(p.price)}</s> <b style="color:var(--violet)">${money(finalPrice(p))}</b>
                 <span class="code-tag">${esc(discountBadge(p))}</span>`
              : money(p.price)}
          </div>
        </td>`;
      const pick = `<td rowspan="${n}" class="tcell-pick">
          <input type="checkbox" class="dsel" value="${esc(p.id)}"></td>`;
      const tail = `
        <td rowspan="${n}">${hasStockData(p)
            ? (totalStock(p) > 0
                ? `<b>${totalStock(p)}</b> ცალი`
                : `<span style="color:#B3261E">ამოიწურა</span>`)
            : `<span style="color:var(--warn)">ჩასაწერია</span>`}</td>
        <td rowspan="${n}" class="tcell-act">
          <button class="btn ghost sm" data-edit="${esc(p.id)}">რედაქტირება</button>
          <button class="btn danger sm" data-del="${esc(p.id)}">წაშლა</button>
        </td>`;
      const move = `
        <td rowspan="${n}" class="tcell-move">
          <span class="grip" title="ჩაავლე და გადაიტანე სადაც გინდა">⠿</span>
          <button class="mv" data-top="${esc(p.id)}" title="პირველზე ამოწევა"
            ${pIx === 0 ? "disabled" : ""}>⤒</button>
          <button class="mv" data-up="${esc(p.id)}" title="ზემოთ"
            ${pIx === 0 ? "disabled" : ""}>↑</button>
          <button class="mv" data-down="${esc(p.id)}" title="ქვემოთ"
            ${pIx === data.length - 1 ? "disabled" : ""}>↓</button>
        </td>`;

      return cols.map((c, ix) => {
        const vs = variantsOf(p).filter(v => v.color === c).sort((a, b) => a.size - b.size);
        const sizesCell = vs.length
          ? vs.map(v => {
              const len = sizeCm(p, v.size);
              return `<span class="sz ${v.qty > 0 ? "" : "zero"}"
                ${len ? `title="უხდება ტერფს ${len} სმ"` : ""}>${v.size}${
                len ? `<u>${len}სმ</u>` : ""}<i>${v.qty}</i></span>`;
            }).join("")
          : (hasStockData(p) ? `<span class="note">—</span>`
                             : `<span class="note">${(p.sizes || []).join(", ") || "—"}</span>`);
        const ph = c ? photoCount(p, c) : (p.photos || []).length;
        const shared = (p.photos || []).length;
        const phCell = ph
          ? `<b>${ph}</b>`
          : (!Object.keys(photosByColor(p)).length && shared
              ? `<span class="note" title="ფოტოები ჯერ ფერებზე არ არის გადანაწილებული — ყველა ერთადაა">${shared} ერთად</span>`
              : `<span class="note" title="ამ ფერს ფოტო არ აქვს">0</span>`);
        return `<tr class="${ix === 0 ? "prow" : ""}" data-pid="${esc(p.id)}"
                 ${ix === 0 ? 'draggable="true"' : ""}>
          ${ix === 0 ? pick + move + head : ""}
          <td class="tcell-color">${c
            ? `<span class="cdot" style="background:${colorHex(c)}"></span>${esc(c)}
               ${codeOf(p, c) ? `<div class="code-tag">${esc(codeOf(p, c))}</div>` : ""}`
            : `<span class="note">—</span>`}</td>
          <td class="tcell-sizes">${sizesCell}</td>
          <td>${phCell}</td>
          ${ix === 0 ? tail : ""}
        </tr>`;
      }).join("");
    }).join("")}</tbody></table>`;

  // --- ძებნა კოდით / ფერით ---
  const fq = body.querySelector("#fQ"), fc = body.querySelector("#fColor"),
        fcount = body.querySelector("#fCount");
  const hay = p => [p.name, p.style, ...Object.values(codesOf(p)), ...(p.colors || [])]
                     .join(" ").toLowerCase();
  function applyFind() {
    const q = (fq.value || "").trim().toLowerCase();
    const col = fc.value;
    let shown = 0;
    data.forEach(p => {
      const ok = (!q || hay(p).includes(q)) &&
                 (!col || (p.colors || []).includes(col));
      if (ok) shown++;
      body.querySelectorAll(`tr[data-pid="${CSS.escape(String(p.id))}"]`)
          .forEach(tr => tr.hidden = !ok);
    });
    fcount.textContent = (q || col)
      ? `ნაჩვენებია ${shown} / ${data.length}`
      : `სულ ${data.length} მოდელი`;
  }
  fq.oninput = applyFind;
  fc.onchange = applyFind;
  body.querySelector("#fClear").onclick = () => { fq.value = ""; fc.value = ""; applyFind(); fq.focus(); };
  applyFind();

  body.querySelectorAll("[data-edit]").forEach(b => b.onclick = () => {
    productForm(data.find(p => String(p.id) === b.dataset.edit));
  });
  body.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
    const p = data.find(x => String(x.id) === b.dataset.del);
    if (!confirm(`წავშალო „${p.name}"?\n\nეს მოქმედება შეუქცევადია.`)) return;
    if ((p.photos || []).length) await sb.storage.from(PHOTO_BUCKET).remove(p.photos);
    const { error } = await sb.from("products").delete().eq("id", p.id);
    if (error) alert("ვერ წაიშალა: " + error.message);
    listProducts();
  });

  // --- კატალოგში რიგითობის შეცვლა ---
  const moveTo = async (id, where) => {
    const list = data.slice();
    const from = list.findIndex(x => String(x.id) === String(id));
    if (from < 0) return;
    const to = where === "top" ? 0 : where === "up" ? from - 1 : from + 1;
    if (to < 0 || to >= list.length) return;
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
    await saveOrder(list, body);
  };
  body.querySelectorAll("[data-up]").forEach(b => b.onclick = () => moveTo(b.dataset.up, "up"));
  body.querySelectorAll("[data-down]").forEach(b => b.onclick = () => moveTo(b.dataset.down, "down"));
  body.querySelectorAll("[data-top]").forEach(b => b.onclick = () => moveTo(b.dataset.top, "top"));

  // --- ფასდაკლება მონიშნულებზე ---
  const sels = () => [...body.querySelectorAll(".dsel")];
  const chosen = () => sels().filter(c => c.checked).map(c => c.value);
  const paintCount = () => {
    const n = chosen().length;
    body.querySelector("#dCount").textContent = n ? `${n} მონიშნული` : "0 მონიშნული";
    body.querySelector("#dSelAll").checked = n > 0 && n === sels().length;
  };
  sels().forEach(c => c.onchange = paintCount);
  body.querySelector("#dSelAll").onchange = e => {
    sels().forEach(c => { c.checked = e.target.checked; });
    paintCount();
  };
  paintCount();

  const applyDiscount = async (type, value) => {
    const ids = chosen();
    if (!ids.length) { alert("ჯერ მონიშნე პროდუქტები, ან დააჭირე „ყველას მონიშვნას“."); return; }
    const names = ids.map(id => data.find(p => String(p.id) === String(id))?.name).filter(Boolean);
    const what = value > 0
      ? `ფასდაკლება ${type === "percent" ? value + "%" : value + " " + SHOP.currency}`
      : "ფასდაკლების მოხსნა";
    if (!confirm(`${what} — ${ids.length} პროდუქტზე:\n\n${names.slice(0, 8).join("\n")}${names.length > 8 ? "\n…" : ""}\n\nგავაგრძელო?`)) return;

    body.querySelectorAll("#dApply, #dClear").forEach(b => b.disabled = true);
    const res = await Promise.all(ids.map(id =>
      sb.from("products")
        .update({ discount_type: value > 0 ? type : null, discount_value: value > 0 ? value : 0 })
        .eq("id", id)));
    const bad = res.find(r => r.error);
    if (bad) alert("ნაწილი ვერ შეინახა: " + bad.error.message);
    listProducts();
  };

  body.querySelector("#dApply").onclick = () => {
    const v = Number(body.querySelector("#dVal").value) || 0;
    if (v <= 0) { alert("ჩაწერე ფასდაკლების ოდენობა (მაგ: 10)."); return; }
    applyDiscount(body.querySelector("#dType").value, v);
  };
  body.querySelector("#dClear").onclick = () => applyDiscount("percent", 0);

  // --- გადათრევით გადალაგება ---
  let dragId = null;
  const rowsOf = pid => [...body.querySelectorAll(`tr[data-pid="${CSS.escape(pid)}"]`)];
  const clearMarks = () => body.querySelectorAll(".drop-above, .drop-below, .row-dragging")
    .forEach(r => r.classList.remove("drop-above", "drop-below", "row-dragging"));

  body.querySelectorAll("tr.prow").forEach(tr => {
    tr.addEventListener("dragstart", e => {
      dragId = tr.dataset.pid;
      rowsOf(dragId).forEach(r => r.classList.add("row-dragging"));
      e.dataTransfer.effectAllowed = "move";
      try { e.dataTransfer.setData("text/plain", dragId); } catch {}
    });
    tr.addEventListener("dragend", () => { clearMarks(); dragId = null; });

    tr.addEventListener("dragover", e => {
      if (!dragId || tr.dataset.pid === dragId) return;
      e.preventDefault();
      const box = tr.getBoundingClientRect();
      const below = (e.clientY - box.top) > box.height / 2;
      body.querySelectorAll(".drop-above, .drop-below")
        .forEach(r => r.classList.remove("drop-above", "drop-below"));
      tr.classList.add(below ? "drop-below" : "drop-above");
    });

    tr.addEventListener("drop", async e => {
      e.preventDefault();
      if (!dragId || tr.dataset.pid === dragId) { clearMarks(); return; }
      const box = tr.getBoundingClientRect();
      const below = (e.clientY - box.top) > box.height / 2;
      const list = data.slice();
      const from = list.findIndex(x => String(x.id) === String(dragId));
      const [item] = list.splice(from, 1);
      let to = list.findIndex(x => String(x.id) === String(tr.dataset.pid));
      if (below) to += 1;
      list.splice(to, 0, item);
      clearMarks(); dragId = null;
      await saveOrder(list, body);
    });
  });
}

// ახალი რიგითობა ბაზაში: პირველს ყველაზე დიდი რიცხვი
async function saveOrder(list, body) {
  body.querySelectorAll(".mv").forEach(b => b.disabled = true);
  const n = list.length;
  const results = await Promise.all(list.map((p, i) =>
    sb.from("products").update({ sort_order: n - i }).eq("id", p.id)));
  const bad = results.find(r => r.error);
  if (bad) alert("რიგითობა ვერ შეინახა: " + bad.error.message);
  listProducts();
}

// ---------- პროდუქტის ფორმა ----------
function productForm(p) {
  const isNew = !p;
  const body = document.getElementById("tabBody");
  let colors = [...((p && p.colors) || [])];

  // ფოტოები ფერების მიხედვით: { "ვარდისფერი": ["a.jpg", ...], ... }
  const photosC = {};
  const stored = photosByColor(p);
  Object.keys(stored).forEach(c => {
    if (Array.isArray(stored[c])) photosC[c] = [...stored[c]];
  });
  // ძველი პროდუქტი: ფოტოები ერთად იყო — დროებით პირველ ფერს მივაწეროთ
  let migratedPhotos = false;
  if (!Object.keys(photosC).length && (p?.photos || []).length && colors.length) {
    photosC[colors[0]] = [...p.photos];
    migratedPhotos = true;
  }
  colors.forEach(c => { if (!photosC[c]) photosC[c] = []; });

  // კოდი (არტიკული) თითო ფერზე + ტერფის სიგრძე თითო ზომაზე
  const codes = { ...codesOf(p) };
  const cm = {};
  Object.entries(sizeCmMap(p)).forEach(([s, v]) => { cm[String(s)] = v; });

  // მარაგი: { "ვარდისფერი": { 20: 3, 22: 1 }, ... }
  const stock = {};
  variantsOf(p).forEach(v => {
    if (!stock[v.color]) stock[v.color] = {};
    stock[v.color][Number(v.size)] = Number(v.qty) || 0;
  });
  colors.forEach(c => { if (!stock[c]) stock[c] = {}; });
  const needsFill = !isNew && !hasStockData(p);

  const stockTotal = () => Object.values(stock)
    .reduce((s, m) => s + Object.values(m).reduce((a, b) => a + (Number(b) || 0), 0), 0);

  body.innerHTML = `
  <div style="max-width:720px;background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:20px;box-shadow:var(--shadow)">
    <h3 style="margin:0 0 16px">${isNew ? "ახალი პროდუქტი" : "რედაქტირება: " + esc(p.name)}</h3>

    <div class="field"><label>დასახელება *</label>
      <input type="text" id="fName" value="${esc(p?.name || "")}" placeholder="მაგ: თეთრი სნიკერსი ვარდისფერი ზოლით"></div>

    <div class="two-col">
      <div class="field"><label>ფასი (${SHOP.currency}) *</label>
        <input type="number" id="fPrice" min="0" step="0.01" value="${p?.price ?? ""}"></div>
      <div class="field"><label>ძველი ფასი (არასავალდებულო)</label>
        <input type="number" id="fOld" min="0" step="0.01" value="${p?.old_price ?? ""}"></div>
    </div>

    <div class="field">
      <label>ფასდაკლება ამ პროდუქტზე</label>
      <div class="two-col">
        <select id="fDiscType">
          <option value="">ფასდაკლების გარეშე</option>
          <option value="percent" ${p?.discount_type === "percent" ? "selected" : ""}>პროცენტით (%)</option>
          <option value="amount"  ${p?.discount_type === "amount"  ? "selected" : ""}>თანხით (${SHOP.currency})</option>
        </select>
        <input type="number" id="fDiscVal" min="0" step="0.01" placeholder="მაგ: 10"
          value="${Number(p?.discount_value) > 0 ? p.discount_value : ""}">
      </div>
      <div class="note" id="discPreview" style="margin-top:6px"></div>
    </div>

    <div class="field"><label>სტილი *</label>
      <select id="fStyle">${STYLES.map(s =>
        `<option ${p?.style === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></div>

    <div class="field"><label>აღწერა</label>
      <textarea id="fDesc" placeholder="მასალა, ძირი, მოვლა, რჩევა ზომაზე…">${esc(p?.description || "")}</textarea></div>

    <div class="filter-group"><h4>ფერები * (მონიშნე რა ფერები გაქვს)</h4>
      <div class="swatches" id="fColors">${
        // სიის ფერები + ის ძველი ფერები, რაც ამ პროდუქტს აქვს, სიაში კი აღარაა
        COLORS.map(c => c.name)
          .concat(colors.filter(c => !COLORS.some(x => x.name === c)))
          .map(name => `<button type="button" class="swatch ${colors.includes(name) ? "on" : ""}"
            data-color="${esc(name)}" title="${esc(name)}"
            style="background:${colorHex(name)};--mark:${markOn(colorHex(name))}"></button>`).join("")
      }</div></div>

    <div class="filter-group">
      <h4>თითო ფერი ცალკე — ფოტოები, ზომები და რაოდენობა *</h4>
      ${needsFill ? `<div class="msg warn">ამ პროდუქტს რაოდენობები ჯერ არ აქვს ჩაწერილი.
        თითო ფერში მონიშნე ზომები და ჩაწერე, რამდენი ცალია.</div>` : ""}
      ${migratedPhotos ? `<div class="msg warn">ამ პროდუქტის ფოტოები ჯერ ერთად იყო —
        დროებით პირველ ფერს მივაწერე. გადაანაწილე ფერების მიხედვით და შეინახე.</div>` : ""}
      <div id="stockBox"></div>
    </div>

    <div class="filter-group">
      <h4>📏 ტერფის სიგრძე — არასავალდებულო</h4>
      <div class="note" style="margin-bottom:8px">
        ჩაწერე <b>ტერფის სიგრძე</b> სანტიმეტრებში — ანუ რა ზომის ტერფს უხდება ეს ნომერი
        (მომწოდებლის ცხრილში: „длина стопы" / „foot length"). ერთნაირია ყველა ფერზე.<br>
        თუ მომწოდებელი <b>შიდა სიგრძეს</b> („стелька" / „insole") გაძლევს, გამოაკელი 0.5–1 სმ
        და ტერფის სიგრძე ჩაწერე.
      </div>
      <div id="cmBox"></div>
    </div>

    <div id="saveMsg"></div>
    <div style="display:flex;gap:10px">
      <button class="btn" id="saveBtn">${isNew ? "დამატება" : "შენახვა"}</button>
      <button class="btn ghost" onclick="document.querySelector('[data-tab=products]').click()">გაუქმება</button>
    </div>
  </div>`;

  // --- ფასდაკლების გადახედვა ---
  function paintDiscount() {
    const el = body.querySelector("#discPreview");
    const base = Number(body.querySelector("#fPrice").value) || 0;
    const t = body.querySelector("#fDiscType").value;
    const v = Number(body.querySelector("#fDiscVal").value) || 0;
    if (!t || v <= 0 || base <= 0) { el.textContent = ""; return; }
    const fake = { price: base, discount_type: t, discount_value: v };
    el.innerHTML = `მყიდველი დაინახავს: <s>${money(base)}</s>
      <b style="color:var(--violet)">${money(finalPrice(fake))}</b>`;
  }
  ["#fPrice", "#fDiscType", "#fDiscVal"].forEach(sel => {
    const el = body.querySelector(sel);
    el.addEventListener("input", paintDiscount);
    el.addEventListener("change", paintDiscount);
  });
  paintDiscount();

  // --- ფერები ---
  body.querySelectorAll("[data-color]").forEach(b => b.onclick = () => {
    const v = b.dataset.color;
    const i = colors.indexOf(v);
    if (i >= 0) {
      const filled = Object.keys(stock[v] || {}).length;
      if (filled && !confirm(`„${v}"-ის ყველა ზომა და რაოდენობა წაიშლება. გავაგრძელო?`)) return;
      colors.splice(i, 1);
      delete stock[v];
    } else {
      colors.push(v);
      if (!stock[v]) stock[v] = {};
    }
    b.classList.toggle("on");
    paintStock();
  });

  // --- მარაგი: თითო ფერში ზომა + რაოდენობა ---
  function paintStock() {
    const box = body.querySelector("#stockBox");
    if (!colors.length) {
      box.innerHTML = `<div class="note">ჯერ ზემოთ მონიშნე ფერები.</div>`;
      return;
    }
    box.innerHTML = colors.map(c => {
      const rows = Object.keys(stock[c] || {}).map(Number).sort((a, b) => a - b);
      const sum = rows.reduce((s, z) => s + (Number(stock[c][z]) || 0), 0);
      const ph = photosC[c] || [];
      return `<div class="stock-color">
        <div class="stock-head">
          <span class="dot" style="background:${colorHex(c)}"></span>
          <b>${esc(c)}</b>
          <span class="sum">${ph.length} ფოტო · სულ ${sum} ცალი</span>
        </div>

        <div class="code-row">
          <label>კოდი:</label>
          <input type="text" value="${esc(codes[c] || "")}" data-code="${esc(c)}"
            placeholder="მომწოდებლის არტიკული, მაგ: PS-1234-PK">
        </div>

        <div class="note" style="margin-bottom:6px">ფოტოები ამ ფერზე (${ph.length}/${MAX_PHOTOS}) —
          პირველი ჩანს კატალოგში:</div>
        <div class="drop" data-drop="${esc(c)}">
          📷 ჩააგდე ფოტოები აქ ან
          <button type="button" class="linkbtn" data-pick="${esc(c)}">აირჩიე ფაილები</button>
          <input type="file" accept="image/*" multiple hidden data-file="${esc(c)}">
        </div>
        ${ph.length ? `<div class="photo-list" data-plist="${esc(c)}">${ph.map((path, i) => `
          <div class="photo-item" draggable="true" data-drag="${esc(c)}|${i}">
            <img src="${esc(photoUrl(path))}" alt="" draggable="false">
            <button type="button" class="rm" data-rmph="${esc(c)}|${i}" title="წაშლა">✕</button>
            ${i === 0 ? `<span class="main-tag">მთავარი</span>` : ""}
            <div style="display:flex;gap:4px;justify-content:center;margin-top:4px">
              <button type="button" class="btn ghost sm" data-mvph="${esc(c)}|${i}|-1" ${i === 0 ? "disabled" : ""}>←</button>
              <button type="button" class="btn ghost sm" data-mvph="${esc(c)}|${i}|1" ${i === ph.length - 1 ? "disabled" : ""}>→</button>
            </div>
          </div>`).join("")}</div>` : ""}
        <div data-upmsg="${esc(c)}"></div>

        <div class="note" style="margin-top:12px">დააჭირე ზომას დასამატებლად:</div>
        <div class="chips" style="margin-top:6px">
          ${SIZES.map(s => `<button type="button" class="chip ${rows.includes(s) ? "on" : ""}"
             data-add="${esc(c)}|${s}">${s}</button>`).join("")}
        </div>
        ${rows.length ? `<div class="stock-rows">${rows.map(s => `
          <div class="stock-row">
            <span>ზომა <b>${s}</b></span>
            <input type="number" min="0" max="999" value="${Number(stock[c][s]) || 0}" data-qty="${esc(c)}|${s}">
            <span>ცალი</span>
            <button type="button" class="rmrow" data-rm-row="${esc(c)}|${s}" title="წაშლა">✕</button>
          </div>`).join("")}</div>` : `<div class="note" style="margin-top:8px">ზომა ჯერ არ არის არჩეული</div>`}
      </div>`;
    }).join("");

    // --- ფოტოების ღილაკები თითო ფერზე ---
    box.querySelectorAll("[data-pick]").forEach(b => b.onclick = () =>
      box.querySelector(`[data-file="${CSS.escape(b.dataset.pick)}"]`).click());

    box.querySelectorAll("[data-file]").forEach(inp => inp.onchange = () => {
      const c = inp.dataset.file;
      handleFiles(c, inp.files);
      inp.value = "";
    });

    box.querySelectorAll("[data-drop]").forEach(drop => {
      ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => {
        e.preventDefault(); drop.classList.add("hot");
      }));
      ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => {
        e.preventDefault(); drop.classList.remove("hot");
      }));
      drop.addEventListener("drop", e => handleFiles(drop.dataset.drop, e.dataTransfer.files));
    });

    box.querySelectorAll("[data-rmph]").forEach(b => b.onclick = async () => {
      const [c, ix] = b.dataset.rmph.split("|");
      if (!confirm("წავშალო ეს ფოტო?")) return;
      const path = photosC[c].splice(Number(ix), 1)[0];
      paintStock();
      await sb.storage.from(PHOTO_BUCKET).remove([path]);
    });

    box.querySelectorAll("[data-mvph]").forEach(b => b.onclick = () => {
      const [c, ix, d] = b.dataset.mvph.split("|");
      const arr = photosC[c], from = Number(ix), to = from + Number(d);
      if (to < 0 || to >= arr.length) return;
      [arr[from], arr[to]] = [arr[to], arr[from]];
      paintStock();
    });

    // --- ფოტოების გადათრევით გადალაგება (კომპიუტერზე) ---
    let dragFrom = null;
    box.querySelectorAll("[data-drag]").forEach(el => {
      el.addEventListener("dragstart", e => {
        dragFrom = el.dataset.drag;
        el.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        try { e.dataTransfer.setData("text/plain", dragFrom); } catch {}
      });
      el.addEventListener("dragend", () => {
        el.classList.remove("dragging");
        box.querySelectorAll(".drop-here").forEach(x => x.classList.remove("drop-here"));
        dragFrom = null;
      });
      el.addEventListener("dragover", e => {
        if (!dragFrom || dragFrom.split("|")[0] !== el.dataset.drag.split("|")[0]) return;
        e.preventDefault();
        el.classList.add("drop-here");
      });
      el.addEventListener("dragleave", () => el.classList.remove("drop-here"));
      el.addEventListener("drop", e => {
        e.preventDefault();
        if (!dragFrom) return;
        const [cFrom, iFrom] = dragFrom.split("|");
        const [cTo, iTo] = el.dataset.drag.split("|");
        if (cFrom !== cTo) return;                       // მხოლოდ ერთი ფერის შიგნით
        const arr = photosC[cFrom];
        const [moved] = arr.splice(Number(iFrom), 1);
        arr.splice(Number(iTo), 0, moved);
        dragFrom = null;
        paintStock();
      });
    });

    box.querySelectorAll("[data-add]").forEach(b => b.onclick = () => {
      const [c, s] = b.dataset.add.split("|");
      if (stock[c] && stock[c][s] !== undefined) delete stock[c][s];
      else { stock[c] = stock[c] || {}; stock[c][s] = 1; }
      paintStock();
    });
    box.querySelectorAll("[data-rm-row]").forEach(b => b.onclick = () => {
      const [c, s] = b.dataset["rmRow"].split("|");
      delete stock[c][s];
      paintStock();
    });
    box.querySelectorAll("[data-qty]").forEach(inp => {
      inp.onchange = () => {
        const [c, s] = inp.dataset.qty.split("|");
        stock[c][s] = Math.max(0, Math.min(999, Number(inp.value) || 0));
        paintStock();
      };
    });
    box.querySelectorAll("[data-code]").forEach(inp => {
      inp.oninput = () => { codes[inp.dataset.code] = inp.value; };
    });

    paintCm();
  }

  // --- ტერფის სიგრძე: ზომები თვითონ აიკრიფება ფერების ბლოკებიდან ---
  function paintCm() {
    const el = body.querySelector("#cmBox");
    if (!el) return;
    const all = [...new Set(colors.flatMap(c => Object.keys(stock[c] || {})).map(Number))]
      .filter(Number.isFinite).sort((a, b) => a - b);
    if (!all.length) {
      el.innerHTML = `<div class="note">ჯერ ზემოთ ჩაწერე ზომები — მერე აქ გამოჩნდება.</div>`;
      return;
    }
    el.innerHTML = `<div class="cm-rows">${all.map(s => `
      <div class="cm-row">
        <span>ზომა <b>${s}</b></span>
        <input type="number" min="5" max="40" step="0.1" placeholder="—"
          value="${cm[String(s)] ?? ""}" data-cm="${s}">
        <span>სმ</span>
      </div>`).join("")}</div>
      <div class="note" style="margin-top:8px">
        ${all.filter(s => Number(cm[String(s)]) > 0).length
          ? `შევსებულია ${all.filter(s => Number(cm[String(s)]) > 0).length}/${all.length} —
             მყიდველს დაუწერს: ზომა ${all.find(s => Number(cm[String(s)]) > 0)} →
             უხდება ტერფს ${footText(Number(cm[String(all.find(s => Number(cm[String(s)]) > 0))]))}`
          : "თუ ცარიელს დატოვებ, მყიდველს სიგრძე არ გამოუჩნდება."}
      </div>`;

    el.querySelectorAll("[data-cm]").forEach(inp => {
      inp.onchange = () => {
        const s = inp.dataset.cm;
        const v = Number(inp.value);
        if (v > 0) cm[s] = Math.round(v * 10) / 10; else delete cm[s];
        paintCm();
      };
    });
  }
  paintStock();

  // --- ფოტოების ატვირთვა კონკრეტულ ფერზე ---
  async function handleFiles(color, fileList) {
    const files = [...fileList].filter(f => f.type.startsWith("image/"));
    if (!files.length) return;
    const show = html => {
      const el = body.querySelector(`[data-upmsg="${CSS.escape(color)}"]`);
      if (el) el.innerHTML = html;
    };
    photosC[color] = photosC[color] || [];
    if (photosC[color].length + files.length > MAX_PHOTOS) {
      show(`<div class="msg err">ერთ ფერზე მაქსიმუმ ${MAX_PHOTOS} ფოტოა.
        „${esc(color)}"-ს უკვე აქვს ${photosC[color].length}.</div>`);
      return;
    }
    for (let i = 0; i < files.length; i++) {
      // ჯერ მოჭრა, მერე ატვირთვა
      const cropped = await cropPhoto(files[i], i + 1, files.length);
      if (!cropped) { show(`<div class="msg warn">ატვირთვა შეჩერდა</div>`); return; }
      show(`<div class="msg">ვტვირთავ ${i + 1}/${files.length}…</div>`);
      try {
        const blob = await shrink(cropped);
        const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
        const { error } = await sb.storage.from(PHOTO_BUCKET)
          .upload(name, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (error) throw error;
        photosC[color].push(name);
        paintStock();
      } catch (err) {
        show(`<div class="msg err">ფოტო ვერ აიტვირთა: ${esc(err.message || err)}</div>`);
        return;
      }
    }
    paintStock();
    show(`<div class="msg good">ფოტოები აიტვირთა ✓</div>`);
  }

  // --- შენახვა ---
  body.querySelector("#saveBtn").onclick = async () => {
    const msg = body.querySelector("#saveMsg");
    const name = body.querySelector("#fName").value.trim();
    const price = Number(body.querySelector("#fPrice").value);
    const oldPrice = body.querySelector("#fOld").value.trim();

    // მარაგიდან ავაწყოთ ვარიანტები
    const variants = [];
    colors.forEach(c => Object.keys(stock[c] || {}).forEach(s => {
      variants.push({ color: c, size: Number(s), qty: Number(stock[c][s]) || 0 });
    }));
    const allSizes = [...new Set(variants.map(v => v.size))].sort((a, b) => a - b);

    const problems = [];
    if (!name) problems.push("დასახელება");
    if (!price || price <= 0) problems.push("ფასი");
    if (!colors.length) problems.push("ფერები");
    if (!variants.length) problems.push("მარაგი (ზომა და რაოდენობა)");
    if (problems.length) {
      msg.innerHTML = `<div class="msg err">შეავსე: ${problems.join(", ")}</div>`; return;
    }
    const emptyColors = colors.filter(c => !Object.keys(stock[c] || {}).length);
    if (emptyColors.length) {
      msg.innerHTML = `<div class="msg err">ამ ფერებს ზომა არ აქვს: ${esc(emptyColors.join(", "))}.
        ან ჩაწერე ზომები, ან მოხსენი მონიშვნა.</div>`; return;
    }
    // ფოტოები: თითო ფერის თავისი + საერთო სია (კატალოგისთვის)
    const byColor = {};
    colors.forEach(c => { if ((photosC[c] || []).length) byColor[c] = photosC[c]; });
    const flatPhotos = colors.flatMap(c => photosC[c] || []);
    if (!flatPhotos.length && !confirm("ფოტო არ არის ატვირთული. მაინც შევინახო?")) return;

    const row = {
      name,
      description: body.querySelector("#fDesc").value.trim(),
      price,
      old_price: oldPrice ? Number(oldPrice) : null,
      style: body.querySelector("#fStyle").value,
      sizes: allSizes,
      colors,
      variants,
      photos: flatPhotos,
      photos_by_color: byColor,
      discount_type: body.querySelector("#fDiscType").value || null,
      discount_value: Number(body.querySelector("#fDiscVal").value) || 0,
      codes: Object.fromEntries(colors
        .map(c => [c, String(codes[c] || "").trim()])
        .filter(([, v]) => v)),
      size_cm: Object.fromEntries(allSizes
        .map(s => [String(s), Number(cm[String(s)])])
        .filter(([, v]) => Number.isFinite(v) && v > 0)),
      in_stock: variants.some(v => v.qty > 0),
    };

    const btn = body.querySelector("#saveBtn");
    btn.disabled = true; btn.textContent = "ინახება…";
    const { error } = isNew
      ? await sb.from("products").insert(row)
      : await sb.from("products").update(row).eq("id", p.id);
    btn.disabled = false; btn.textContent = isNew ? "დამატება" : "შენახვა";

    if (error) { msg.innerHTML = `<div class="msg err">${esc(error.message)}</div>`; return; }
    document.querySelector("[data-tab=products]").click();
  };
}

// ---------- შეკვეთები ----------
async function listOrders() {
  const body = document.getElementById("tabBody");
  body.innerHTML = `<div class="note">იტვირთება…</div>`;
  const { data, error } = await sb.from("orders").select("*").order("created_at", { ascending: false });
  if (error) { body.innerHTML = `<div class="msg err">${esc(error.message)}</div>`; return; }
  if (!data.length) {
    body.innerHTML = `<div class="empty"><div class="big">📦</div>შეკვეთა ჯერ არ მოსულა.</div>`;
    return;
  }
  const fresh = data.filter(o => o.status === "ახალი").length;
  body.innerHTML = `
    ${fresh ? `<div class="msg good">ახალი შეკვეთა: <b>${fresh}</b></div>` : ""}
    <div class="table-wrap"><table>
    <thead><tr><th>#</th><th>თარიღი</th><th>მყიდველი</th><th>ტელეფონი</th>
      <th>მისამართი</th><th>პროდუქტი</th><th>ჯამი</th><th>სტატუსი</th><th>მარაგი</th></tr></thead>
    <tbody>${data.map(o => `<tr>
      <td>${o.id}</td>
      <td>${fmtDate(o.created_at)}</td>
      <td>${esc(o.customer_name)}</td>
      <td><a href="tel:${esc(String(o.phone).replace(/\s/g, ""))}">${esc(o.phone)}</a></td>
      <td style="white-space:normal;max-width:200px">${esc(o.address || "")}${o.note ? `<br><span class="note">💬 ${esc(o.note)}</span>` : ""}</td>
      <td style="white-space:normal;max-width:280px">${(o.items || []).map(i =>
          `${esc(i.name)} <span class="note">(${i.size ? "ზომა " + esc(i.size) : ""}${i.color ? ", " + esc(i.color) : ""}) × ${i.qty}</span>`
          + ((i.sku || i.code) ? `<div class="code-tag">${esc(i.sku || i.code)}</div>` : "")
        ).join("<br>")}</td>
      <td><b>${money(o.total)}</b></td>
      <td><select data-st="${o.id}" class="sort" style="padding:5px 8px">
        ${ORDER_STATUS.map(s => `<option ${o.status === s ? "selected" : ""}>${esc(s)}</option>`).join("")}
      </select></td>
      <td>${o.stock_applied
            ? `<span style="color:var(--ok)" title="ამ შეკვეთაზე მარაგი ჩამოჭრილია">✓ ჩამოჭრილია</span>`
            : `<span class="note">—</span>`}</td></tr>`).join("")}</tbody></table></div>`;

  body.querySelectorAll("[data-st]").forEach(sel => sel.onchange = async () => {
    const o = data.find(x => String(x.id) === String(sel.dataset.st));
    const next = sel.value;
    const applied = o.stock_applied === true;
    const shouldApply = SOLD_STATUS.includes(next);

    // -1 = ჩამოჭრა, +1 = მარაგში დაბრუნება, 0 = მარაგს არაფერი
    const sign = (shouldApply && !applied) ? -1 : (!shouldApply && applied) ? 1 : 0;

    if (sign !== 0) {
      const lines = (o.items || []).map(i =>
        `• ${i.sku || i.code || i.name}${i.color ? " · " + i.color : ""}${i.size ? " · ზომა " + i.size : ""} — ${i.qty} ცალი`
      ).join("\n");
      const q = sign === -1
        ? `მარაგიდან ჩამოიჭრება:\n\n${lines}\n\nგავაგრძელო?`
        : `მარაგში დაბრუნდება:\n\n${lines}\n\nგავაგრძელო?`;
      if (!confirm(q)) { sel.value = o.status; return; }
    }

    sel.disabled = true;
    const warnings = sign !== 0 ? await applyStock(o, sign) : [];
    const { error } = await sb.from("orders")
      .update({ status: next, stock_applied: sign === -1 ? true : sign === 1 ? false : applied })
      .eq("id", o.id);
    if (error) alert("სტატუსი ვერ შეიცვალა: " + error.message);
    else if (warnings.length) alert("ყურადღება:\n\n" + warnings.join("\n"));
    listOrders();
  });
}

// მარაგის შეცვლა შეკვეთის მიხედვით: sign -1 ჩამოჭრა, +1 დაბრუნება
async function applyStock(order, sign) {
  const warnings = [];
  const byProduct = {};
  (order.items || []).forEach(i => {
    if (!i || !i.id) return;
    (byProduct[i.id] = byProduct[i.id] || []).push(i);
  });

  for (const [pid, items] of Object.entries(byProduct)) {
    const { data: rows, error } = await sb.from("products")
      .select("id,name,variants").eq("id", pid).limit(1);
    if (error || !rows || !rows.length) {
      warnings.push(`პროდუქტი ვეღარ ვიპოვე (შესაძლოა წაშლილია) — მარაგი ხელით შეამოწმე.`);
      continue;
    }
    const p = rows[0];
    const variants = (p.variants || []).map(v => ({ ...v }));

    items.forEach(i => {
      const v = variants.find(v => v.color === i.color && Number(v.size) === Number(i.size));
      if (!v) {
        warnings.push(`„${p.name}" — ${i.color} ზომა ${i.size} მარაგში არ არის აღწერილი, ვერ შევცვალე.`);
        return;
      }
      const before = Number(v.qty) || 0;
      const want = before + sign * (Number(i.qty) || 0);
      v.qty = Math.max(0, want);
      if (want < 0) {
        warnings.push(`„${p.name}" — ${i.color} ზომა ${i.size}: მარაგში ${before} იყო, შეკვეთაში ${i.qty}. ნულზე დავაყენე.`);
      }
    });

    const { error: upErr } = await sb.from("products")
      .update({ variants, in_stock: variants.some(v => (Number(v.qty) || 0) > 0) })
      .eq("id", pid);
    if (upErr) warnings.push(`„${p.name}" — მარაგი ვერ შევინახე: ${upErr.message}`);
  }
  return warnings;
}

// ---------- ფოტოს მოჭრა ატვირთვამდე ----------
// აბრუნებს Blob-ს (მოჭრილს ან თავდაპირველს), ან null თუ გააუქმა
function cropPhoto(file, nth, total) {
  return new Promise(resolve => {
    // თუ ბიბლიოთეკა ვერ ჩაიტვირთა, უბრალოდ ვტვირთავთ მოჭრის გარეშე
    if (typeof Cropper === "undefined") return resolve(file);

    const url = URL.createObjectURL(file);
    const root = document.getElementById("modals");
    root.innerHTML = `<div class="modal"><div class="modal-box narrow"><div class="modal-pad">
      <h3>ფოტოს მოჭრა ${total > 1 ? `(${nth}/${total})` : ""}</h3>
      <div class="note" style="margin-bottom:10px">
        გადაათრიე ჩარჩო ან ფოტო, კუთხეებით შეცვალე ზომა.
        კატალოგში კვადრატი ყველაზე კარგად ჩანს.
      </div>
      <div class="crop-wrap"><img id="cropImg" alt=""></div>
      <div class="crop-tools">
        <button class="btn ghost sm" data-ar="1" id="arSquare">⬜ კვადრატი</button>
        <button class="btn ghost sm" data-ar="free">↔️ თავისუფალი</button>
        <button class="btn ghost sm" data-rot="-90">↺</button>
        <button class="btn ghost sm" data-rot="90">↻</button>
        <button class="btn ghost sm" data-reset="1">საწყისი</button>
      </div>
      <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">
        <button class="btn" id="cropOk">✂️ მოჭრა და ატვირთვა</button>
        <button class="btn ghost" id="cropSkip">მოჭრის გარეშე</button>
        <button class="btn ghost" id="cropCancel">გაუქმება</button>
      </div>
    </div></div></div>`;
    document.body.style.overflow = "hidden";

    const img = root.querySelector("#cropImg");
    let cropper = null;
    const done = value => {
      try { cropper && cropper.destroy(); } catch {}
      URL.revokeObjectURL(url);
      root.innerHTML = "";
      document.body.style.overflow = "";
      resolve(value);
    };

    img.onload = () => {
      cropper = new Cropper(img, {
        aspectRatio: 1, viewMode: 1, autoCropArea: 1,
        dragMode: "move", background: false, responsive: true,
      });
      root.querySelector("#arSquare").classList.add("on");
    };
    img.src = url;

    root.querySelectorAll("[data-ar]").forEach(b => b.onclick = () => {
      root.querySelectorAll("[data-ar]").forEach(x => x.classList.remove("on"));
      b.classList.add("on");
      cropper?.setAspectRatio(b.dataset.ar === "free" ? NaN : 1);
    });
    root.querySelectorAll("[data-rot]").forEach(b => b.onclick = () => cropper?.rotate(Number(b.dataset.rot)));
    root.querySelector("[data-reset]").onclick = () => cropper?.reset();

    root.querySelector("#cropOk").onclick = () => {
      if (!cropper) return done(file);
      const canvas = cropper.getCroppedCanvas({
        maxWidth: 1600, maxHeight: 1600,
        fillColor: "#fff", imageSmoothingQuality: "high",
      });
      if (!canvas) return done(file);
      canvas.toBlob(b => done(b || file), "image/jpeg", 0.9);
    };
    root.querySelector("#cropSkip").onclick = () => done(file);
    root.querySelector("#cropCancel").onclick = () => done(null);
  });
}

// ---------- ფოტოს შემცირება (ატვირთვამდე) ----------
function shrink(file, max = 1400, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width: w, height: h } = img;
      if (w > max || h > max) {
        const k = max / Math.max(w, h);
        w = Math.round(w * k); h = Math.round(h * k);
      }
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(img.src);
      c.toBlob(b => b ? resolve(b) : reject(new Error("გადაკეთება ვერ მოხერხდა")), "image/jpeg", quality);
    };
    img.onerror = () => reject(new Error("ფაილი არ იკითხება"));
    img.src = URL.createObjectURL(file);
  });
}
