// Glyphs -> paragraphs, lines, note marks and notes. Every glyph ends with a fate (body, ref, note, num, head), so that
// verificar.mjs can tell whether any letter was lost; what does not fit goes to `warn`.
export const mode = (a) => {
  const c = {};
  let b = null;
  for (const v of a) {
    c[v] = (c[v] || 0) + 1;
    if (b === null || c[v] > c[b]) b = v;
  }
  return b === null ? null : +b;
};
export const isSp = (c) => /^[\s\u00a0]*$/.test(c);

export function modelo(d) {
  const warn = [],
    G = [];
  d.pages.forEach((p, pi) =>
    p.gl.forEach((g) => {
      G.push({
        c: g[0],
        x: g[1],
        y: g[2],
        w: g[3],
        s: g[4],
        f: p.fonts[g[5]],
        col: g[6],
        mc: g[7],
        p: pi,
        fate: null,
      });
    }),
  );
  const byPage = d.pages.map((_, i) => G.filter((g) => g.p == i));
  // underline / strike from thin shapes; links from annotation boxes
  d.pages.forEach((p, pi) => {
    for (const s of p.shapes) {
      if (s[3] > 2.5 || (Math.abs(s[2] - 144) < 1 && s[0] < 86)) continue;
      for (const g of byPage[pi]) {
        const m = g.x + g.w / 2;
        if (m < s[0] - 0.5 || m > s[0] + s[2] + 0.5) continue;
        const dy = s[1] + s[3] / 2 - g.y;
        if (dy > -3 && dy <= 0.2) g.u = 1;
        else if (dy > 2 && dy < g.s * 0.45) g.strike = 1;
      }
    }
    for (const l of p.links)
      for (const g of byPage[pi]) {
        const m = g.x + g.w / 2;
        if (m >= l.r[0] - 0.3 && m <= l.r[2] + 0.3 && g.y >= l.r[1] - 1 && g.y <= l.r[3])
          g.href = l.url || "#" + JSON.stringify(l.dest);
      }
  });
  // body paragraphs, from the document's own tree
  const P = [];
  const flat = (n) => n.k.flatMap((k) => (k.k ? flat(k) : [k]));
  const walk = (n) => {
    const deep = n.k.some(
      (k) => k.k && ["P", "L", "LI", "H1", "H2", "H3", "H4", "Table", "TR", "TD", "Document", "Sect", "Div"].includes(k.S),
    );
    if (!deep && n.S != "Document") {
      P.push({ ids: flat(n) });
      return;
    }
    if (n.k.some((k) => !k.k)) P.push({ ids: n.k.filter((k) => !k.k) });
    for (const k of n.k) if (k.k) walk(k);
  };
  d.tree.forEach(walk);
  const key = (p, m) => p + ":" + m,
    idx = {};
  for (const g of G) if (g.mc !== null) (idx[key(g.p, g.mc)] ??= []).push(g);
  for (const q of P) {
    q.g = [];
    q.img = [];
    const seen = new Set();
    for (const k of q.ids) {
      const kk = key(k.p, k.id);
      if (seen.has(kk)) continue;
      seen.add(kk);
      for (const g of idx[kk] || []) {
        if (g.fate) warn.push("glyph in two paragraphs");
        g.fate = "body";
        q.g.push(g);
      }
      for (const im of d.pages[k.p].images) if (im.mc === k.id) q.img.push({ ...im, p: k.p });
    }
  }
  for (const g of G)
    if (g.mc !== null && !g.fate) {
      g.fate = "lost";
    }
  const lost = G.filter((g) => g.fate == "lost" && !isSp(g.c));
  if (lost.length)
    warn.push(
      "tagged text outside the tree: " +
        lost
          .map((g) => g.c)
          .join("")
          .slice(0, 80),
    );
  // geometry of the document
  const bodyG = G.filter((g) => g.fate == "body" && !isSp(g.c));
  const size = mode(bodyG.map((g) => g.s));
  const lines = (q) => {
    const L = [];
    for (const g of q) {
      const l = L[L.length - 1];
      if (l && l.p == g.p && Math.abs(l.y - g.y) < 1) l.g.push(g);
      else if (l && l.p == g.p && g.s < l.s * 0.75 && Math.abs(g.y - l.y) < 8 && g.x > l.g[l.g.length - 1].x - 1) {
        g.sup = g.y > l.y ? 1 : -1;
        l.g.push(g);
      } // raised: 1º, Franco
      else if (l && l.p == g.p && l.s < g.s * 0.75 && Math.abs(g.y - l.y) < 8 && g.x > l.g[l.g.length - 1].x - 1) {
        for (const k of l.g) if (Math.abs(k.y - l.y) < 1) k.sup = 1;
        l.y = g.y;
        l.s = g.s;
        l.g.push(g);
      } else L.push({ p: g.p, y: g.y, s: g.s, g: [g] });
    }
    for (const l of L) {
      const n = l.g.filter((g) => !isSp(g.c));
      l.empty = !n.length;
      l.x0 = n.length ? Math.min(...n.map((g) => g.x)) : l.g[0].x;
      l.x1 = n.length ? Math.max(...n.map((g) => g.x + g.w)) : l.x0;
      l.f0 = l.g[0].x;
    }
    return L;
  };
  for (const q of P) q.lines = lines(q.g);
  const all = P.flatMap((q) => q.lines.filter((l) => !l.empty));
  const right = mode(all.map((l) => Math.round(l.x1))) || 510,
    left = Math.min(
      mode(
        P.flatMap((q) =>
          q.lines
            .slice(1)
            .filter((l) => !l.empty)
            .map((l) => Math.round(l.x0)),
        ),
      ) ?? 85,
      86,
    );
  const geo = { size, left, right };
  // untagged: running heads, page numbers, note marks, notes
  const notes = [];
  let open = null;
  d.pages.forEach((p, pi) => {
    const u = byPage[pi].filter((g) => g.mc === null);
    if (!u.length) return;
    const sep = p.shapes.find((s) => s[4] && s[3] < 1 && Math.abs(s[2] - 144) < 1 && s[0] < 87);
    const sepY = sep ? sep[1] : 0;
    const bl = P.flatMap((q) => q.lines.filter((l) => l.p == pi).map((l) => ({ q, l })));
    for (const g of u) if (g.y > p.h - 82 || g.y < 60) g.fate = "head";
    const rest = u.filter((g) => !g.fate);
    // marks in the text
    const up = rest.filter((g) => g.y > sepY);
    let runs = [];
    for (const g of up) {
      const r = runs[runs.length - 1],
        l = r && r[r.length - 1];
      if (l && Math.abs(l.y - g.y) < 0.5 && g.x - l.x - l.w < 0.6 && g.x >= l.x && !isSp(g.c) && !(g.x - l.x - l.w > 0.2))
        r.push(g);
      else if (!isSp(g.c)) runs.push([g]);
      else g.fate = "ref";
    }
    for (const r of runs) {
      const t = r.map((g) => g.c).join("");
      const y = r[0].y;
      let best = null;
      for (const { q, l } of bl) {
        const dy = y - l.y;
        if (dy > 1 && dy < 8 && r[0].x >= l.f0 - 12 && (!best || Math.abs(dy - 4.6) < Math.abs(best.dy - 4.6)))
          best = { q, l, dy };
      }
      // a letter drawn outside its paragraph's tag, on the same baseline (seen: ü): back to its place by position
      const same = bl.find(({ l }) => Math.abs(l.y - y) < 0.6 && r[0].x > l.f0 - 1);
      if (same && !/^\d+$/.test(t)) {
        const { q, l } = same;
        for (const g of r) {
          g.fate = "body";
          g.mended = 1;
          const at = l.g.findIndex((k) => k.x > g.x);
          l.g.splice(at < 0 ? l.g.length : at, 0, g);
          const j = q.g.indexOf(l.g[l.g.indexOf(g) - 1]);
          q.g.splice(j + 1, 0, g);
        }
        continue;
      }
      if (!/^\d+$/.test(t) || !best) {
        warn.push(`p${pi + 1}: untagged text "${t.slice(0, 60)}" y${y} s${r[0].s}`);
        r.forEach((g) => (g.fate = "??"));
        continue;
      }
      r.forEach((g) => (g.fate = "ref"));
      (best.q.refs ??= []).push({ t, g: r, line: best.l, x: r[0].x });
    }
    // the notes themselves
    const low = rest.filter((g) => g.y <= sepY);
    const ls = [];
    for (const g of low) {
      if (isSp(g.c) && !ls.length) continue;
      let l = ls.find((l) => Math.abs(l.y - g.y) < 0.8 && l.num == (g.s < 7.05 && g.s > 5.9 && /\d/.test(g.c) && l.num));
      if (!l) {
        l = { y: g.y, p: pi, g: [], num: false };
        ls.push(l);
      }
      l.g.push(g);
    }
    // number runs: 6pt digits raised ~3.96 at the left margin
    const nums = [];
    for (const l of ls) {
      const n = l.g.filter((g) => g.s < 7.1 && /\d/.test(g.c) && g.x < left + 16);
      if (n.length && n.length == l.g.filter((g) => !isSp(g.c) && g.x < left + 16).length && n[0].x < left + 2) {
        const r = [n[0]];
        for (const g of n.slice(1)) if (g.x - (r[r.length - 1].x + r[r.length - 1].w) < 0.3) r.push(g);
        nums.push({ t: r.map((g) => g.c).join(""), y: l.y, g: r });
      }
    }
    nums.sort((a, b) => b.y - a.y);
    const inNum = new Set(nums.flatMap((n) => n.g));
    const tl = {};
    for (const g of low)
      if (!inNum.has(g)) {
        const k = Object.keys(tl).find((k) => Math.abs(k - g.y) < 1.2);
        (tl[k ?? g.y] ??= []).push(g);
      }
    const T = Object.entries(tl)
      .map(([y, g]) => ({ y: +y, g, p: pi }))
      .sort((a, b) => b.y - a.y);
    // superscripts inside notes sit on their own baseline: merge into the line below
    for (let i = T.length - 1; i >= 0; i--) {
      const t = T[i],
        n = t.g.filter((g) => !isSp(g.c));
      if (n.length && n.every((g) => g.s < 7.1)) {
        const b = T[i + 1];
        if (b && t.y - b.y < 6) {
          t.g.forEach((g) => (g.sup = 1));
          for (const s of t.g) {
            const at = b.g.findIndex((g) => g.x >= s.x - 0.3 && !g.sup);
            b.g.splice(at < 0 ? b.g.length : at, 0, s);
          }
          T.splice(i, 1);
        }
      }
    }
    let k = -1;
    for (const l of T) {
      while (k + 1 < nums.length && nums[k + 1].y > l.y - 1 && l.y < nums[k + 1].y)
        notes.push((open = { n: nums[++k].t, g: [] }));
      if (!open) {
        warn.push(
          `p${pi + 1}: note text with no number: "${l.g
            .map((g) => g.c)
            .join("")
            .slice(0, 50)}"`,
        );
        l.g.forEach((g) => (g.fate = "??"));
        continue;
      }
      open.g.push(...l.g);
    }
    if (nums.length > k + 1) warn.push(`p${pi + 1}: number without text`);
    for (const n of nums) n.g.forEach((g) => (g.fate = "num"));
    for (const l of T) l.g.forEach((g) => (g.fate ??= "note"));
  });
  for (const n of notes) n.lines = lines(n.g);
  return { G, P, notes, geo, warn };
}
