// PDF -> every glyph drawn, with position, size, font, colour and the tagged paragraph (MCID) it belongs to; plus the document's own
// paragraph tree, read from the raw PDF objects, because Google Docs writes one entry per paragraph even when it crosses pages.
import { readFileSync } from "node:fs";
import { herramientas } from "../comun.mjs";

herramientas();
const { getDocument, OPS: O } = await import("pdfjs-dist/legacy/build/pdf.mjs");

const fuentes = new URL("standard_fonts/", import.meta.resolve("pdfjs-dist/package.json")).pathname;
const mul = (a, b) => [
  a[0] * b[0] + a[2] * b[1],
  a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3],
  a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4],
  a[1] * b[4] + a[3] * b[5] + a[5],
];
const hex = (a) =>
  typeof a[0] == "string" ? a[0] : "#" + [a[0], a[1], a[2]].map((x) => x.toString(16).padStart(2, "0")).join("");
const r2 = (x) => Math.round(x * 100) / 100;
// The document's paragraphs, from its structure elements
function tree(raw, pageOf) {
  const o = {},
    re = /(\d+) 0 obj\s*<<\/Type \/StructElem([\s\S]*?)>>\s*endobj/g;
  let m;
  while ((m = re.exec(raw))) {
    const b = m[2];
    const g = (k) => (b.match(new RegExp("/" + k + " (\\d+) 0 R")) || [])[1];
    const S = b.match(/\/S \/(\w+)/)[1],
      pg = g("Pg"),
      ki = b.indexOf("/K ");
    let ks = [];
    if (ki >= 0) {
      const t = b.slice(ki + 3),
        q = /<<\/Type \/MCR\s*\/Pg (\d+) 0 R\s*\/MCID (\d+)>>|<<[\s\S]*?>>|(\d+) 0 R|(\d+)/g;
      let k;
      const body = t.trim().startsWith("[") ? t.slice(0, t.lastIndexOf("]")) : t.split(/\n\/[A-Z]/)[0];
      while ((k = q.exec(body))) {
        if (k[1]) ks.push({ p: pageOf[k[1]], id: +k[2] });
        else if (k[3]) ks.push({ ref: k[3] });
        else if (k[4]) ks.push({ p: pageOf[pg], id: +k[4] });
      }
    }
    o[m[1]] = { S, ks };
  }
  const kids = (n) => ({ S: o[n].S, k: o[n].ks.map((x) => (x.ref ? (o[x.ref] ? kids(x.ref) : null) : x)).filter(Boolean) });
  const seen = new Set(Object.values(o).flatMap((e) => e.ks.map((k) => k.ref)));
  return Object.keys(o)
    .filter((n) => !seen.has(n))
    .map(kids);
}

