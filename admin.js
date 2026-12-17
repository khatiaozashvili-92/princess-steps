// ===== ადმინის პანელი =====

const MAX_PHOTOS = 6;
const ORDER_STATUS = ["ახალი", "დადასტურებული", "გაგზავნილი", "დასრულებული", "გაუქმებული"];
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
  const { data, error } = await sb.from("products").select("*").order("created_at", { ascending: false });
  if (error) { body.innerHTML = `<div class="msg err">${esc(error.message)}</div>`; return; }
  if (!data.length) {
    body.innerHTML = `<div class="empty"><div class="big">👟</div>ჯერ პროდუქტი არ გაქვს დამატებული.<br><br>
      <button class="btn" onclick="document.querySelector('[data-tab=new]').click()">➕ პირველი პროდუქტის დამატება</button></div>`;
    return;
  }
  body.innerHTML = `<div class="table-wrap"><table>
    <thead><tr>
      <th>ფოტო</th><th>დასახელება</th><th>ფასი</th><th>სტილი</th>
      <th>ზომები</th><th>ფერები</th><th>ფოტო</th><th>მარაგი</th><th></th>
    </tr></thead>
    <tbody>${data.map(p => `<tr>
      <td>${(p.photos || []).length
            ? `<img src="${esc(photoUrl(p.photos[0]))}" style="width:46px;height:46px;object-fit:cover;border-radius:8px">`
            : "👟"}</td>
      <td style="white-space:normal;max-width:220px">${esc(p.name)}</td>
      <td>${money(p.price)}</td>
      <td>${esc(p.style || "")}</td>
      <td>${(p.sizes || []).join(", ")}</td>
      <td>${(p.colors || []).join(", ")}</td>
      <td>${(p.photos || []).length}</td>
      <td>${hasStockData(p)
            ? (totalStock(p) > 0
                ? `<b>${totalStock(p)}</b> ცალი`
                : `<span style="color:#B3261E">ამოიწურა</span>`)
            : `<span style="color:var(--warn)">ჩასაწერია</span>`}</td>
      <td>
        <button class="btn ghost sm" data-edit="${esc(p.id)}">რედაქტირება</button>
        <button class="btn danger sm" data-del="${esc(p.id)}">წაშლა</button>
      </td></tr>`).join("")}</tbody></table></div>`;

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
}

