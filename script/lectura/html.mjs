// Model -> blocks -> HTML of the chapter. The shape (verse, letters, quotations, centred lines) comes from the positions in
// the PDF; the characters are never changed. Numbers are points: they were set by looking at the 132 chapters.
import { isSp, mode } from "./modelo.mjs";

export const esc = (s) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\{(?=[{%])/g, "&#123;"); // {{ is Liquid

function blocks(m) {
  const { P, notes, geo } = m,
    { left: L, right: R } = geo,
    real = (q) => q.lines.filter((l) => !l.empty);
  const starts = {},
    ends = {};
  for (const q of P) {
    const r = real(q);
    if (r.length) {
      const x = Math.round(r[0].x0);
      starts[x] = (starts[x] || 0) + 1;
    }
    for (const l of r) {
      const e = Math.round(l.x1);
      ends[e] = (ends[e] || 0) + 1;
    }
  }
  const out = [];
  let blank = 0,
    prev = null;
  // a line ended by the author (verse, address): the next word would have fitted
  const breaks = (ls, Rm, ctr) => {
    const just = !ctr && ls.slice(0, -1).filter((l) => Math.abs(l.x1 - Rm) < 1.5).length >= Math.max(1, (ls.length - 1) * 0.5),
      min = ctr ? 32 : just ? 2.5 : 18;
    return ls.map((l, i) => {
      if (!i) return 0;
      const a = ls[i - 1],
        n = l.g.filter((g, k) => k >= l.g.findIndex((g) => !isSp(g.c)));
      let w = 0;
      const url = /www\.|:\/\//.test(
        n
          .slice(0, 30)
          .map((g) => g.c)
          .join(""),
      );
      for (const g of n) {
        if (isSp(g.c)) break;
        w += g.w;
        if (!url && /[-–—\/?]/.test(g.c) && w > g.w * 1.5) break;
      }
      const room = ctr ? R - L - (a.x1 - a.x0) : Rm - a.x1,
        ref = a.refW || 0;
      if (room - ref - w - 3 > min && !(ends[Math.round(a.x1)] >= 5 && Math.round(a.x1) > L + 200)) return 1;
      return 0;
    });
  };
  // a small drawing set among the words belongs to the line it sits on
  for (const q of P)
    for (const im of q.img)
      if (im.h < 40)
        for (const k of P) {
          const l = real(k).find((l) => l.p == im.p && l.y > im.y && l.y < im.y + im.h * 0.7 && im.x > l.f0);
          if (l && !im.inline) {
            im.inline = 1;
            (k.refs ??= []).push({ line: l, x: im.x + im.w, im, g: [] });
          }
        }
  for (const q of P) {
    const ls = real(q);
    for (const im of q.img)
      if (!im.inline) {
        out.push({ t: "img", im });
        blank = 0;
      }
    if (!ls.length) {
      if (!q.img.length) blank++;
      continue;
    }
    for (const r of q.refs || []) r.line.refW = (r.line.refW || 0) + (r.x > r.line.x1 - 4 ? r.g.reduce((s, g) => s + g.w, 0) : 0);
    const vis = q.g.filter((g) => !isSp(g.c)),
      size = mode(vis.map((g) => g.s)),
      x0 = ls.map((l) => l.x0),
      x1 = ls.map((l) => l.x1 + (l.refW || 0)),
      mid = (L + R) / 2;
    const nP = P.filter((q) => q.lines.some((l) => !l.empty)).length,
      common = (x) =>
        Math.abs(x - L) < 3 ||
        Math.abs(x - L - 36) < 1.5 ||
        Math.abs(x - L - 28.5) < 1.5 ||
        [-1, 0, 1].reduce((s, d) => s + (starts[Math.round(x) + d] || 0), 0) > nP * 0.12;
    let al = "";
    if (
      ls.every(
        (l, i) =>
          Math.abs((l.x0 + l.x1) / 2 - mid) < 2.2 || (!i && Math.abs((l.x0 + l.x1) / 2 - mid - 18) < 1.5 && !common(l.x0)),
      ) &&
      x0.some((x) => x > L + 8) &&
      (ls.length > 1 || !common(x0[0]))
    )
      al = "c";
    else if (
      x1.every((x) => Math.abs(x - R) < 2.5) &&
      x0.every((x) => x > L + 50) &&
      (ls.length > 1 ? new Set(x0.map(Math.round)).size > 1 : !common(x0[0]) || x0[0] > L + 90)
    )
      al = "r";
    if (!al && size > geo.size * 1.25 && x0[0] > L + 70) al = "c";
    let ml = 0,
      fi = 0;
    if (!al) {
      if (ls.length > 1) {
        ml = Math.min(...x0.slice(1)) - L;
        fi = x0[0] - L - ml;
      } else {
        const x = x0[0] - L;
        const q2 = prev && prev.ml > 5 && Math.abs(prev.ml - x) < 2;
        if (x > 70 || q2 || (size < geo.size - 0.4 && x > 5)) ml = x;
        else fi = x;
      }
      if (ml < 5) ml = 0;
    }
    // right edge of this paragraph: a shared one (indented quotation) or the page's
    const re = {};
    x1.slice(0, -1).forEach((x) => (re[Math.round(x)] = (re[Math.round(x)] || 0) + 1));
    const sh = Object.entries(re)
      .filter(([, n]) => n > 1)
      .sort((a, b) => b[1] - a[1])[0];
    const br =
      al == "r"
        ? ls.map((l, i) => {
            if (!i) return 0;
            const a = ls[i - 1];
            let w = 0;
            for (const g of l.g.slice(l.g.findIndex((g) => !isSp(g.c)))) {
              if (isSp(g.c)) break;
              w += g.w;
            }
            return a.x0 - L - w - 3 > 3 ? 1 : 0;
          })
        : breaks(ls, sh && +sh[0] > L + 200 ? +sh[0] + 0.5 : R, al == "c");
    const b = {
      t: "p",
      al,
      ml,
      fi,
      size,
      blank,
      bold: vis.every((g) => g.f.b),
      lines: ls,
      br,
      refs: q.refs || [],
      text: q.g
        .map((g) => g.c)
        .join("")
        .replace(/\s+/g, " ")
        .trim(),
    };
    const cuts = ls.map((l, i) => (i && br[i] && !al && l.x0 - L - ml > 10 ? i : 0)).filter(Boolean);
    if (cuts.length) {
      let s = 0;
      for (const e of [...cuts, ls.length]) {
        const lx = ls.slice(s, e);
        out.push({
          ...b,
          lines: lx,
          br: br.slice(s, e).map((v, i) => (i ? v : 0)),
          refs: b.refs.filter((r) => lx.includes(r.line)),
          blank: s ? 0 : blank,
          fi: lx[0].x0 - L - ml,
          text: lx
            .flatMap((l) => l.g)
            .map((g) => g.c)
            .join("")
            .replace(/\s+/g, " ")
            .trim(),
        });
        s = e;
      }
      prev = out[out.length - 1];
    } else {
      out.push(b);
      prev = b;
    }
    blank = 0;
  }
  // separators, and centred verse set line by line (same middle, different starts)
  for (const b of out)
    if (b.t == "p" && !b.al && b.lines.length == 1 && /^[\s*.\-–—_·•]+$/.test(b.text) && b.lines[0].x0 > L + 60)
      ((b.al = "c"), (b.ml = 0));
  const M = (b) =>
    b?.t == "p" && b.lines.length == 1 && b.lines[0].x0 > L + 20 && b.al != "r" ? (b.lines[0].x0 + b.lines[0].x1) / 2 : null;
  for (let i = 0; i < out.length; i++) {
    let j = i;
    while (j + 1 < out.length && M(out[i]) !== null && M(out[j + 1]) !== null && Math.abs(M(out[j + 1]) - M(out[i])) < 1.6) j++;
    if (
      j - i >= 1 &&
      new Set(out.slice(i, j + 1).map((b) => Math.round(b.lines[0].x0 / 3))).size > 1 &&
      Math.abs(M(out[i]) - (L + R) / 2) < 25
    )
      for (let k = i; k <= j; k++) {
        out[k].al = "c";
        out[k].ml = 0;
      }
    i = Math.max(i, j);
  }
  // epigraph set line by line against a right edge of its own
  const E = (b) => (b?.t == "p" && b.lines.length == 1 && b.lines[0].x0 > L + 60 && b.al != "c" ? b.lines[0].x1 : null);
  for (let i = 0; i < out.length; i++) {
    let j = i;
    while (E(out[i]) !== null && E(out[j + 1]) !== null && Math.abs(E(out[j + 1]) - E(out[i])) < 2.5) j++;
    if (j - i >= 2 && new Set(out.slice(i, j + 1).map((b) => Math.round(b.lines[0].x0 / 3))).size > 2)
      for (let k = i; k <= j; k++) {
        out[k].al = "r";
        out[k].ml = 0;
      }
    i = Math.max(i, j);
  }
  const N = notes.map((n) => {
    const ls = n.lines.filter((l) => !l.empty);
    if (!ls.length) return { n: n.n, paras: [] };
    const rr = Math.max(R, ...ls.map((l) => l.x1));
    const paras = [[ls[0]]],
      brs = [[0]];
    ls.slice(1).forEach((l, i) => {
      const a = ls[i];
      let w = 0;
      for (const g of l.g.slice(l.g.findIndex((g) => !isSp(g.c)))) {
        if (isSp(g.c)) break;
        w += g.w;
        if (/[-–\/?]/.test(g.c) && w > g.w * 1.5) break;
      }
      if (rr - a.x1 - w - 2.8 > 3) {
        paras.push([l]);
        brs.push([0]);
      } else {
        paras[paras.length - 1].push(l);
        brs[brs.length - 1].push(0);
      }
    });
    return { n: n.n, paras, brs };
  });
  return { blocks: out, notes: N };
}

