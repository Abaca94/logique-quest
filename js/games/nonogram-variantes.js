/* ============================================================
   Variantes du nonogram, sur un moteur commun :
   - Nonogram couleurs : blocs de deux ou trois couleurs, et des dessins ;
   - Nonogram mystère : certains indices sont remplacés par « ? » ;
   - Mosaïque : chaque nombre compte les cases noires du carré 3×3 qui l’entoure.
   Une grille n’est gardée que si les règles des indices expliqués suffisent
   à la terminer : la solution est donc unique et ne demande jamais de deviner.
   ============================================================ */
const NV = {};
const NV_X = 9;       // case barrée (blanche)
const NC_DRAW = 99;   // « taille » du mode Dessins (grilles 10×10)
const nvRC = (n, i) => [Math.floor(i / n), i % n];

/* ---------- Une ligne : ce que chaque case peut encore être ----------
   blocks : [{ n: longueur (0 = inconnue), c: couleur }]
   cur    : par case, -1 inconnue, 0 blanche, k couleur k
   Renvoie un masque par case (bit 0 : blanche, bit k : couleur k), ou null si contradiction.
   Deux blocs de même couleur sont séparés par une case blanche ; de couleurs différentes, ils peuvent se toucher. */
function nvLine(blocks, cur) {
  const n = cur.length, B = blocks.length;
  const white = i => cur[i] === -1 || cur[i] === 0, can = (i, c) => cur[i] === -1 || cur[i] === c;
  const same = (a, b) => blocks[a].c === blocks[b].c;
  const table = () => Array.from({ length: B + 1 }, () => new Array(n + 1).fill(false));
  const fwd = table(), bwd = table(); // fwd[b][i] : les b premiers blocs tiennent dans les i premières cases
  // Débuts possibles d’un bloc j qui finit juste avant la case e
  const starts = (j, e) => {
    const { n: len, c } = blocks[j], out = [];
    for (let s = e - 1; s >= 0 && can(s, c); s--) {
      if (!len || e - s === len) out.push(s);
      if (len && e - s === len) break;
    }
    return out;
  };
  const before = (j, s) => j === 0 || !same(j - 1, j) ? fwd[j][s] : s >= 1 && white(s - 1) && fwd[j][s - 1];
  const after = (j, e) => j === B - 1 || !same(j, j + 1) ? bwd[j + 1][e] : e < n && white(e) && bwd[j + 1][e + 1];
  const ends = Array.from({ length: B }, (_, j) => Array.from({ length: n + 1 }, (_, e) => starts(j, e)));
  fwd[0][0] = true;
  for (let i = 1; i <= n; i++) fwd[0][i] = fwd[0][i - 1] && white(i - 1);
  for (let j = 0; j < B; j++) for (let i = 1; i <= n; i++)
    fwd[j + 1][i] = (white(i - 1) && fwd[j + 1][i - 1]) || ends[j][i].some(s => before(j, s));
  if (!fwd[B][n]) return null;
  bwd[B][n] = true;
  for (let i = n - 1; i >= 0; i--) bwd[B][i] = bwd[B][i + 1] && white(i);
  for (let j = B - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) {
    bwd[j][i] = white(i) && bwd[j][i + 1];
    for (let e = i + 1; e <= n && !bwd[j][i]; e++) if (ends[j][e].includes(i) && after(j, e)) bwd[j][i] = true;
  }
  const mask = new Array(n).fill(0);
  for (let i = 0; i < n; i++) if (white(i)) for (let b = 0; b <= B; b++) if (fwd[b][i] && bwd[b][i + 1]) { mask[i] |= 1; break; }
  for (let j = 0; j < B; j++) for (let e = 1; e <= n; e++) for (const s of ends[j][e])
    if (before(j, s) && after(j, e)) for (let i = s; i < e; i++) mask[i] |= 1 << blocks[j].c;
  return mask;
}
const nvOne = m => m && !(m & (m - 1)) ? Math.log2(m) : -1; // seule valeur possible, sinon -1

