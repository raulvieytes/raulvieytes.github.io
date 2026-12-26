// A PDF chapter -> the HTML of its reading page and its pictures, in memory. Used by script/libro.mjs and script/cuento.mjs
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { inflateSync } from "node:zlib";
import { herramientas } from "../comun.mjs";
import { glifos } from "./glifos.mjs";
import { html } from "./html.mjs";
import { isSp, modelo } from "./modelo.mjs";

herramientas();
const { default: sharp } = await import("sharp");

// The picture as it is inside the PDF, at most 1600 px wide; the ones that are not JPEG become WebP
async function imagen(pdf, im, nombre) {
  const raw = readFileSync(pdf);
  for (const m of raw.toString("latin1").matchAll(/\/Subtype \/Image([^>]*?)>> stream\r?\n/g)) {
    const dato = (k) => +(m[1].match(new RegExp(`/${k} (\\d+)`)) || [])[1];
    if (dato("Width") !== im.pw || dato("Height") !== im.ph) continue;
    const inicio = m.index + m[0].length,
      crudo = raw.subarray(inicio, inicio + dato("Length"));
    const jpg = /DCTDecode/.test(m[1]);
    const src = `/assets/img/capitulos/${nombre}.${jpg ? "jpg" : "webp"}`;
    if (jpg)
      return {
        src,
        datos: im.pw <= 1600 ? crudo : await sharp(crudo).resize(1600).jpeg({ quality: 82, mozjpeg: true }).toBuffer(),
      };
    const px = inflateSync(crudo);
    const foto = sharp(px, { raw: { width: im.pw, height: im.ph, channels: px.length / im.pw / im.ph } });
    return { src, datos: await foto.webp(im.pw < 100 ? { lossless: true } : { quality: 88 }).toBuffer() };
  }
  throw Error(`${pdf}: picture not found`);
}

// The PDF read into paragraphs, or the reason why it cannot be
export async function leer(pdf) {
  const nombre = basename(pdf);
  let d;
  try {
    d = await glifos(pdf);
  } catch (e) {
    if (e.name === "PasswordException") throw Error(`${nombre} asks for a password: export it again without one`);
    if (e.name === "InvalidPDFException") throw Error(`${nombre} is not a PDF, or is damaged`);
    throw e;
  }
  const letras = d.pages.flatMap((p) => p.gl).filter((g) => !isSp(g[0]));
  if (letras.length < 20 * Math.min(d.pages.length, 3))
    throw Error(`${nombre} has no text: its pages are photos (a scan). The original document is needed (Word or Google Docs)`);
  const m = modelo(d);
  if (m.G.filter((g) => g.fate === "body" && !isSp(g.c)).length < letras.length / 2)
    throw Error(
      `${nombre} does not say where its paragraphs are. Open the original in Google Docs, choose File > Download > PDF, and use that file`,
    );
  return { d, m };
}

// `nombre` names the pictures. `fotos`: { src, datos }, to be written by whoever calls
export async function convertir(pdf, titulo, nombre) {
  const { m } = await leer(pdf);
  let { texto, fotos } = html(m, titulo, nombre);
  const guardar = [];
  for (const [i, im] of fotos.entries()) {
    const foto = await imagen(pdf, im, `${nombre}-${i + 1}`);
    texto = texto.replace(`/assets/img/capitulos/${nombre}-${i + 1}."`, `${foto.src}"`);
    guardar.push(foto);
  }
  return { texto, fotos: guardar, avisos: m.warn };
}
