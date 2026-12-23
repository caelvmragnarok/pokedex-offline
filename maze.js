// Minijuego "Laberinto": lleva al Pokémon desde la salida hasta la meta. Cada partida es un mapa nuevo.
(function (g) {
  const N = 1, E = 2, S = 4, W = 8;
  const DIR = { up: [0, -1, N, S], right: [1, 0, E, W], down: [0, 1, S, N], left: [-1, 0, W, E] };
  const OPEN = c => 4 - ((c & 1) + (c >> 1 & 1) + (c >> 2 & 1) + (c >> 3 & 1)); // nº de salidas de una casilla

  // Laberinto perfecto (un único camino entre dos puntos) con backtracking aleatorio.
  function generate(cols, rows) {
    const c = new Uint8Array(cols * rows).fill(15), seen = new Uint8Array(cols * rows), st = [0];
    seen[0] = 1;
    while (st.length) {
      const i = st[st.length - 1], x = i % cols, y = (i / cols) | 0, nb = [];
      for (const k in DIR) {
        const [dx, dy, b, o] = DIR[k], nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx]) nb.push([ny * cols + nx, b, o]);
      }
      if (!nb.length) { st.pop(); continue; }
      const [j, b, o] = nb[Math.floor(Math.random() * nb.length)];
      c[i] &= ~b; c[j] &= ~o; seen[j] = 1; st.push(j);
    }
    return c;
  }
  function solve(c, cols, from, to) {
    const prev = new Int32Array(c.length).fill(-1), q = [from]; prev[from] = from;
    while (q.length) {
      const i = q.shift(); if (i === to) break;
      const x = i % cols, y = (i / cols) | 0;
      for (const k in DIR) { const [dx, dy, b] = DIR[k]; if (c[i] & b) continue; const j = (y + dy) * cols + x + dx; if (prev[j] < 0) { prev[j] = i; q.push(j); } }
    }
    const p = []; for (let i = to; i !== from; i = prev[i]) { if (i < 0) return []; p.push(i); }
    return p.reverse();
  }
  const dark = () => window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;

  // opt: { img, color, name, cols, rows, onState({moves, secs, hints}), onWin({moves, secs, hints}) }
  function create(cv, opt) {
    const ctx = cv.getContext("2d"), { cols, rows } = opt;
    const cells = generate(cols, rows), goal = cols * rows - 1;
    const img = opt.img || null, box = img && g.PokeRunner ? g.PokeRunner.trim(img) : null;
    const color = opt.color || "#c0392b";
    let Wd = 0, cs = 0, ox = 0, pos = 0, from = 0, animStart = 0, face = 1, moves = 0, hints = 0;
    let t0 = 0, timer = 0, done = false, doneAt = 0, hintPath = null, hintUntil = 0, bumpAt = 0, auto = null, alive = true, raf = 0;
    const visited = new Uint8Array(cols * rows); visited[0] = 1;
    const ANIM = 95;
    const secs = () => (t0 ? Math.floor((Date.now() - t0) / 1000) : 0);
    const tick = () => opt.onState && opt.onState({ moves, secs: secs(), hints });

    function resize() {
      const d = window.devicePixelRatio || 1;
      Wd = cv.clientWidth;
      const maxH = opt.maxHeight ? opt.maxHeight() : Infinity; // alto disponible en pantalla
      cs = Math.max(10, Math.floor(Math.min(Wd / cols, (maxH - 4) / rows)));
      ox = Math.floor((Wd - cs * cols) / 2);
      const H = cs * rows + 4;
      cv.style.height = H + "px";
      cv.width = Math.round(Wd * d); cv.height = Math.round(H * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    const cx = i => ox + (i % cols) * cs + cs / 2, cy = i => 2 + ((i / cols) | 0) * cs + cs / 2;
    const animating = () => performance.now() - animStart < ANIM;

    function step(dir) {
      const [dx, dy, b] = DIR[dir];
      if (cells[pos] & b) { bumpAt = performance.now(); auto = null; return false; }
      if (!t0) { t0 = Date.now(); timer = setInterval(tick, 1000); }
      from = pos; pos = (((pos / cols) | 0) + dy) * cols + (pos % cols) + dx;
      animStart = performance.now(); if (dx) face = dx;
      moves++; visited[pos] = 1; hintPath = null; tick();
      if (pos === goal) {
        done = true; doneAt = performance.now(); auto = null; clearInterval(timer);
        const r = { moves, secs: secs(), hints };
        setTimeout(() => opt.onWin && opt.onWin(r), 500);
      }
      return true;
    }
    // un paso; con slide=true sigue por el pasillo hasta un cruce o una pared
    function move(dir, slide) {
      if (done || !alive) return;
      if (animating()) animStart = 0; // termina la animación anterior
      auto = null;
      if (step(dir) && slide) auto = dir;
    }
    function hint() {
      if (done) return;
      hintPath = solve(cells, cols, pos, goal); hintUntil = performance.now() + 2500; hints++; tick();
    }

    function draw(now) {
      const dk = dark(), fg = dk ? "#e8e8ec" : "#2a2a30", H = cs * rows + 4;
      ctx.clearRect(0, 0, Wd, H);
      ctx.fillStyle = dk ? "#1d1d21" : "#ffffff"; ctx.fillRect(0, 0, Wd, H);
      // rastro
      ctx.fillStyle = color + (dk ? "40" : "2e");
      for (let i = 0; i < visited.length; i++) if (visited[i]) ctx.fillRect(ox + (i % cols) * cs, 2 + ((i / cols) | 0) * cs, cs, cs);
      // salida y meta
      ctx.fillStyle = color + "55"; ctx.fillRect(ox, 2, cs, cs);
      ctx.fillStyle = dk ? "#2e5d3a" : "#d6f0dc"; ctx.fillRect(ox + (cols - 1) * cs, 2 + (rows - 1) * cs, cs, cs);
      ctx.font = `${Math.floor(cs * .62)}px system-ui,"Apple Color Emoji"`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("🏁", cx(goal), cy(goal) + 1);
      // pista
      if (hintPath && now < hintUntil) {
        ctx.fillStyle = "#e6a100";
        hintPath.forEach((i, n) => { ctx.globalAlpha = Math.max(.25, 1 - n / (hintPath.length + 4)); ctx.beginPath(); ctx.arc(cx(i), cy(i), Math.max(2.5, cs * .13), 0, 7); ctx.fill(); });
        ctx.globalAlpha = 1;
      }
      // paredes
      ctx.strokeStyle = fg; ctx.lineWidth = Math.max(2, Math.round(cs * .1)); ctx.lineCap = "round"; ctx.beginPath();
      for (let i = 0; i < cells.length; i++) {
        const x = ox + (i % cols) * cs, y = 2 + ((i / cols) | 0) * cs, c = cells[i];
        if (c & N) { ctx.moveTo(x, y); ctx.lineTo(x + cs, y); }
        if (c & W) { ctx.moveTo(x, y); ctx.lineTo(x, y + cs); }
        if ((c & E) && i % cols === cols - 1) { ctx.moveTo(x + cs, y); ctx.lineTo(x + cs, y + cs); }
        if ((c & S) && ((i / cols) | 0) === rows - 1) { ctx.moveTo(x, y + cs); ctx.lineTo(x + cs, y + cs); }
      }
      ctx.stroke();
      // jugador
      let k = Math.min(1, (now - animStart) / ANIM); k = 1 - (1 - k) * (1 - k);
      let px = cx(from) + (cx(pos) - cx(from)) * k, py = cy(from) + (cy(pos) - cy(from)) * k;
      if (now - bumpAt < 160) px += Math.sin((now - bumpAt) / 16) * cs * .06;
      const hop = k < 1 ? Math.sin(k * Math.PI) * cs * .08 : 0;
      const sz = cs * .86;
      ctx.save(); ctx.translate(px, py - hop);
      if (done) { const t = (now - doneAt) / 1000; ctx.rotate(Math.sin(t * 10) * .15); }
      if (box) {
        const s = sz / Math.max(box.sw, box.sh), w = box.sw * s, h = box.sh * s;
        ctx.scale(-face, 1); // los sprites miran a la izquierda
        ctx.drawImage(img, box.sx, box.sy, box.sw, box.sh, -w / 2, -h / 2, w, h);
      } else {
        ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, sz * .42, 0, 7); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.floor(sz * .45)}px system-ui`; ctx.fillText((opt.name || "?")[0], 0, 1);
      }
      ctx.restore();
    }
    function loop(now) {
      if (!alive) return;
      if (auto && !animating()) {
        const dir = auto, [, , b] = DIR[dir];
        if (!done && OPEN(cells[pos]) === 2 && !(cells[pos] & b) && pos !== goal) step(dir); else auto = null;
      }
      draw(now);
      raf = requestAnimationFrame(loop);
    }

    // controles: deslizar (recorre el pasillo) o tocar hacia donde quieres ir (un paso)
    let down = null;
    function pdown(e) { down = { x: e.clientX, y: e.clientY }; if (e.cancelable) e.preventDefault(); }
    function pup(e) {
      if (!down) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y; down = null;
      if (Math.hypot(dx, dy) > 22) { move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"), true); return; }
      const r = cv.getBoundingClientRect(), tx = e.clientX - r.left - cx(pos), ty = e.clientY - r.top - cy(pos);
      if (Math.hypot(tx, ty) < cs * .4) return;
      move(Math.abs(tx) > Math.abs(ty) ? (tx > 0 ? "right" : "left") : (ty > 0 ? "down" : "up"), false);
    }
    const KEYS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right" };
    function key(e) { const d = KEYS[e.code]; if (d) { e.preventDefault(); move(d, false); } }
    function onResize() { resize(); }

    resize();
    cv.addEventListener("pointerdown", pdown); cv.addEventListener("pointerup", pup);
    cv.addEventListener("pointercancel", () => (down = null));
    window.addEventListener("keydown", key); window.addEventListener("resize", onResize);
    raf = requestAnimationFrame(loop); tick();

    return {
      move, hint,
      stop() {
        alive = false; cancelAnimationFrame(raf); clearInterval(timer);
        cv.removeEventListener("pointerdown", pdown); cv.removeEventListener("pointerup", pup);
        window.removeEventListener("keydown", key); window.removeEventListener("resize", onResize);
      },
      _state: () => ({ pos, goal, done, moves, cells, cols, rows, solve: () => solve(cells, cols, pos, goal) }),
    };
  }
  g.PokeMaze = { create, generate, solve };
})(window);