// ---------- პროდუქტის ფორმა ----------
function productForm(p) {
  const isNew = !p;
  const body = document.getElementById("tabBody");
  let photos = [...((p && p.photos) || [])];   // ბაზაში შესანახი გზები
  let colors = [...((p && p.colors) || [])];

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
      <div class="field"><label>ძველი ფასი (ფასდაკლებისთვის)</label>
        <input type="number" id="fOld" min="0" step="0.01" value="${p?.old_price ?? ""}"></div>
    </div>

    <div class="field"><label>სტილი *</label>
      <select id="fStyle">${STYLES.map(s =>
        `<option ${p?.style === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></div>

    <div class="field"><label>აღწერა</label>
      <textarea id="fDesc" placeholder="მასალა, ძირი, მოვლა, რჩევა ზომაზე…">${esc(p?.description || "")}</textarea></div>

    <div class="filter-group"><h4>ფერები * (მონიშნე რა ფერები გაქვს)</h4>
      <div class="swatches" id="fColors">${COLORS.map(c =>
        `<button type="button" class="swatch ${colors.includes(c.name) ? "on" : ""}" data-color="${esc(c.name)}"
          title="${esc(c.name)}" style="background:${c.hex};--mark:${markOn(c.hex)}"></button>`).join("")}</div></div>

    <div class="filter-group">
      <h4>მარაგი — ზომა და რაოდენობა თითო ფერში *</h4>
      ${needsFill ? `<div class="msg warn">ამ პროდუქტს რაოდენობები ჯერ არ აქვს ჩაწერილი.
        თითო ფერში მონიშნე ზომები და ჩაწერე, რამდენი ცალია.</div>` : ""}
      <div id="stockBox"></div>
    </div>

    <div class="filter-group">
      <h4>ფოტოები — <span id="photoCount">${photos.length}</span>/${MAX_PHOTOS} (რეკომენდებულია 4–5)</h4>
      <div class="drop" id="drop">
        📷 ჩააგდე ფოტოები აქ ან <button type="button" class="linkbtn" id="pick">აირჩიე ფაილები</button><br>
        <span class="note">პირველი ფოტო მთავარია — ის ჩანს კატალოგში. ისრებით გადაალაგე.</span>
        <input type="file" id="file" accept="image/*" multiple hidden>
      </div>
      <div class="photo-list" id="photoList"></div>
      <div id="upMsg"></div>
    </div>

    <div id="saveMsg"></div>
    <div style="display:flex;gap:10px">
      <button class="btn" id="saveBtn">${isNew ? "დამატება" : "შენახვა"}</button>
      <button class="btn ghost" onclick="document.querySelector('[data-tab=products]').click()">გაუქმება</button>
    </div>
  </div>`;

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
      return `<div class="stock-color">
        <div class="stock-head">
          <span class="dot" style="background:${colorHex(c)}"></span>
          <b>${esc(c)}</b>
          <span class="sum">სულ ${sum} ცალი</span>
        </div>
        <div class="note">დააჭირე ზომას დასამატებლად:</div>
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
  }
  paintStock();

  // --- ფოტოები ---
  function paintPhotos() {
    body.querySelector("#photoCount").textContent = photos.length;
    body.querySelector("#photoList").innerHTML = photos.map((ph, i) => `
      <div class="photo-item">
        <img src="${esc(photoUrl(ph))}" alt="">
        <button type="button" class="rm" data-rm="${i}" title="წაშლა">✕</button>
        ${i === 0 ? `<span class="main-tag">მთავარი</span>` : ""}
        <div style="display:flex;gap:4px;justify-content:center;margin-top:4px">
          <button type="button" class="btn ghost sm" data-mv="${i}|-1" ${i === 0 ? "disabled" : ""}>←</button>
          <button type="button" class="btn ghost sm" data-mv="${i}|1" ${i === photos.length - 1 ? "disabled" : ""}>→</button>
        </div>
      </div>`).join("");

    body.querySelectorAll("[data-rm]").forEach(b => b.onclick = async () => {
      const ix = Number(b.dataset.rm);
      if (!confirm("წავშალო ეს ფოტო?")) return;
      const path = photos[ix];
      photos.splice(ix, 1);
      paintPhotos();
      await sb.storage.from(PHOTO_BUCKET).remove([path]);
    });
    body.querySelectorAll("[data-mv]").forEach(b => b.onclick = () => {
      const [ix, d] = b.dataset.mv.split("|").map(Number);
      const to = ix + d;
      if (to < 0 || to >= photos.length) return;
      [photos[ix], photos[to]] = [photos[to], photos[ix]];
      paintPhotos();
    });
  }
  paintPhotos();

  const fileInput = body.querySelector("#file");
  body.querySelector("#pick").onclick = () => fileInput.click();
  fileInput.onchange = () => { handleFiles(fileInput.files); fileInput.value = ""; };

  const drop = body.querySelector("#drop");
  ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => {
    e.preventDefault(); drop.classList.add("hot");
  }));
  ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => {
    e.preventDefault(); drop.classList.remove("hot");
  }));
  drop.addEventListener("drop", e => handleFiles(e.dataTransfer.files));

  async function handleFiles(fileList) {
    const files = [...fileList].filter(f => f.type.startsWith("image/"));
    const msg = body.querySelector("#upMsg");
    if (!files.length) return;
    if (photos.length + files.length > MAX_PHOTOS) {
      msg.innerHTML = `<div class="msg err">მაქსიმუმ ${MAX_PHOTOS} ფოტოა შესაძლებელი. ახლა გაქვს ${photos.length}.</div>`;
      return;
    }
    for (let i = 0; i < files.length; i++) {
      msg.innerHTML = `<div class="msg">ვტვირთავ ${i + 1}/${files.length}…</div>`;
      try {
        const blob = await shrink(files[i]);
        const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
        const { error } = await sb.storage.from(PHOTO_BUCKET)
          .upload(name, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (error) throw error;
        photos.push(name);
        paintPhotos();
      } catch (err) {
        msg.innerHTML = `<div class="msg err">ფოტო ვერ აიტვირთა: ${esc(err.message || err)}</div>`;
        return;
      }
    }
    msg.innerHTML = `<div class="msg good">ფოტოები აიტვირთა ✓</div>`;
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
    if (!photos.length && !confirm("ფოტო არ არის ატვირთული. მაინც შევინახო?")) return;

    const row = {
      name,
      description: body.querySelector("#fDesc").value.trim(),
      price,
      old_price: oldPrice ? Number(oldPrice) : null,
      style: body.querySelector("#fStyle").value,
      sizes: allSizes,
      colors,
      variants,
      photos,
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
      <th>მისამართი</th><th>პროდუქტი</th><th>ჯამი</th><th>სტატუსი</th></tr></thead>
    <tbody>${data.map(o => `<tr>
      <td>${o.id}</td>
      <td>${fmtDate(o.created_at)}</td>
      <td>${esc(o.customer_name)}</td>
      <td><a href="tel:${esc(String(o.phone).replace(/\s/g, ""))}">${esc(o.phone)}</a></td>
      <td style="white-space:normal;max-width:200px">${esc(o.address || "")}${o.note ? `<br><span class="note">💬 ${esc(o.note)}</span>` : ""}</td>
      <td style="white-space:normal;max-width:260px">${(o.items || []).map(i =>
          `${esc(i.name)} <span class="note">(${i.size ? "ზომა " + esc(i.size) : ""}${i.color ? ", " + esc(i.color) : ""}) × ${i.qty}</span>`
        ).join("<br>")}</td>
      <td><b>${money(o.total)}</b></td>
      <td><select data-st="${o.id}" class="sort" style="padding:5px 8px">
        ${ORDER_STATUS.map(s => `<option ${o.status === s ? "selected" : ""}>${esc(s)}</option>`).join("")}
      </select></td></tr>`).join("")}</tbody></table></div>`;

  body.querySelectorAll("[data-st]").forEach(sel => sel.onchange = async () => {
    const { error } = await sb.from("orders").update({ status: sel.value }).eq("id", sel.dataset.st);
    if (error) alert("ვერ შეიცვალა: " + error.message);
    else listOrders();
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
