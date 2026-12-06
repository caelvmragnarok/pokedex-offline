// Tabla de tipos (Gen 6 en adelante) y simulador de combates simplificado.
(function (g) {
  const T = ["normal", "fire", "water", "electric", "grass", "ice", "fighting", "poison", "ground",
    "flying", "psychic", "bug", "rock", "ghost", "dragon", "dark", "steel", "fairy"];

  // Atacante -> { defensor: multiplicador }. Lo que no aparece es ×1.
  const C = {
    normal: { rock: .5, ghost: 0, steel: .5 },
    fire: { fire: .5, water: .5, grass: 2, ice: 2, bug: 2, rock: .5, dragon: .5, steel: 2 },
    water: { fire: 2, water: .5, grass: .5, ground: 2, rock: 2, dragon: .5 },
    electric: { water: 2, electric: .5, grass: .5, ground: 0, flying: 2, dragon: .5 },
    grass: { fire: .5, water: 2, grass: .5, poison: .5, ground: 2, flying: .5, bug: .5, rock: 2, dragon: .5, steel: .5 },
    ice: { fire: .5, water: .5, grass: 2, ice: .5, ground: 2, flying: 2, dragon: 2, steel: .5 },
    fighting: { normal: 2, ice: 2, poison: .5, flying: .5, psychic: .5, bug: .5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: .5 },
    poison: { grass: 2, poison: .5, ground: .5, rock: .5, ghost: .5, steel: 0, fairy: 2 },
    ground: { fire: 2, electric: 2, grass: .5, poison: 2, flying: 0, bug: .5, rock: 2, steel: 2 },
    flying: { electric: .5, grass: 2, fighting: 2, bug: 2, rock: .5, steel: .5 },
    psychic: { fighting: 2, poison: 2, psychic: .5, dark: 0, steel: .5 },
    bug: { fire: .5, grass: 2, fighting: .5, poison: .5, flying: .5, psychic: 2, ghost: .5, dark: 2, steel: .5, fairy: .5 },
    rock: { fire: 2, ice: 2, fighting: .5, ground: .5, flying: 2, bug: 2, steel: .5 },
    ghost: { normal: 0, psychic: 2, ghost: 2, dark: .5 },
    dragon: { dragon: 2, steel: .5, fairy: 0 },
    dark: { fighting: .5, psychic: 2, ghost: 2, dark: .5, fairy: .5 },
    steel: { fire: .5, water: .5, electric: .5, ice: 2, rock: 2, steel: .5, fairy: 2 },
    fairy: { fire: .5, fighting: 2, poison: .5, dragon: 2, dark: 2, steel: .5 },
  };

  const eff = (a, d) => (C[a] && d in C[a] ? C[a][d] : 1);
  const levitates = m => !!(m && m.ab && m.ab.includes("levitate"));
  function effVs(a, m) { // multiplicador de un tipo de ataque contra un Pokémon
    let x = m.types.reduce((acc, d) => acc * eff(a, d), 1);
    if (a === "ground" && levitates(m)) x = 0;
    return x;
  }
  function defenseProfile(types, ab) {
    const m = { types, ab: ab || [] }, o = {};
    T.forEach(a => (o[a] = effVs(a, m)));
    return o;
  }

  // ---- combate ----
  const LV = 50, POW = 80, STRUGGLE = 50;
  const base = (m, k) => { const s = m.stats.find(x => x[0] === k); return s ? s[1] : 50; };
  function build(m) {
    const c = b => Math.floor((2 * b + 31) * LV / 100); // IV 31, sin EV, naturaleza neutra
    return {
      m, hp: c(base(m, "hp")) + LV + 10,
      atk: c(base(m, "attack")) + 5, def: c(base(m, "defense")) + 5,
      spa: c(base(m, "special-attack")) + 5, spd: c(base(m, "special-defense")) + 5,
      spe: c(base(m, "speed")) + 5,
    };
  }
  const rawDmg = (P, a, d) => Math.floor(Math.floor(Math.floor(2 * LV / 5 + 2) * P * a / d) / 50) + 2;

  // Elige el ataque de su propio tipo (físico o especial) que más daño espera hacer.
  function bestMove(A, B) {
    let best = null;
    for (const t of A.m.types) {
      const e = effVs(t, B.m);
      for (const cat of ["phys", "spec"]) {
        const a = cat === "phys" ? A.atk : A.spa, d = cat === "phys" ? B.def : B.spd;
        const exp = rawDmg(POW, a, d) * 1.5 * e;
        if (!best || exp > best.exp) best = { type: t, cat, e, stab: 1.5, power: POW, exp };
      }
    }
    if (best.e === 0) { // nada le afecta: Forcejeo (sin tipo)
      const cat = A.atk >= A.spa ? "phys" : "spec";
      best = { type: null, cat, e: 1, stab: 1, power: STRUGGLE, exp: 0 };
    }
    return best;
  }
  function hit(A, B, mv, rng) {
    const a = mv.cat === "phys" ? A.atk : A.spa, d = mv.cat === "phys" ? B.def : B.spd;
    const crit = rng() < 1 / 24;
    const r = 0.85 + rng() * 0.15;
    const x = Math.max(1, Math.floor(rawDmg(mv.power, a, d) * (crit ? 1.5 : 1) * r * mv.stab * mv.e));
    return { dmg: x, crit };
  }
  function battle(m1, m2, rng = Math.random) {
    const F = [build(m1), build(m2)], hp = [F[0].hp, F[1].hp];
    const mv = [bestMove(F[0], F[1]), bestMove(F[1], F[0])];
    const log = [];
    for (let turn = 1; turn <= 200; turn++) {
      const order = F[0].spe > F[1].spe ? [0, 1] : F[1].spe > F[0].spe ? [1, 0] : (rng() < .5 ? [0, 1] : [1, 0]);
      for (const i of order) {
        const j = 1 - i, h = hit(F[i], F[j], mv[i], rng);
        hp[j] = Math.max(0, hp[j] - h.dmg);
        log.push({ turn, i, move: mv[i], dmg: h.dmg, crit: h.crit, hp: [...hp] });
        if (!hp[j]) return { winner: i, turns: turn, log, F, mv, maxhp: [F[0].hp, F[1].hp] };
      }
    }
    return { winner: -1, turns: 200, log, F, mv, maxhp: [F[0].hp, F[1].hp] };
  }
  function many(m1, m2, n = 1000) {
    const w = [0, 0, 0];
    for (let k = 0; k < n; k++) { const r = battle(m1, m2); w[r.winner < 0 ? 2 : r.winner]++; }
    return w;
  }

  g.PokeBattle = { T, C, eff, effVs, defenseProfile, build, bestMove, battle, many, LV, POW };
})(typeof window !== "undefined" ? window : globalThis);