function nvRuns(line) {
  const out = [];
  line.forEach((v, i) => { if (v) { if (i && line[i - 1] === v) out[out.length - 1].n++; else out.push({ n: 1, c: v }); } });
  return out;
}
const nvRowIdx = (n, r) => Array.from({ length: n }, (_, c) => r * n + c);
const nvColIdx = (n, c) => Array.from({ length: n }, (_, r) => r * n + c);
// Les 2n lignes de la grille : d’abord les lignes, puis les colonnes
function nvLines(p) { return [...p.rows.map((b, r) => ({ b, ids: nvRowIdx(p.n, r) })), ...p.cols.map((b, c) => ({ b, ids: nvColIdx(p.n, c) }))]; }
function nvPuzzle(n, sol) {
  return { n, sol, rows: Array.from({ length: n }, (_, r) => nvRuns(nvRowIdx(n, r).map(i => sol[i]))), cols: Array.from({ length: n }, (_, c) => nvRuns(nvColIdx(n, c).map(i => sol[i]))) };
}
function nvLineSolvable(p) {
  const { n } = p, cur = new Array(n * n).fill(-1), L = nvLines(p);
  for (;;) {
    let moved = false;
    const masks = [];
    for (const { b, ids } of L) {
      const m = nvLine(b, ids.map(i => cur[i]));
      if (!m) return false;
      masks.push(m);
      m.forEach((x, q) => { const v = nvOne(x); if (cur[ids[q]] === -1 && v >= 0) { cur[ids[q]] = v; moved = true; } });
    }
    if (!cur.includes(-1)) return true;
    if (moved) continue;
    // Croiser ce que permettent la ligne et la colonne (utile seulement avec des couleurs)
    cur.forEach((x, i) => {
      if (x !== -1) return;
      const [r, c] = nvRC(n, i), v = nvOne(masks[r][c] & masks[n + c][r]);
      if (v >= 0) { cur[i] = v; moved = true; }
    });
    if (!moved) return false;
  }
}

/* ---------- Indice expliqué des deux nonograms ---------- */
const NV_NAMES = { nonocouleur: ["blanche", "jaune", "rouge", "verte"], nonomystere: ["blanche", "noire"] };
function nvNonoReason(p, cur, id) {
  const { n } = p, names = NV_NAMES[id], found = [], masks = [];
  const name = k => k < n ? `Ligne ${k + 1}` : `Colonne ${k - n + 1}`, key = k => k < n ? "R" + k : "C" + (k - n);
  nvLines(p).forEach(({ b, ids }, k) => {
    const m = nvLine(b, ids.map(i => cur[i]));
    masks.push(m);
    if (!m) return;
    const free = ids.map((_, q) => q).filter(q => cur[ids[q]] === -1), full = free.every(q => m[q] === 1);
    const known = ids.filter(i => cur[i] !== -1), why = [key(k), ...known];
    const tail = b.some(x => !x.n) ? " Un « ? » est un bloc de longueur inconnue, d’au moins une case." : "";
    const all = `essayez toutes les façons de placer ses blocs${known.length ? ", en respectant les cases déjà connues (en bleu)" : ""}.`;
    for (const q of free) {
      const v = nvOne(m[q]);
      if (v < 0) continue;
      let rank, text;
      if (!b.length) { rank = 0; text = `${name(k)} : l’indice est 0, elle n’a que des cases blanches. La case entourée est donc <b>blanche</b> (une croix).`; }
      else if (full) { rank = 0; text = `${name(k)} : tous ses blocs sont déjà placés. Les autres cases, dont la case entourée, sont <b>blanches</b> (une croix).`; }
      else if (v) { rank = 1; text = `${name(k)} : ${all}${tail} La case entourée est ${names[v]} à chaque fois : elle est donc <b>${names[v]}</b>.`; }
      else { rank = 2; text = `${name(k)} : ${all}${tail} Aucun bloc ne peut couvrir la case entourée : elle est donc <b>blanche</b> (une croix).`; }
      found.push({ rank, key: ids[q], v, why, text });
    }
  });
  if (!found.length) cur.forEach((x, i) => {
    const [r, c] = nvRC(n, i), a = masks[r], d = masks[n + c];
    if (x !== -1 || !a || !d) return;
    const v = nvOne(a[c] & d[r]);
    if (v < 0) return;
    const list = m => names.filter((_, k) => m >> k & 1).join(" ou ");
    found.push({ rank: 3, key: i, v, why: ["R" + r, "C" + c], text: `Croisez la ligne et la colonne de la case entourée. D’après la ligne ${r + 1}, elle est ${list(a[c])} ; d’après la colonne ${c + 1}, elle est ${list(d[r])}. Elle est donc <b>${names[v]}</b>${v ? "" : " (une croix)"}.` });
  });
  return found;
}