export async function glifos(archivo) {
  const buf = readFileSync(archivo),
    doc = await getDocument({
      data: new Uint8Array(buf),
      verbosity: 0,
      fontExtraProperties: true,
      standardFontDataUrl: fuentes,
    }).promise;
  const out = { pages: [], tree: null },
    pageOf = {};
  for (let i = 1; i <= doc.numPages; i++) {
    const p = await doc.getPage(i);
    pageOf[p.ref.num] = i - 1;
    const ol = await p.getOperatorList();
    const fonts = [],
      fi = {},
      gl = [],
      shapes = [],
      images = [];
    let c = [1, 0, 0, 1, 0, 0],
      st = [],
      fill = "#000000",
      stroke = "#000000",
      F = null,
      sz = 0,
      tm = [1, 0, 0, 1, 0, 0],
      lx = 0,
      ly = 0,
      x = 0,
      cs = 0,
      ws = 0,
      hs = 1,
      mc = [],
      path_ = null;
    ol.fnArray.forEach((fn, k) => {
      const a = ol.argsArray[k];
      switch (fn) {
        case O.save:
          st.push([c, fill, stroke, F, sz]);
          break;
        case O.restore:
          if (st.length) [c, fill, stroke, F, sz] = st.pop();
          break;
        case O.transform:
          c = mul(c, a);
          break;
        case O.paintFormXObjectBegin:
          st.push([c, fill, stroke, F, sz]);
          if (a[0]) c = mul(c, a[0]);
          break;
        case O.paintFormXObjectEnd:
          [c, fill, stroke, F, sz] = st.pop();
          break;
        case O.setFillRGBColor:
          fill = hex(a);
          break;
        case O.setStrokeRGBColor:
          stroke = hex(a);
          break;
        case O.beginMarkedContentProps:
          mc.push(a[1]);
          break;
        case O.beginMarkedContent:
          mc.push(null);
          break;
        case O.endMarkedContent:
          mc.pop();
          break;
        case O.beginText:
          tm = [1, 0, 0, 1, 0, 0];
          lx = ly = x = 0;
          break;
        case O.setTextMatrix:
          tm = a[0].length ? [...a[0]] : [...a];
          lx = ly = x = 0;
          break;
        case O.moveText:
          lx += a[0];
          ly += a[1];
          x = lx;
          break;
        case O.setCharSpacing:
          cs = a[0];
          break;
        case O.setWordSpacing:
          ws = a[0];
          break;
        case O.setHScale:
          hs = a[0] / 100;
          break;
        case O.setFont: {
          if (!(a[0] in fi)) {
            const q = p.commonObjs.get(a[0]);
            const n = q.name.replace(/^[A-Z]{6}\+/, "");
            fi[a[0]] = fonts.length;
            fonts.push({ b: /bold/i.test(n) ? 1 : 0, i: /ital|obliq/i.test(n) ? 1 : 0 });
          }
          F = fi[a[0]];
          sz = a[1];
          break;
        }
        case O.showText:
          for (const g of a[0]) {
            if (typeof g == "number") {
              x -= ((g * sz) / 1000) * hs;
              continue;
            }
            if (!g) continue;
            const m = mul(c, tm),
              X = m[0] * x + m[2] * ly + m[4],
              Y = m[1] * x + m[3] * ly + m[5],
              s = Math.hypot(m[2], m[3]) * sz,
              w = (g.width * sz) / 1000;
            gl.push([g.unicode, r2(X), r2(Y), r2(w * Math.hypot(m[0], m[1])), r2(s), F, fill, mc.at(-1) ?? null]);
            x += (w + cs + (g.isSpace ? ws : 0)) * hs;
          }
          break;
        case O.constructPath:
          path_ = { b: [...(a[2] || [])] };
          break;
        case O.fill:
        case O.eoFill:
        case O.stroke:
        case O.fillStroke:
          if (path_) {
            const col = fn == O.stroke ? stroke : fill;
            const A = [path_.b[0], path_.b[1]],
              B = [path_.b[2], path_.b[3]],
              q = ([u, v]) => [c[0] * u + c[2] * v + c[4], c[1] * u + c[3] * v + c[5]];
            const [x0, y0] = q(A),
              [x1, y1] = q(B);
            if (col != "#ffffff")
              shapes.push([
                r2(Math.min(x0, x1)),
                r2(Math.min(y0, y1)),
                r2(Math.abs(x1 - x0)),
                r2(Math.abs(y1 - y0)),
                fn == O.stroke ? 1 : 0,
              ]);
          }
          path_ = null;
          break;
        case O.endPath:
        case O.clip:
          break;
        default:
          if ([O.paintImageXObject, O.paintInlineImageXObject, O.paintImageMaskXObject].includes(fn))
            images.push({
              x: r2(c[4]),
              y: r2(c[5]),
              w: r2(Math.hypot(c[0], c[1])),
              h: r2(Math.hypot(c[2], c[3])),
              pw: a[1],
              ph: a[2],
              mc: mc.at(-1) ?? null,
            });
          else if (
            [
              O.nextLine,
              O.setLeading,
              O.setLeadingMoveText,
              O.setTextRise,
              O.nextLineShowText,
              O.showSpacedText,
              O.setFillColorN,
              O.shadingFill,
            ].includes(fn)
          )
            throw Error("the PDF uses a drawing instruction that this converter does not know: " + fn);
      }
    });
    out.pages.push({
      w: p.view[2],
      h: p.view[3],
      fonts,
      gl,
      shapes,
      images,
      links: (await p.getAnnotations())
        .filter((a) => a.subtype == "Link")
        .map((a) => ({ r: a.rect.map(r2), url: a.unsafeUrl || a.url || null, dest: a.dest || null })),
    });
  }
  out.tree = tree(buf.toString("latin1"), pageOf);
  await doc.destroy();
  return out;
}
