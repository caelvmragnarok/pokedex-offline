// Minijuego "Carrera saltarina": el Pokémon corre y salta obstáculos al tocar la pantalla.
(function (g) {
  const GRAV = 2600, JUMP = 880, CUT = 330, S = 62, PX = 46;

  // Recorta el borde transparente del sprite para que la colisión sea justa.
  function trim(img) {
    const w = img.naturalWidth || 96, h = img.naturalHeight || 96;
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d"); x.drawImage(img, 0, 0);
    let d; try { d = x.getImageData(0, 0, w, h).data; } catch (e) { return { sx: 0, sy: 0, sw: w, sh: h }; }
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (d[(y * w + i) * 4 + 3] > 20) {
      if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return x1 < 0 ? { sx: 0, sy: 0, sw: w, sh: h } : { sx: x0, sy: y0, sw: x1 - x0 + 1, sh: y1 - y0 + 1 };
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const dark = () => window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;

  function create(cv, opt) {
    const ctx = cv.getContext("2d");
    const img = opt.img || null, box = img ? trim(img) : null;
    const k = box ? S / Math.max(box.sw, box.sh) : 1;
    const PW = box ? box.sw * k : S * .8, PH = box ? box.sh * k : S * .8;
    let W = 0, H = 0, raf = 0, last = 0, alive = true, st;

    const getBest = () => { try { return +localStorage.getItem("pkRunBest") || 0; } catch (e) { return 0; } };
    const setBest = v => { try { localStorage.setItem("pkRunBest", String(v)); } catch (e) { } };
    const gy = () => H - 34;

    function resize() {
      const d = window.devicePixelRatio || 1;
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * d); cv.height = Math.round(H * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    function reset() {
      st = {
        state: "ready", score: 0, speed: 320, y: 0, vy: 0, obs: [], next: 1.1, gx: 0, t: 0, overAt: 0, flash: 0,
        best: getBest(), clouds: Array.from({ length: 4 }, (_, i) => ({ x: i * W / 3 + rnd(0, 80), y: rnd(18, 80), s: rnd(.6, 1.2) })),
      };
    }
    function jump() { if (st.y === 0) st.vy = JUMP; }
    function press(e) {
      if (e && e.cancelable) e.preventDefault();
      if (st.state === "ready") { st.state = "run"; jump(); }
      else if (st.state === "run") jump();
      else if (st.state === "over" && performance.now() - st.overAt > 500) { reset(); st.state = "run"; jump(); }
    }
    function release() { if (st.vy > CUT) st.vy = CUT; } // toque corto = salto corto
    function key(e) { if (e.code === "Space" || e.code === "ArrowUp") { e.preventDefault(); e.type === "keydown" ? (!e.repeat && press()) : release(); } }

    function spawn() {
      const s = st.score;
      if (s > 250 && Math.random() < .22) {
        const high = Math.random() < .55; // los altos se esquivan sin saltar
        st.obs.push({ k: "bird", x: W + 20, w: 34, h: 20, y: high ? PH + 12 : rnd(6, 22) });
      } else {
        const n = Math.random() < Math.min(.15 + s / 2000, .45) ? (Math.random() < .3 ? 3 : 2) : 1;
        const parts = []; let w = 0;
        for (let i = 0; i < n; i++) { const pw = rnd(18, 28), ph = rnd(22, 44); parts.push({ dx: w, w: pw, h: ph }); w += pw - 4; }
        st.obs.push({ k: "rock", x: W + 10, w: w + 4, h: Math.max(...parts.map(p => p.h)), parts });
      }
      st.next = Math.max(.8, rnd(.85, 1.7) - Math.min(.35, s / 2500));
    }
    function playerBox() {
      const bottom = gy() - st.y;
      return { x: PX + PW * .18, y: bottom - PH * .82, w: PW * .64, h: PH * .76 };
    }
    function update(dt) {
      st.t += dt;
      const before = Math.floor(st.score / 100);
      st.speed = Math.min(760, 320 + st.score * .5);
      st.score += dt * 10 * st.speed / 320;
      if (Math.floor(st.score / 100) > before) st.flash = .8;
      st.flash = Math.max(0, st.flash - dt);
      st.vy -= GRAV * dt; st.y += st.vy * dt;
      if (st.y <= 0) { st.y = 0; st.vy = 0; }
      st.gx = (st.gx + st.speed * dt) % 40;
      st.clouds.forEach(c => { c.x -= st.speed * .12 * dt * c.s; if (c.x < -80) { c.x = W + rnd(0, 60); c.y = rnd(18, 80); } });
      st.obs.forEach(o => (o.x -= st.speed * dt * (o.k === "bird" ? 1.08 : 1)));
      st.obs = st.obs.filter(o => o.x + o.w > -20);
      if ((st.next -= dt) <= 0) spawn();
      const p = playerBox();
      for (const o of st.obs) {
        const r = o.k === "bird" ? { x: o.x + 4, y: gy() - o.y - o.h + 4, w: o.w - 8, h: o.h - 8 } : { x: o.x + 3, y: gy() - o.h + 3, w: o.w - 6, h: o.h - 3 };
        if (hit(p, r)) {
          st.state = "over"; st.overAt = performance.now();
          const sc = Math.floor(st.score); if (sc > st.best) { st.best = sc; setBest(sc); st.record = true; }
          break;
        }
      }
    }

    function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function draw() {
      const dk = dark(), fg = dk ? "#e8e8ec" : "#2a2a30", mu = dk ? "#9a9aa5" : "#6b6b76", G = gy();
      ctx.fillStyle = dk ? "#1d1d21" : "#ffffff"; ctx.fillRect(0, 0, W, H);
      const gr = ctx.createLinearGradient(0, 0, 0, G);
      gr.addColorStop(0, (opt.color || "#c0392b") + (dk ? "40" : "30")); gr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, G);
      // nubes
      ctx.fillStyle = dk ? "#33333b" : "#ffffffdd";
      st.clouds.forEach(c => { ctx.beginPath(); ctx.ellipse(c.x, c.y, 26 * c.s, 9 * c.s, 0, 0, 7); ctx.ellipse(c.x + 14 * c.s, c.y - 6 * c.s, 16 * c.s, 9 * c.s, 0, 0, 7); ctx.fill(); });
      // suelo
      ctx.strokeStyle = fg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, G + .5); ctx.lineTo(W, G + .5); ctx.stroke();
      ctx.strokeStyle = mu; ctx.lineWidth = 1.5;
      for (let x = -st.gx; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x + 6, G + 9); ctx.lineTo(x + 12, G + 9); ctx.moveTo(x + 24, G + 17); ctx.lineTo(x + 27, G + 17); ctx.stroke(); }
      // obstáculos
      for (const o of st.obs) {
        if (o.k === "rock") {
          o.parts.forEach(p => {
            const x = o.x + p.dx, y = G - p.h;
            ctx.fillStyle = dk ? "#8a7a62" : "#9c8766"; rr(x, y, p.w, p.h + 2, 7); ctx.fill();
            ctx.strokeStyle = dk ? "#5e5243" : "#6e5d44"; ctx.lineWidth = 2; ctx.stroke();
            ctx.fillStyle = "rgba(255,255,255,.25)"; rr(x + 4, y + 4, p.w * .35, p.h * .35, 4); ctx.fill();
          });
        } else {
          const y = G - o.y - o.h, fl = Math.sin(st.t * 14 + o.x * .05) * 7;
          ctx.fillStyle = fg;
          ctx.beginPath(); ctx.ellipse(o.x + 17, y + 12, 15, 6, 0, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.moveTo(o.x + 10, y + 10); ctx.lineTo(o.x + 20, y + 10); ctx.lineTo(o.x + 16, y + 2 - fl); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(o.x + 2, y + 12); ctx.lineTo(o.x - 5, y + 9); ctx.lineTo(o.x + 4, y + 15); ctx.fill();
          ctx.fillStyle = "#e6a100"; ctx.beginPath(); ctx.moveTo(o.x + 31, y + 11); ctx.lineTo(o.x + 37, y + 13); ctx.lineTo(o.x + 31, y + 15); ctx.fill();
        }
      }
      // jugador
      const bob = st.state === "run" && st.y === 0 ? Math.abs(Math.sin(st.t * 16)) * 3 : 0;
      const bottom = G - st.y - bob;
      ctx.fillStyle = "rgba(0,0,0,.18)";
      const sh = Math.max(.35, 1 - st.y / 180);
      ctx.beginPath(); ctx.ellipse(PX + PW / 2, G + 3, PW * .4 * sh, 4 * sh, 0, 0, 7); ctx.fill();
      ctx.save();
      ctx.translate(PX + PW / 2, bottom - PH / 2);
      if (st.y > 0) ctx.rotate(st.vy > 0 ? -.12 : .08);
      if (img) { ctx.scale(-1, 1); ctx.drawImage(img, box.sx, box.sy, box.sw, box.sh, -PW / 2, -PH / 2, PW, PH); }
      else {
        ctx.fillStyle = opt.color || "#c0392b"; ctx.beginPath(); ctx.arc(0, 0, PW / 2, 0, 7); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = "bold 24px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText((opt.name || "?")[0], 0, 1);
      }
      ctx.restore();
      // marcador
      ctx.textAlign = "right"; ctx.textBaseline = "top"; ctx.font = "600 16px ui-monospace,Menlo,monospace";
      const blink = st.flash > 0 && Math.floor(st.flash * 8) % 2 === 0;
      ctx.fillStyle = fg; if (!blink) ctx.fillText(String(Math.floor(st.score)).padStart(5, "0"), W - 12, 10);
      ctx.fillStyle = mu; ctx.font = "13px system-ui"; ctx.fillText(`Récord ${String(st.best).padStart(5, "0")}`, W - 12, 30);
      // mensajes
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (st.state === "ready") {
        ctx.fillStyle = fg; ctx.font = "bold 20px system-ui"; ctx.fillText("Toca para empezar", W / 2, H * .36);
        ctx.fillStyle = mu; ctx.font = "14px system-ui"; ctx.fillText(`${opt.name || ""} está listo para correr`, W / 2, H * .36 + 24);
      } else if (st.state === "over") {
        ctx.fillStyle = fg; ctx.font = "bold 22px system-ui"; ctx.fillText(st.record ? "¡Nuevo récord!" : "¡Ay! Te has chocado", W / 2, H * .32);
        ctx.font = "15px system-ui"; ctx.fillText(`${Math.floor(st.score)} puntos`, W / 2, H * .32 + 26);
        ctx.fillStyle = mu; ctx.font = "14px system-ui"; ctx.fillText("Toca para volver a correr", W / 2, H * .32 + 48);
      }
    }
    function loop(ts) {
      if (!alive) return;
      const dt = last ? Math.min(.033, (ts - last) / 1000) : 0; last = ts;
      if (st.state === "run") update(dt); else st.t += dt;
      draw();
      raf = requestAnimationFrame(loop);
    }
    function onResize() { resize(); }

    resize(); reset();
    cv.addEventListener("pointerdown", press);
    ["pointerup", "pointercancel", "pointerleave"].forEach(e => cv.addEventListener(e, release));
    window.addEventListener("keydown", key); window.addEventListener("keyup", key);
    window.addEventListener("resize", onResize);
    raf = requestAnimationFrame(loop);

    return {
      stop() {
        alive = false; cancelAnimationFrame(raf);
        cv.removeEventListener("pointerdown", press);
        ["pointerup", "pointercancel", "pointerleave"].forEach(e => cv.removeEventListener(e, release));
        window.removeEventListener("keydown", key); window.removeEventListener("keyup", key);
        window.removeEventListener("resize", onResize);
      },
      _state: () => st,
    };
  }
  g.PokeRunner = { create, trim };
})(window);