/* ---------- Génération : nonogram couleurs ---------- */
const NC_CFG = { 5: { k: 2, pts: 40, runs: 3 }, 8: { k: 3, pts: 100, runs: 4 }, 10: { k: 3, pts: 170, runs: 4 }, [NC_DRAW]: { k: 3, pts: 170 } };
function ncGenerate(n) {
  const { k, runs } = NC_CFG[n];
  for (let t = 0; t < 600; t++) {
    // Une case reprend souvent la couleur d’une voisine : cela forme des taches plutôt qu’un semis
    const sol = [];
    for (let i = 0; i < n * n; i++) {
      const near = []; if (i % n) near.push(sol[i - 1]); if (i >= n) near.push(sol[i - n]);
      sol.push(near.length && Math.random() < .5 ? near[Math.floor(Math.random() * near.length)] : Math.random() < .36 ? 0 : 1 + Math.floor(Math.random() * k));
    }
    const p = nvPuzzle(n, sol);
    if ([...p.rows, ...p.cols].some(b => b.length > runs)) continue;
    if (new Set(sol).size === k + 1 && nvLineSolvable(p)) return { ...p, k };
  }
  return null;
}
// Dessins 10×10 : J jaune, R rouge, V vert, « . » blanc
const NC_DRAWINGS = [
  ["un champignon", "...RRRR...|..RRJRRR..|.RRRRRJRR.|RRJRRRRRRR|RRRRRJRRRR|.RRRRRRRR.|...JJJJ...|...JJJJ...|V..JJJJ..V|VVVVVVVVVV"],
  ["un sapin de Noël", "....JJ....|....VV....|...VVVV...|..VVRVVV..|...VVVV...|..VVVVRV..|.VRVVVVVV.|VVVVVJVVVV|....RR....|....RR...."],
  ["une maison", "......RR..|...RRRRR..|..RRRRRR..|.RRRRRRRR.|RRRRRRRRRR|.JJJJJJJJ.|.JVVJRRJJ.|.JVVJRRJJ.|.JJJJRRJJ.|VVVVVVVVVV"],
  ["un voilier", "....RJ....|....RJJ...|....RJJJ..|..J.RJJJJ.|.JJ.RJJJJJ|JJJ.R.....|....R.....|RRRRRRRRRR|.RRRRRRRR.|VVVVVVVVVV"],
  ["un cœur", ".RRR..RRR.|RJJRRRRRRR|RJRRRRRRRR|RRRRRRRRRR|RRRRRRRRRR|.RRRRRRRR.|..RRRRRR..|...RRRR...|....RR....|.........."],
  ["une tulipe", "..RR..RR..|..RRRRRR..|..RRJJRR..|..RRJJRR..|...RRRR...|....VV....|VV..VV..VV|.VV.VV.VV.|..VVVVVV..|....VV...."],
  ["un poisson", "...RRR....|..JJJJJ...|.JJJJJJJ.R|JJVJJJJJRR|JJJJJJJJRR|.JJJJJJJ.R|..JJJJJ...|...RR.....|V........V|VV.VV..VVV"],
  ["des cerises", ".....VVVV.|....VVVVVV|....VVV...|...VV.VV..|..VV...VV.|.RRR...RR.|RJRRR.RJRR|RRRRR.RRRR|RRRRR.RRRR|.RRR...RR."],
  ["un cactus", "....RR....|...VVVV...|...VVVV.V.|V..VVVV.V.|V..VVVVVV.|VVVVVVV...|...VVVV...|..RRRRRR..|..RJJJJR..|...RRRR..."],
  ["une montgolfière", "...RRRR...|..RJJJJR..|.RRJJJJRR.|.RRJJJJRR.|.RRJJJJRR.|..RJJJJR..|...RRRR...|...J..J...|...JJJJ...|...JJJJ..."],
  ["un canard", "...JJJ....|..JJVJJ...|RRJJJJJ...|RR.JJJJ..J|....JJJJJJ|..JJJJJJJJ|.JJJJJJJJJ|.JJJJJJJJ.|..JJJJJJ..|VVVVVVVVVV"],
  ["un cornet de glace", "....RR....|...VVVV...|..VVVVVV..|..VVVVVV..|.RRRRRRRR.|.RRRRRRRR.|..JJJJJJ..|...JJJJ...|...JJJJ...|....JJ...."],
  ["une fusée", "....RR....|...RRRR...|...JJJJ...|...JVVJ...|...JVVJ...|...JJJJ...|..RJJJJR..|.RRJJJJRR.|.RR.RR.RR.|....JJ...."],
  ["un papillon", "RRR.VV.RRR|RRRRVVRRRR|RJJRVVRJJR|RJJRVVRJJR|RRRRVVRRRR|..RRVVRR..|.RRRVVRRR.|.RRRVVRRR.|..RR..RR..|.........."],
  ["une fraise", "..V.VV.V..|...VVVV...|.RRRVVRRR.|RRRRRRRRRR|RJRRRJRRRR|RRRRRRRRJR|.RRJRRRRR.|..RRRRJR..|...RRRR...|....RR...."],
  ["un phare", "....RR....|...JJJJ...|JJ.JJJJ.JJ|...JJJJ...|...RRRR...|...RRRR...|..JJJJJJ..|..RRRRRR..|..RRRRRR..|VVVVVVVVVV"],
];
function ncDrawing(img) {
  const sol = [...NC_DRAWINGS[img][1].replace(/\|/g, "")].map(ch => ".JRV".indexOf(ch));
  return { ...nvPuzzle(10, sol), k: 3, img };
}
// En jeu libre, on propose d’abord les dessins pas encore trouvés
function ncPickDrawing(last) {
  const all = NC_DRAWINGS.map((_, i) => i).filter(i => i !== last), left = all.filter(i => !state.drawings[i]);
  const pool = left.length ? left : all;
  return pool[Math.floor(Math.random() * pool.length)];
}

