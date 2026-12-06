// Minijuego "Parejas": da la vuelta a las cartas y encuentra los Pokémon iguales.
(function (g) {
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // opt: { pool: [{id, name, url}], cols, onState({moves, found, pairs, secs}), onWin({moves, secs}) }
  function create(root, opt) {
    const pairs = opt.pool.length;
    const deck = shuffle(opt.pool.flatMap(p => [p, p]));
    root.style.gridTemplateColumns = `repeat(${opt.cols}, minmax(0, 1fr))`;
    root.innerHTML = deck.map((p, i) => `<button class="mc" data-i="${i}" aria-label="Carta boca abajo"><div class="in">
      <div class="fr back">?</div>
      <div class="fr face">${p.url ? `<img src="${p.url}" alt="">` : ""}<span>${esc(p.name)}</span></div></div></button>`).join("");
    let open = [], lock = false, moves = 0, found = 0, t0 = 0, timer = 0, done = false;
    const secs = () => (t0 ? Math.floor((Date.now() - t0) / 1000) : 0);
    const tick = () => opt.onState && opt.onState({ moves, found, pairs, secs: secs() });

    root.onclick = e => {
      const c = e.target.closest(".mc");
      if (!c || lock || done || c.classList.contains("up")) return;
      if (!t0) { t0 = Date.now(); timer = setInterval(tick, 1000); }
      c.classList.add("up"); c.setAttribute("aria-label", deck[c.dataset.i].name);
      open.push(c);
      if (open.length === 2) {
        moves++;
        const [a, b] = open; open = [];
        if (deck[a.dataset.i].id === deck[b.dataset.i].id) {
          a.classList.add("ok"); b.classList.add("ok"); found++;
          if (found === pairs) {
            done = true; clearInterval(timer);
            const r = { moves, secs: secs() };
            tick(); setTimeout(() => opt.onWin && opt.onWin(r), 600);
          }
        } else {
          lock = true;
          setTimeout(() => {
            [a, b].forEach(x => { x.classList.remove("up"); x.setAttribute("aria-label", "Carta boca abajo"); });
            lock = false;
          }, 900);
        }
      }
      tick();
    };
    tick();
    return { stop() { clearInterval(timer); root.onclick = null; } };
  }
  g.PokeMemory = { create, shuffle };
})(window);
