// PDF chapters -> reading pages in _capitulos/<libro>/. From the root (see "Reading pages of the chapters" in AGENTS.md):
//   npm install --no-save --no-package-lock pdfjs-dist@4.10.38 sharp
//   node script/lectura/convertir.mjs kelper                             every chapter of the index that has no page yet
//   node script/lectura/convertir.mjs kelper capitulo-3.pdf --reemplazar  that one again: loses its hand corrections
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import sharp from "sharp";
import { capitulos, indice, orden } from "./capitulos.mjs";
import { glifos } from "./glifos.mjs";
import { html } from "./html.mjs";
import { modelo } from "./modelo.mjs";

const args = process.argv.slice(2);
const reemplazar = args.includes("--reemplazar");
const [libro, ...pedidos] = args.filter((a) => a !== "--reemplazar");
if (!libro || (reemplazar && !pedidos.length))
  throw Error("usage: convertir.mjs <libro> [a.pdf …] [--reemplazar, only with names]");

const { permalink, capitulos: lista } = indice(libro);
for (const p of pedidos) if (!lista.some((c) => c.pdf === p)) throw Error(`${p} is not in the index of the book`);
const hechos = capitulos(libro);

// Address of a chapter: its title in lower case without accents, cut at 50 letters, never ending in a loose "de" or "y"
const slug = (titulo) => {
  const palabras = titulo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .match(/[a-z0-9]+/g);
  let s = palabras.shift();
  while (palabras.length && s.length + 1 + palabras[0].length <= 50) s += "-" + palabras.shift();
  return palabras.length
    ? s.replace(/(-(a|al|como|con|de|del|e|el|en|es|la|las|lo|los|ni|no|o|por|que|se|si|su|un|una|y))+$/, "")
    : s;
};

// The picture as it is inside the PDF, at most 1600 px wide; the ones that are not JPEG become WebP
async function imagen(pdf, im, nombre) {
  const raw = readFileSync(pdf);
  for (const m of raw.toString("latin1").matchAll(/\/Subtype \/Image([^>]*?)>> stream\r?\n/g)) {
    const dato = (k) => +(m[1].match(new RegExp(`/${k} (\\d+)`)) || [])[1];
    if (dato("Width") !== im.pw || dato("Height") !== im.ph) continue;
    const inicio = m.index + m[0].length,
      datos = raw.subarray(inicio, inicio + dato("Length"));
    const jpg = /DCTDecode/.test(m[1]);
    const src = `/assets/img/capitulos/${nombre}.${jpg ? "jpg" : "webp"}`;
    mkdirSync("assets/img/capitulos", { recursive: true });
    if (jpg && im.pw <= 1600) writeFileSync("." + src, datos);
    else if (jpg)
      await sharp(datos)
        .resize(1600)
        .jpeg({ quality: 82, mozjpeg: true })
        .toFile("." + src);
    else {
      const px = inflateSync(datos);
      const foto = sharp(px, { raw: { width: im.pw, height: im.ph, channels: px.length / im.pw / im.ph } });
      await foto.webp(im.pw < 100 ? { lossless: true } : { quality: 88 }).toFile("." + src);
    }
    return src;
  }
  throw Error(`${pdf}: picture not found`);
}

let guardadas = 0;
for (const c of lista.filter((c) => (pedidos.length ? pedidos.includes(c.pdf) : true))) {
  const hecho = hechos.find((h) => h.pdf === c.pdf);
  if (hecho && !reemplazar) {
    if (pedidos.length) console.log(`${hecho.archivo} exists: left as it is (--reemplazar converts it again)`);
    continue;
  }
  const pdf = `assets/pdf/${libro}/${c.pdf}`;
  const m = modelo(await glifos(pdf));
  const n = orden(c.pdf);
  let { texto, fotos } = html(m, c.titulo, `${libro}-${n}`);
  for (const [i, im] of fotos.entries()) {
    const nombre = `${libro}-${n}-${i + 1}`;
    texto = texto.replace(`/assets/img/capitulos/${nombre}."`, (await imagen(pdf, im, nombre)) + '"');
    guardadas++;
  }
  const s = slug(c.titulo);
  const archivo = hecho?.archivo ?? `_capitulos/${libro}/${s.startsWith(n) ? s : `${n}-${s}`}.html`;
  const url = hecho?.permalink ?? `${permalink}${s}/`;
  if (!hecho && (existsSync(archivo) || capitulos(libro).some((h) => h.permalink === url)))
    throw Error(`${url} is taken by another chapter`);
  mkdirSync(`_capitulos/${libro}`, { recursive: true });
  writeFileSync(archivo, `---\nlibro: ${libro}\npdf: ${c.pdf}\npermalink: ${url}\n---\n${texto}`);
  console.log(archivo, ...m.warn.map((w) => `\n  LOOK: ${w}`));
}
if (guardadas) console.log(`${guardadas} picture(s): write their alt="" text by hand, then run script/imagenes.mjs`);