/* ---------- Génération : nonogram mystère ---------- */
const NY_CFG = { 5: { hide: .4, pts: 40 }, 8: { hide: .45, pts: 110 }, 10: { hide: .45, pts: 190 } }; // hide : part des indices masqués
function nyGenerate(n) {
  for (let t = 0; t < 600; t++) {
    const dens = .52 + Math.random() * .12;
    const p = nvPuzzle(n, Array.from({ length: n * n }, () => Math.random() < dens ? 1 : 0));
    if (!nvLineSolvable(p)) continue;
    const blocks = [...p.rows, ...p.cols].flat(), goal = Math.round(blocks.length * NY_CFG[n].hide);
    let hidden = 0;
    for (const b of shuffle(blocks)) {
      if (hidden === goal) break;
      const len = b.n; b.n = 0;
      if (nvLineSolvable(p)) hidden++; else b.n = len;
    }
    if (hidden >= goal * .7) return { ...p, k: 1 };
  }
  return null;
}

/* ---------- Mosaïque ---------- */
const MO_CFG = { 6: { keep: .5, pts: 40, pairs: false }, 8: { keep: .45, pts: 90, pairs: true }, 10: { keep: .4, pts: 150, pairs: true }, 12: { keep: .38, pts: 210, pairs: true } };
const moZones = {};
function moZone(n) { // les cases du carré 3×3 autour de chaque case (elle comprise)
  return moZones[n] = moZones[n] || Array.from({ length: n * n }, (_, i) => {
    const [r, c] = nvRC(n, i), out = [];
    for (let y = Math.max(0, r - 1); y <= Math.min(n - 1, r + 1); y++) for (let x = Math.max(0, c - 1); x <= Math.min(n - 1, c + 1); x++) out.push(y * n + x);
    return out;
  });
}
const moPl = k => `${k} ${k > 1 ? "cases noires" : "case noire"}`;
// Déductions disponibles. Règles : un nombre complet ou qui prend tout ; puis la comparaison de deux nombres voisins.
function moSteps(p, cur, pairs, explain) {
  const { n, num } = p, Z = moZone(n), out = [], info = {};
  for (let i = 0; i < n * n; i++) {
    if (num[i] < 0) continue;
    const free = Z[i].filter(j => cur[j] === -1), need = num[i] - Z[i].filter(j => cur[j] === 1).length;
    if (!free.length) continue;
    info[i] = { free, need };
    if (need === 0 || need === free.length) {
      const v = need ? 1 : 0;
      const text = !explain ? "" : v
        ? `Le ${num[i]} encadré en bleu a encore besoin de ${moPl(need)}, et il ne reste que ${free.length > 1 ? free.length + " cases" : "cette case"} autour de lui : la case entourée est donc <b>noire</b>.`
        : num[i] ? `Le ${num[i]} encadré en bleu a déjà toutes ses cases noires. Les autres cases autour de lui, dont la case entourée, sont <b>blanches</b> (une croix).`
        : "Le 0 encadré en bleu n’a aucune case noire autour de lui : la case entourée est donc <b>blanche</b> (une croix).";
      free.forEach(j => out.push({ rank: 0, key: j, v, why: [i], text }));
    }
  }
  if (out.length || !pairs) return out;
  for (const a in info) for (const b in info) {
    if (a === b) continue;
    const A = info[a], B = info[b], [ra, ca] = nvRC(n, +a), [rb, cb] = nvRC(n, +b);
    if (Math.abs(ra - rb) > 2 || Math.abs(ca - cb) > 2) continue;
    const onlyA = A.free.filter(j => !B.free.includes(j)), d = A.need - B.need;
    if (d !== onlyA.length) continue;
    const onlyB = B.free.filter(j => !A.free.includes(j));
    if (!onlyA.length && !onlyB.length) continue;
    const where = i => { const [r, c] = nvRC(n, +i); return `${num[i]} (ligne ${r + 1}, colonne ${c + 1})`; };
    const start = !explain ? "" : `Comparez les deux nombres encadrés en bleu. Il manque encore ${moPl(A.need)} au ${where(a)} et ${B.need} au ${where(b)}. `;
    onlyA.forEach(j => out.push({ rank: 1, key: j, v: 1, why: [+a, +b], text: `${start}Les cases qu’ils partagent peuvent en contenir ${B.need} au plus : ${onlyA.length > 1 ? `les ${onlyA.length} cases qui ne touchent que le premier sont donc toutes noires` : "la seule case qui ne touche que le premier est donc noire"}. La case entourée est <b>noire</b>.` }));
    onlyB.forEach(j => out.push({ rank: 1, key: j, v: 0, why: [+a, +b], text: `${start}${onlyA.length ? `Même en noircissant tout ce qui ne touche que le premier, il lui en faut ${B.need} parmi les cases partagées` : "Toutes les cases libres du premier touchent aussi le second"} : cela suffit au second. La case entourée, qui ne touche que lui, est donc <b>blanche</b> (une croix).` }));
  }
  return out;
}
function moSolvable(p, pairs) {
  const cur = new Array(p.n * p.n).fill(-1);
  while (cur.includes(-1)) {
    const s = moSteps(p, cur, pairs, false);
    if (!s.length) return false;
    s.forEach(x => { cur[x.key] = x.v; });
  }
  return true;
}
function moGenerate(n) {
  const { keep, pairs } = MO_CFG[n], Z = moZone(n), N = n * n;
  for (let t = 0; t < 400; t++) {
    // Un tirage au hasard adouci une fois : des formes pleines plutôt que du bruit
    const raw = Array.from({ length: N }, () => Math.random() < .52 ? 1 : 0);
    const sol = raw.map((v, i) => Math.random() < .5 ? v : Z[i].reduce((a, j) => a + raw[j], 0) * 2 > Z[i].length ? 1 : 0);
    const p = { n, sol, num: Z.map(z => z.reduce((a, j) => a + sol[j], 0)), k: 1 };
    if (!moSolvable(p, pairs)) continue;
    let left = N;
    for (const i of shuffle([...Array(N).keys()])) {
      if (left <= N * keep) break;
      const v = p.num[i]; p.num[i] = -1;
      if (moSolvable(p, pairs)) left--; else p.num[i] = v;
    }
    return p;
  }
  return null;
}

