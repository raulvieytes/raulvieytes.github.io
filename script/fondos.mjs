// Copias mínimas de los fondos, que van dentro de la página y se ven mientras llega el grande (_data/fondos.yaml).
//   node script/fondos.mjs                              las de todos (también la corre script/revisar.mjs)
//   node script/fondos.mjs <libros|pano|anotaciones>    además rehace su versión para celulares: después de cambiar ese fondo
//   node script/fondos.mjs rostro                       además hace las tres versiones con el cuadro entero (ENTEROS): así se agrega un fondo nuevo
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { herramientas } from "./comun.mjs";

const IMG = "assets/img/fondo-";
// parte: del ancho que queda, y alto. Más angosto que la pantalla no: en los celulares bajos el cuadro se agrandaría
const MOVILES = {
  libros: { de: "libros-alto-hd.avif", parte: 1, alto: 2695, avif: true },
  pano: { de: "pano-alto-hd.avif", parte: 1, alto: 2695, avif: true },
  anotaciones: { de: "anotaciones-recortes.webp", parte: 0.45, alto: 1875 },
};
// Fondos con el cuadro entero, sin recortar ni retocar: nombre y original
const ENTEROS = { rostro: "cuadro 14.jpg" };
const nombre = process.argv[2];
const validos = [...Object.keys(MOVILES), ...Object.keys(ENTEROS)];
if (nombre && !validos.includes(nombre)) throw Error(`no background "${nombre}"; valid: ${validos.join(", ")}`);

herramientas();
const { default: sharp } = await import("sharp");
const color = { chromaSubsampling: "4:4:4" };

if (ENTEROS[nombre]) {
  const original = await sharp(`assets/img/${ENTEROS[nombre]}`).rotate().toBuffer();
  const version = async ([v, ancho]) => {
    const s = sharp(original).resize(ancho, null, { withoutEnlargement: true });
    const archivo = `${IMG}${nombre}-${v}`;
    await s.clone().avif({ quality: 50, effort: 6, ...color }).toFile(`${archivo}.avif`);
    await s.clone().webp({ quality: 72, effort: 6, smartSubsample: true }).toFile(`${archivo}.webp`);
  };
  await Promise.all(Object.entries({ "ancho-hd": 2400, "alto-hd": 1800, movil: 1300 }).map(version));
} else if (nombre) {
  const { de, parte, alto, avif } = MOVILES[nombre];
  const original = sharp(IMG + de);
  const { width, height } = await original.metadata();
  const ancho = Math.round(width * parte);
  const movil = original.extract({ left: Math.round((width - ancho) / 2), top: 0, width: ancho, height }).resize({ height: alto, withoutEnlargement: true });
  await movil.clone().webp({ quality: 78, effort: 6, smartSubsample: true }).toFile(`${IMG}${nombre}-movil.webp`);
  if (avif) await movil.clone().avif({ quality: 55, effort: 7, ...color }).toFile(`${IMG}${nombre}-movil.avif`);
}

// Los que cubren la pantalla llevan más detalle que los que se repiten en chico (mosaico)
const fondos = { libros: [`${IMG}libros-ancho-hd.avif`, 400], pano: [`${IMG}pano-ancho-hd.avif`, 400], linktree: [`${IMG}linktree.webp`, 150] };
for (const k of Object.keys(ENTEROS)) fondos[k] = [`${IMG}${k}-ancho-hd.avif`, 400];
for (const f of readdirSync("_libros")) {
  const pagina = readFileSync(`_libros/${f}`, "utf8");
  const campo = (k) => pagina.match(new RegExp(`^${k}: *'?([^'\\n]+)`, "m"))?.[1].trim();
  if (campo("fondo_imagen")) fondos[campo("carpeta")] = [`.${campo("fondo_imagen")}`, campo("mosaico") ? 120 : 240];
}
const lineas = await Promise.all(
  Object.entries(fondos).map(async ([k, [archivo, ancho]]) => {
    const previa = await sharp(archivo).resize(ancho).avif({ quality: 38, effort: 9, ...color }).toBuffer();
    return `${k}: 'data:image/avif;base64,${previa.toString("base64")}'\n`;
  }),
);
writeFileSync(
  "_data/fondos.yaml",
  "# Copia mínima de cada fondo, dentro de la página, que se ve mientras llega el grande. La escribe script/fondos.mjs: no editar a mano.\n# La usan _includes/fondo-cuadro.html, _layouts/libro.html (por la carpeta del libro) y linktree.html\n" + lineas.join(""),
);
console.log(`${lineas.length} fondos`);