// Letters of some lines -> HTML; opens and closes a, strong, em, u, sup in a fixed order
function inline(lines, br, refs, ctx) {
  const S = [];
  const sizes = {};
  lines.forEach((l) =>
    l.g.forEach((g) => {
      if (!g.sup && !isSp(g.c)) sizes[g.s] = (sizes[g.s] || 0) + 1;
    }),
  );
  const big =
    Math.max(
      ...Object.entries(sizes)
        .filter(([, n]) => n > 1)
        .map(([s]) => +s),
      0,
    ) || Math.max(...Object.keys(sizes).map(Number));
  lines.forEach((l, i) => {
    const rf = refs.filter((r) => r.line === l).sort((a, b) => a.x - b.x);
    let k = 0;
    if (i && br[i]) S.push({ raw: "<br>" });
    let last = null;
    l.g.forEach((g) => {
      while (k < rf.length && g.x > rf[k].x - 0.3) {
        S.push(rf[k].im ? { raw: ctx.img(rf[k++].im, 1) } : { ref: rf[k++].t });
        last = null;
      }
      if (last && !isSp(last.c) && !isSp(g.c) && g.x - last.x - last.w > 2.2 && !g.mended && !last.mended)
        S.push({ c: " ", st: S[S.length - 1].st });
      const up = /\p{Lu}/u.test(g.c);
      S.push({
        c: g.c,
        st:
          (g.href ? "a" : "") +
          (g.f.b && !ctx.bold ? "b" : "") +
          (g.f.i ? "i" : "") +
          (g.u && !g.href ? "u" : "") +
          (g.strike ? "k" : "") +
          (g.sup == 1 ? "s" : g.sup == -1 ? "z" : "") +
          (!g.sup && up && g.s < big * 0.93 && g.s > big * 0.65 ? "v" : ""),
        href: g.href,
      });
      last = g;
    });
    while (k < rf.length) S.push(rf[k].im ? { raw: ctx.img(rf[k++].im, 1) } : { ref: rf[k++].t });
  });
  // spaces take the style of their neighbours, so that <i>a</i> <i>b</i> becomes one run
  for (let i = 0; i < S.length; i++)
    if (S[i].c && isSp(S[i].c)) {
      let j = i;
      while (j < S.length && S[j].c && isSp(S[j].c)) j++;
      const a = S[i - 1]?.st,
        b = S[j]?.st;
      const st = a !== undefined && a === b && S[i - 1].href === S[j].href ? a : "";
      for (let k = i; k < j; k++) {
        S[k].st = st;
        S[k].href = st.includes("a") ? S[i - 1].href : undefined;
      }
      i = j - 1;
    }
  // a single smaller capital before lower case is a stray size, not small capitals
  for (let i = 0; i < S.length; i++)
    if (S[i].st?.includes("v") && !S[i - 1]?.st?.includes("v") && /\p{Ll}/u.test(S[i + 1]?.c || ""))
      S[i].st = S[i].st.replace("v", "");
  const T = { b: "strong", i: "em", u: "u", k: "s", s: "sup", z: "sub" };
  let h = "",
    open = [];
  const close = (n) => {
    while (open.length > n) {
      const o = open.pop();
      h += o.k == "a" ? "</a>" : o.k == "v" ? "</span>" : `</${T[o.k]}>`;
    }
  };
  for (const s of S) {
    if (s.raw) {
      close(0);
      h = s.raw == "<br>" ? h.replace(/\s+$/, "") + s.raw + "\n" : h + s.raw;
      continue;
    }
    if (s.ref !== undefined) {
      close(0);
      h += ctx.ref(s.ref);
      continue;
    }
    const want = [...(s.st || "")].map((k) => ({ k, href: k == "a" ? s.href : undefined }));
    let n = 0;
    while (n < open.length && n < want.length && open[n].k == want[n].k && open[n].href == want[n].href) n++;
    close(n);
    for (const w of want.slice(n)) {
      h += w.k == "a" ? `<a href="${esc(w.href)}">` : w.k == "v" ? '<span class="versalita">' : `<${T[w.k]}>`;
      open.push(w);
    }
    h += esc(s.c);
  }
  close(0);
  return h
    .replace(/[ \u2009]*<br>\n[ ]*/g, "<br>\n")
    .replace(/ {2,}/g, " ")
    .trim();
}