/* ---------- Moteur commun : plateau, tracé, annulation, indices, fin ----------
   V : { id, sizes, make(size, cfg, last), reason(p, cur), margins, mode(k), result(p) } */
function nvGame(V) {
  const id = V.id, el = s => $(`${id}-${s}`);
  let size = V.sizes[0], p = null, cells = [], mode = 1, hints = 0, undo = [], hinted = new Set(), done = false, drag = null, touched = false;
  const want = i => p.sol[i], wrong = i => cells[i] !== 0 && (cells[i] === NV_X ? 0 : cells[i]) !== want(i);
  const known = () => cells.map(v => v === 0 ? -1 : v === NV_X ? 0 : v);
  const hintOk = h => h.wrong ? wrong(h.key) : cells[h.key] === 0;
  const keep = () => { if (!done) resumeSave(id, playCtx(size), { p, cells, hints }); };
  const push = () => { undo.push([...cells]); if (undo.length > 200) undo.shift(); };

  function init(cfg) {
    navToken++;
    cfg = cfg || levelCfg();
    if (cfg) size = cfg.size;
    else if (resumeFreeSize(id)) size = resumeFreeSize(id);
    setActiveChips(id, size);
    undo = []; hinted = new Set(); done = false; drag = null; hintReset(id);
    const snap = resumeTake(id, playCtx(size));
    if (snap) ({ p, cells, hints } = snap);
    else {
      const last = p && p.img;
      p = null;
      while (!p) p = V.make(size, cfg, last);
      cells = new Array(p.n * p.n).fill(0); hints = 0;
    }
    setMode(1);
    render();
  }
  function setMode(m) {
    mode = m;
    document.querySelectorAll(`#${id}-modes .seg-btn`).forEach(b => {
      b.classList.toggle("active", +b.dataset.m === m);
      b.setAttribute("aria-pressed", +b.dataset.m === m ? "true" : "false");
      b.hidden = +b.dataset.m > p.k && +b.dataset.m !== NV_X;
    });
  }
  function cellSize() {
    const avail = Math.min(document.documentElement.clientWidth - 32, 620);
    const longest = a => Math.max(...a.map(b => b.length)), [w, h] = V.margins ? [longest(p.rows) * V.margins + 12, longest(p.cols) * V.margins] : [0, 0];
    return Math.max(22, Math.min(56, Math.floor((avail - w - p.n * 1.5 - 2) / p.n), Math.max(30, Math.floor((window.innerHeight - 290 - h) / p.n))));
  }
  const clueHtml = b => b.length ? b.map(x => `<span class="nv-clue${p.k > 1 ? " c" + x.c : x.n ? "" : " nv-q"}">${x.n || "?"}</span>`).join("") : `<span class="nv-clue">0</span>`;
  function render() {
    const { n } = p, t = el("board");
    t.style.setProperty("--ngc", cellSize() + "px");
    let h = V.margins ? `<tr><td></td>${p.cols.map((b, c) => `<th class="ng-colclue" data-k="C${c}">${clueHtml(b)}</th>`).join("")}</tr>` : "";
    for (let r = 0; r < n; r++) {
      h += "<tr>" + (V.margins ? `<th class="ng-rowclue" data-k="R${r}">${clueHtml(p.rows[r])}</th>` : "");
      for (let c = 0; c < n; c++) h += `<td data-i="${r * n + c}">${p.num && p.num[r * n + c] >= 0 ? `<b>${p.num[r * n + c]}</b>` : ""}</td>`;
      h += "</tr>";
    }
    t.innerHTML = h;
    t.classList.toggle("reveal", done);
    refresh();
  }
  const cellEl = i => el("board").querySelector(`td[data-i="${i}"]`);
  function paint(i) {
    const { n } = p, [r, c] = nvRC(n, i), v = cells[i], e = cellEl(i), five = V.margins;
    const nb = p.num && p.num[i] >= 0 ? `${p.num[i]}, ` : "";
    e.dataset.label = `${nb}${v === 0 ? "vide" : v === NV_X ? "croix" : V.names[v]}, ligne ${r + 1}, colonne ${c + 1}`;
    e.className = "ngc nv-cell" + (five && c % 5 === 4 && c < n - 1 ? " sep-r" : "") + (five && r % 5 === 4 && r < n - 1 ? " sep-b" : "")
      + (v === NV_X ? " x" : v ? " on c" + v : "") + (hinted.has(i) ? " hinted" : "") + (p.num && p.num[i] >= 0 && numDone(i) ? " ok" : "") + hintCls(id, i);
  }
  // Nombre de mosaïque satisfait : tout est décidé autour de lui et le compte est bon
  function numDone(i) { const z = moZone(p.n)[i]; return z.every(j => cells[j]) && z.filter(j => cells[j] === 1).length === p.num[i]; }
  function refresh() {
    hintPanel(id, id + "-explain", hintOk);
    cells.forEach((_, i) => paint(i));
    if (V.margins) nvLines(p).forEach(({ b, ids }, k) => {
      const runs = nvRuns(ids.map(i => cells[i] === NV_X ? 0 : cells[i])), key = k < p.n ? "R" + k : "C" + (k - p.n);
      const th = el("board").querySelector(`th[data-k="${key}"]`);
      // Avec un « ? », la ligne n’est sûre d’être finie que si toutes ses cases sont décidées
      const ok = runs.length === b.length && b.every((x, j) => x.c === runs[j].c && (!x.n || x.n === runs[j].n)) && (b.every(x => x.n) || ids.every(i => cells[i]));
      th.classList.toggle("ok", ok);
      th.classList.toggle("hint-why", hintCls(id, key) !== "");
    });
    if (V.info) el("info").textContent = V.info(size);
  }
  function apply(i) {
    if (done || !drag || drag.seen.has(i)) return;
    drag.seen.add(i);
    // En traçant, on ne remplace pas une marque d’un autre type (sauf pour effacer)
    if (cells[i] === drag.value || (drag.value !== 0 && cells[i] !== 0 && drag.seen.size > 1)) return;
    if (drag.value === 0 && cells[i] !== drag.from) return;
    cells[i] = drag.value;
    paint(i);
  }
  function begin(i) { // toucher une case déjà marquée dans le mode courant l’efface
    push();
    drag = { value: cells[i] === mode ? 0 : mode, from: cells[i], seen: new Set() };
    sfx("tick");
    apply(i);
  }
  function end() { if (!drag) return; drag = null; setTimeout(() => { touched = false; }, 400); refresh(); keep(); check(); }
  function check() {
    if (done || cells.some((v, i) => (v === NV_X ? 0 : v) !== want(i))) return;
    done = true;
    resumeClear(id);
    cells = cells.map(v => v || NV_X);
    refresh();
    el("board").classList.add("reveal"); // l’image seule, sans croix ni repères
    const pts = V.pts(size);
    addPoints(pts); state.solved++;
    if (p.img === undefined) setBest(id, p.n, hints);
    else { setBest(id, p.n); recordTime(id, "dessins", hints); } // temps à part : un dessin est plus facile qu’une grille au hasard
    const lead = V.won ? V.won(p) : "";
    save();
    const stars = !hints ? 3 : hints <= 2 ? 2 : 1;
    later(() => winGame(V.title(p), `${lead}Grille ${p.n}×${p.n} terminée ${hints ? `avec ${hints} indice${hints > 1 ? "s" : ""}` : "sans indice"}. +${pts} points`, pts, stars), 1100);
  }

  NV[id] = {
    init, setMode,
    start(s) { size = s; this.fresh(); },
    fresh() { resumeClear(id); init(); },
    undo() {
      if (done) return;
      const u = undo.pop();
      if (!u) { toast("Rien à annuler"); return; }
      cells = u; sfx("tick"); refresh(); keep();
    },
    clear() { if (done) return; push(); cells = cells.map(() => 0); refresh(); keep(); },
    hint() {
      if (done) return;
      hintFlow(id, {
        valid: hintOk,
        wrong: () => { const i = cells.findIndex((_, k) => wrong(k)); return i < 0 ? null : { key: i, msg: cells[i] === NV_X ? "Cette croix est fausse. Touchez encore Indice pour l’effacer." : p.k > 1 && want(i) ? "Cette case n’est pas de la bonne couleur. Touchez encore Indice pour l’effacer." : `Cette case ne doit pas être ${V.names[cells[i]]}. Touchez encore Indice pour l’effacer.` }; },
        find: () => {
          const all = V.reason(p, known());
          const best = Math.min(...all.map(f => f.rank)), pool = all.filter(f => f.rank === best);
          return pool[Math.floor(Math.random() * pool.length)] || null;
        },
        fallback: () => { const i = cells.indexOf(0); return i < 0 ? null : { key: i, why: [], text: "Cette case se déduit en croisant plusieurs nombres." }; },
        clear: h => { push(); cells[h.key] = 0; keep(); },
        place: h => { push(); cells[h.key] = want(h.key) || NV_X; hinted.add(h.key); keep(); },
        count: () => { hints++; keep(); },
        render: () => { refresh(); check(); },
      });
    },
    setup() {
      const t = el("board");
      const at = e => { const x = document.elementFromPoint(e.clientX, e.clientY), c = x && x.closest ? x.closest(`#${id}-board td.nv-cell`) : null; return c ? +c.dataset.i : -1; };
      t.addEventListener("pointerdown", e => { const i = at(e); if (i < 0 || done) return; e.preventDefault(); touched = true; begin(i); });
      t.addEventListener("pointermove", e => { if (!drag) return; const i = at(e); if (i >= 0) apply(i); });
      ["pointerup", "pointercancel", "pointerleave"].forEach(ev => t.addEventListener(ev, end));
      // Clavier et VoiceOver : un « clic » sans toucher préalable
      t.addEventListener("click", e => {
        const c = e.target.closest(".nv-cell");
        if (touched && e.isTrusted) { touched = false; return; }
        if (c && !done) { begin(+c.dataset.i); end(); }
      });
      window.addEventListener("resize", () => { if (currentGame === id && p) render(); });
    },
  };
  return NV[id];
}

