// Rehace lo que un fondo grande necesita para aparecer rápido: su versión para celulares (assets/img/fondo-*-movil.*; Mastoraba no lleva)
// y su copia mínima, que va dentro de la página (_data/fondos.yaml). Después de cambiar uno de estos fondos:
// node script/fondos.mjs <libros|pano|mastoraba|anotaciones>
import { readFileSync, writeFileSync } from "node:fs";
import { herramientas } from "./comun.mjs";

const IMG = "assets/img/fondo-";
// movil: parte del ancho que queda, y alto. Más angosto que la pantalla no: en los celulares bajos el cuadro se agrandaría
const FONDOS = {
  libros: { grande: "libros-ancho-hd.avif", recortar: "libros-alto-hd.avif", movil: [1, 2695], avif: true, previa: [400, 40] },
  pano: { grande: "pano-ancho-hd.avif", recortar: "pano-alto-hd.avif", movil: [1, 2695], avif: true, previa: [400, 40] },
  mastoraba: { grande: "mastoraba.webp", previa: [200, 40] },
  anotaciones: { grande: "anotaciones-recortes.webp", movil: [0.45, 1875], previa: [280, 30] },
};
const nombre = process.argv[2];
const fondo = FONDOS[nombre];
if (!fondo) {
  console.error(`Usage: node script/fondos.mjs <${Object.keys(FONDOS).join("|")}>`);
  process.exit(1);
}

herramientas();
const { default: sharp } = await import("sharp");
const color = { chromaSubsampling: "4:4:4" };

if (fondo.movil) {
  const original = sharp(`${IMG}${fondo.recortar ?? fondo.grande}`);
  const { width, height } = await original.metadata();
  const [parte, alto] = fondo.movil;
  const ancho = Math.round(width * parte);
  const recorte = original.extract({ left: Math.round((width - ancho) / 2), top: 0, width: ancho, height }).resize({ height: alto, withoutEnlargement: true });
  await recorte.clone().webp({ quality: 78, effort: 6, smartSubsample: true }).toFile(`${IMG}${nombre}-movil.webp`);
  if (fondo.avif) await recorte.clone().avif({ quality: 55, effort: 7, ...color }).toFile(`${IMG}${nombre}-movil.avif`);
}

const [anchoPrevia, quality] = fondo.previa;
const previa = await sharp(`${IMG}${fondo.grande}`).resize(anchoPrevia).avif({ quality, effort: 9, ...color }).toBuffer();
const datos = readFileSync("_data/fondos.yaml", "utf8");
writeFileSync("_data/fondos.yaml", datos.replace(new RegExp(`^${nombre}: .*$`, "m"), () => `${nombre}: 'data:image/avif;base64,${previa.toString("base64")}'`));
console.log(`${nombre}: ${fondo.movil ? "versión para celulares y " : ""}copia mínima (${previa.length} bytes)`);
