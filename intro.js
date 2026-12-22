// ===== ფეიერვერკი შემოსვლისას =====
// სესიაზე ერთხელ: ვიზუალი მაშინვე, ხმა — რბილი, პირველ შეხებაზე
// (ბრაუზერები ხმას ავტომატურად არ უშვებენ).

(function () {
  try {
    if (sessionStorage.getItem("ps_intro")) return;
    sessionStorage.setItem("ps_intro", "1");
  } catch {}

  const PALETTE = ["#F48FB1", "#FFC2A1", "#FBD46D", "#A8E6B8", "#8ED5F5", "#B79CF0", "#7B3FE4"];
  const VOLUME = 0.09;              // ძალიან რბილი
  let cv, ctx, W, H, dpr, parts = [], running = false, started = 0;

  function setup() {
    cv = document.createElement("canvas");
    cv.className = "fx-canvas";
    cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(cv);
    ctx = cv.getContext("2d");
    fit();
    addEventListener("resize", fit);
  }
  function fit() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.floor(innerWidth * dpr);
    cv.height = Math.floor(innerHeight * dpr);
    cv.style.width = innerWidth + "px";
    cv.style.height = innerHeight + "px";
    W = cv.width; H = cv.height;
  }

  function burst(x, y, big) {
    const n = (big ? 54 : 34) + Math.random() * 16;
    const main = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.25;
      const sp = (1.8 + Math.random() * (big ? 3.2 : 2.4)) * dpr;
      parts.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 1,
        fade: 0.012 + Math.random() * 0.01,
        r: (1.4 + Math.random() * 1.9) * dpr,
        color: Math.random() < 0.35
          ? PALETTE[Math.floor(Math.random() * PALETTE.length)] : main,
      });
    }
  }

  function tick() {
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    parts.forEach(p => {
      p.x += p.vx; p.y += p.vy;
      p.vy += 0.045 * dpr;          // მიზიდულობა
      p.vx *= 0.986; p.vy *= 0.986; // ჰაერის წინააღმდეგობა
      p.life -= p.fade;
      if (p.life <= 0) return;
      ctx.globalAlpha = Math.max(0, p.life) * 0.9;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.4 + p.life * 0.6), 0, Math.PI * 2);
      ctx.fill();
    });
    parts = parts.filter(p => p.life > 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    if (parts.length || Date.now() - started < 2600) requestAnimationFrame(tick);
    else finish();
  }
  function finish() {
    running = false;
    cv.style.opacity = "0";
    setTimeout(() => cv.remove(), 600);
  }

  // ---------- ხმა: რბილი „ფშ" + ნაზი დინგი ----------
  let ac = null;
  function audio() {
    if (ac) return ac;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ac = new AC(); } catch { return null; }
    return ac;
  }
  function pop(at, gain) {
    const a = audio(); if (!a) return;
    const dur = 0.42;
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    }
    const src = a.createBufferSource(); src.buffer = buf;
    const lp = a.createBiquadFilter(); lp.type = "lowpass";
    lp.frequency.setValueAtTime(2600, at);
    lp.frequency.exponentialRampToValueAtTime(600, at + dur);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(lp); lp.connect(g); g.connect(a.destination);
    src.start(at); src.stop(at + dur);
  }
  function sparkle(at) {
    const a = audio(); if (!a) return;
    [1318.5, 1760, 2093].forEach((f, i) => {
      const o = a.createOscillator(); o.type = "sine"; o.frequency.value = f;
      const g = a.createGain();
      const t = at + i * 0.07;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(VOLUME * 0.5, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g); g.connect(a.destination);
      o.start(t); o.stop(t + 0.36);
    });
  }
  function playSound() {
    const a = audio(); if (!a) return false;
    if (a.state === "suspended") return false;
    const t = a.currentTime;
    pop(t + 0.02, VOLUME);
    pop(t + 0.45, VOLUME * 0.8);
    sparkle(t + 0.35);
    return true;
  }

  // ---------- გაშვება ----------
  function show(withSound) {
    if (!cv) setup();
    started = Date.now();
    const w = innerWidth * dpr, h = innerHeight * dpr;
    burst(w * 0.28, h * 0.32, true);
    setTimeout(() => burst(w * 0.72, h * 0.26, true), 260);
    setTimeout(() => burst(w * 0.5,  h * 0.44, false), 520);
    if (!running) { running = true; requestAnimationFrame(tick); }
    if (withSound) playSound();
  }

  function start() {
    setup();
    show(false);
    const ok = playSound();
    if (!ok) {
      // ბრაუზერმა ხმა დაბლოკა — პირველ შეხებაზე ჩავრთავთ
      const go = () => {
        const a = audio();
        if (a && a.state === "suspended") a.resume().then(() => { playSound(); miniBurst(); });
        else { playSound(); miniBurst(); }
        ["pointerdown", "keydown", "touchstart"].forEach(e => removeEventListener(e, go));
      };
      ["pointerdown", "keydown", "touchstart"].forEach(e => addEventListener(e, go, { once: true }));
      // თუ 20 წამში ვერავინ შეეხო — აღარ ვცდილობთ
      setTimeout(() => ["pointerdown", "keydown", "touchstart"]
        .forEach(e => removeEventListener(e, go)), 20000);
    }
  }
  function miniBurst() {
    if (!cv || !document.body.contains(cv)) { setup(); }
    cv.style.opacity = "1";
    started = Date.now();
    burst(innerWidth * dpr * 0.5, innerHeight * dpr * 0.3, true);
    if (!running) { running = true; requestAnimationFrame(tick); }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else start();
})();