function nvScreen(id, chips, modes, line, extra = "") {
  return `
    <div class="chips lvl-hide">${chips.map(([s, label]) => `<button class="chip" data-b="${s}" onclick="NV.${id}.start(${s})">${label}</button>`).join("")}</div>
    <div class="stat-pills"><div class="seg nv-seg" id="${id}-modes">${modes.map(([m, label]) =>
      `<button class="seg-btn" data-m="${m}" onclick="NV.${id}.setMode(${m})"><span class="ng-sw ${m === NV_X ? "" : "fill nv-clue c" + m}">${m === NV_X ? "✕" : ""}</span>${label}</button>`).join("")}</div></div>
    ${extra}
    <div class="board-wrap"><table class="ng-board nv-board" id="${id}-board" role="presentation"></table></div>
    <p class="hint-explain" id="${id}-explain" aria-live="polite"></p>
    <div class="toolbar">
      <button class="btn ghost small" onclick="NV.${id}.undo()">${ICONS.undo} Annuler</button>
      <button class="btn ghost small" onclick="NV.${id}.hint()">${ICONS.bulb} Indice</button>
      <button class="btn ghost small" onclick="NV.${id}.clear()">${ICONS.erase} Tout effacer</button>
      <button class="btn ghost small lvl-hide" onclick="NV.${id}.fresh()">${ICONS.refresh} Nouvelle grille</button>
    </div>
    <p class="hint-line">${line}</p>`;
}
const NV_GOALS = ["Sans indice", "Deux indices au plus", "Terminer la grille"];
const NV_HINT_RULE = "<b>Indice</b> montre d’abord la prochaine case à déduire ; touchez-le encore pour l’explication, puis une troisième fois pour la remplir (3 étoiles seulement sans indice).";