export const norm = (s) =>
  s
    .toLowerCase()
    .normalize("NFKC")
    .replace(/^\s*(cap[ií]tulo\s*)?\d+\s*[:.)]\s*/, "")
    .replace(/[“”«»"'‘’.:;,\s]/g, "");

// `nombre` names the pictures: /assets/img/capitulos/<nombre>-1., with no extension; convertir.mjs saves them and adds it
export function html(m, title, nombre) {
  const B = blocks(m),
    { geo } = m,
    fotos = [];
  const img = (im, chica) => {
    const src = `/assets/img/capitulos/${nombre}-${fotos.push(im)}.`;
    return chica
      ? `<img class="signo" src="${src}" alt="" width="${im.pw}" height="${im.ph}">`
      : `<figure>{% include imagen.html src="${src}" alt="" lazy=true sizes="(min-width: 48rem) 40rem, 100vw" %}</figure>`;
  };
  const seen = {};
  const ref = (t) => {
    seen[t] = (seen[t] || 0) + 1;
    return `<sup class="llamada"><a href="#nota-${t}"${seen[t] > 1 ? "" : ` id="llamada-${t}"`}>${t}</a></sup>`;
  };
  let bs = B.blocks,
    titleP = null;
  const fp = bs.filter((b) => b.t == "p");
  // the chapter's own title heads the page; it leaves the text only if it opens it and says the same
  if (title && fp.length) {
    let acc = "",
      used = [];
    for (const b of fp.slice(0, 4)) {
      acc += b.text + " ";
      used.push(b);
      if (norm(acc) == norm(title) && !used.some((u) => u.refs.length)) {
        titleP = used;
        break;
      }
      if (!norm(title).startsWith(norm(acc))) break;
    }
  }
  const kept = bs.filter((b) => !titleP?.includes(b));
  const ps = kept.filter((b) => b.t == "p");
  const plain = ps.filter((b) => !b.al && !b.ml);
  const sep = plain.length > 3 && plain.slice(1).filter((b) => b.blank).length > plain.length * 0.6;
  let h = "";
  kept.forEach((b, i) => {
    if (b.t == "img") {
      h += img(b.im) + "\n";
      return;
    }
    const c = [];
    if (b.al) c.push(b.al == "c" ? "centro" : "derecha");
    if (b.ml) {
      c.push(b.ml > 70 ? "verso" : "cita");
      if (b.fi > 8 && b.lines.length > 1) c.push("sangrada");
    }
    if (!b.al && !b.ml && b.fi < 5) c.push(b.fi < -5 ? "francesa" : "sin-sangria");
    if (b.blank && i && !(sep && !b.al && !b.ml && b.blank == 1)) c.push("aire");
    const head = (b.bold && b.text.length < 160 && b.lines.length < 4) || b.size > geo.size * 1.25;
    const inner = inline(b.lines, b.br, b.refs, { ref, img, bold: head && b.bold });
    if (b.size > geo.size * 1.25) c.push("grande");
    const cl =
      (c.length ? ` class="${c.join(" ")}"` : "") +
      (b.ml > 70 ? ` style="--x:${Math.round((b.ml / (geo.right - geo.left)) * 100)}%"` : "");
    h += head ? `<h2${cl}>${inner}</h2>\n` : `<p${cl}>${inner}</p>\n`;
  });
  let nt = "";
  if (B.notes.length) {
    nt =
      '<section class="notas" aria-label="Notas">\n<h2>Notas</h2>\n<ol>\n' +
      B.notes
        .map(
          (n) =>
            `<li id="nota-${n.n}" value="${n.n}">${n.paras.map((p, i) => "<p>" + inline(p, n.brs[i], [], { ref }) + (i == n.paras.length - 1 ? ` <a class="volver" href="#llamada-${n.n}" aria-label="Volver al texto">↩</a>` : "") + "</p>").join("")}</li>`,
        )
        .join("\n") +
      "\n</ol>\n</section>\n";
  }
  const url = (s) =>
    s.replace(/(<a [^]*?<\/a>)|https?:\/\/[^\s<]+/g, (m, a) => {
      if (a) return a;
      const u = m.replace(/[.,;:)\]]+$/, "");
      return `<a href="${u}">${u}</a>` + m.slice(u.length);
    });
  return { texto: url(h) + url(nt), fotos };
}