const NC_GAME = nvGame({
  id: "nonocouleur", sizes: [5, 8, 10, NC_DRAW], margins: 20, names: NV_NAMES.nonocouleur,
  make: (size, cfg, last) => size === NC_DRAW ? ncDrawing(cfg && cfg.img !== undefined ? cfg.img : ncPickDrawing(last)) : ncGenerate(size),
  reason: (p, cur) => nvNonoReason(p, cur, "nonocouleur"),
  pts: s => NC_CFG[s].pts,
  title: p => p.img === undefined ? "Mosaïque de couleurs terminée" : "Dessin révélé",
  won: p => { if (p.img === undefined) return ""; state.drawings[p.img] = 1; return `Vous avez révélé ${NC_DRAWINGS[p.img][0]}. `; },
  info: s => s === NC_DRAW ? `Dessins déjà trouvés : ${NC_DRAWINGS.filter((_, i) => state.drawings[i]).length} sur ${NC_DRAWINGS.length}` : "",
});
LQ.register({
  id: "nonocouleur",
  title: "Nonogram couleurs",
  short: "Couleurs",
  desc: "Des blocs colorés et des dessins à révéler",
  hue: "#e39a86",
  recordLabel: v => `Record : ${v}×${v}`,
  init: NC_GAME.init,
  levelInfo: cfg => ({ what: cfg.size === NC_DRAW ? "Un dessin 10×10 à révéler, en trois couleurs" : `Un nonogram ${cfg.size}×${cfg.size} en ${NC_CFG[cfg.size].k === 2 ? "deux" : "trois"} couleurs`, goals: NV_GOALS }),
  rules: [
    "Comme au nonogram, les nombres en marge donnent, dans l’ordre, la longueur des blocs de chaque ligne et de chaque colonne. Ici, chaque nombre a aussi une <b>couleur</b> : celle de son bloc.",
    "Deux blocs de la <b>même couleur</b> sont séparés par au moins une case blanche. Deux blocs de <b>couleurs différentes</b> peuvent se toucher.",
    "Choisissez une couleur au-dessus de la grille, puis touchez ou glissez. <b>Croix</b> marque les cases blanches. Touchez une case marquée pour l’effacer.",
    "Chaque couleur a aussi sa forme (carré, rond, feuille), pour la reconnaître sans se fier à la teinte.",
    "<b>Dessins</b> propose des images à découvrir, d’abord celles que vous n’avez pas encore trouvées.",
    NV_HINT_RULE,
  ],
  screen: nvScreen("nonocouleur", [[5, "Facile · 5×5"], [8, "Moyen · 8×8"], [10, "Difficile · 10×10"], [NC_DRAW, "Dessins · 10×10"]],
    [[1, "Jaune"], [2, "Rouge"], [3, "Vert"], [NV_X, "Croix"]],
    "Deux blocs de même couleur sont séparés par au moins une case blanche ; deux blocs de couleurs différentes peuvent se toucher.",
    `<p class="goals lvl-hide" id="nonocouleur-info"></p>`),
  setup: NC_GAME.setup,
});

const NY_GAME = nvGame({
  id: "nonomystere", sizes: [5, 8, 10], margins: 16, names: NV_NAMES.nonomystere,
  make: nyGenerate, reason: (p, cur) => nvNonoReason(p, cur, "nonomystere"),
  pts: s => NY_CFG[s].pts, title: () => "Mystère résolu",
});
LQ.register({
  id: "nonomystere",
  title: "Nonogram mystère",
  short: "Mystère",
  desc: "Certains indices sont cachés par un « ? »",
  hue: "#c3a6e0",
  recordLabel: v => `Record : ${v}×${v}`,
  init: NY_GAME.init,
  levelInfo: cfg => ({ what: `Un nonogram ${cfg.size}×${cfg.size} aux indices en partie cachés`, goals: NV_GOALS }),
  rules: [
    "Comme au nonogram, les nombres en marge donnent, dans l’ordre, la longueur des blocs de cases noires, séparés par au moins une case blanche.",
    "Certains nombres sont remplacés par <b>?</b>. Chaque « ? » est <b>un seul bloc</b>, d’au moins une case, dont la longueur est à découvrir.",
    "« 2 ? » veut donc dire : un bloc de 2, puis un autre bloc de longueur inconnue, et rien d’autre.",
    "En croisant les lignes et les colonnes, chaque case se déduit : il n’y a jamais besoin de deviner.",
    NV_HINT_RULE,
  ],
  screen: nvScreen("nonomystere", [[5, "Facile · 5×5"], [8, "Moyen · 8×8"], [10, "Difficile · 10×10"]],
    [[1, "Noircir"], [NV_X, "Croix"]], "Chaque « ? » cache la longueur d’un seul bloc, d’au moins une case."),
  setup: NY_GAME.setup,
});

const MO_GAME = nvGame({
  id: "mosaique", sizes: [6, 8, 10, 12], margins: 0, names: ["blanche", "noire"],
  make: moGenerate, reason: (p, cur) => moSteps(p, cur, true, true),
  pts: s => MO_CFG[s].pts, title: () => "Mosaïque terminée",
});
LQ.register({
  id: "mosaique",
  title: "Mosaïque",
  desc: "Chaque nombre compte les cases noires autour",
  hue: "#a9cf9a",
  recordLabel: v => `Record : ${v}×${v}`,
  init: MO_GAME.init,
  levelInfo: cfg => ({ what: `Une mosaïque ${cfg.size}×${cfg.size}`, goals: NV_GOALS }),
  rules: [
    "Un cousin du nonogram, avec les nombres dans la grille. Chaque nombre indique combien de cases sont noires dans le carré 3×3 dont il est le centre, <b>sa propre case comprise</b>.",
    "Une case qui porte un nombre peut donc être noire ou blanche, comme les autres.",
    "Au bord, le carré est coupé : un nombre dans un coin ne compte que 4 cases, et 6 le long d’un côté.",
    "Commencez par les extrêmes : un 0 ou un 9, un 4 dans un coin, un 6 sur un bord. Un nombre s’estompe quand tout est décidé autour de lui.",
    NV_HINT_RULE,
  ],
  screen: nvScreen("mosaique", [[6, "Facile · 6×6"], [8, "Moyen · 8×8"], [10, "Difficile · 10×10"], [12, "Expert · 12×12"]],
    [[1, "Noircir"], [NV_X, "Croix"]], "Chaque nombre compte les cases noires du carré 3×3 qui l’entoure, sa propre case comprise."),
  setup: MO_GAME.setup,
});
