// Imágenes de los enlaces compartidos (_includes/compartir.html), en assets/img/compartir/: JPG de 1200x630 y menos de 300 KB, lo que aceptan todas las aplicaciones.
// Las tapas y las fotos van enteras, sobre un fondo borroso hecho con ellas mismas; los cuadros llenan la imagen. Los originales no se tocan.
//   node script/compartir.mjs                (también la corre script/revisar.mjs; no rehace las que ya están)
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { herramientas } from "./comun.mjs";

herramientas();
const { default: sharp } = await import("sharp");

const ANCHO = 1200,
  ALTO = 630,
  MAXIMO = 290_000;
const leer = (f) => readFileSync(f, "utf8");
const campo = (texto, k) => texto.match(new RegExp(`^ *${k}: *(.+)$`, "m"))?.[1].trim().replace(/^(['"])(.*)\1.*$/, "$2");

// Un libro sin url todavía no tiene página
const tapas = leer("_data/books.yaml")
  .split(/^- /m)
  .filter((b) => campo(b, "url"))
  .map((b) => campo(b, "tapa"));
const paginas = readdirSync(".").filter((f) => /\.(html|md)$/.test(f));
const deCuentos = readdirSync("_posts").map((f) => campo(leer(`_posts/${f}`), "image"));
const dePaginas = paginas.map((f) => campo(leer(f), "compartir"));
const enteras = new Set([...tapas, ...dePaginas.filter((s) => s && !s.includes("/fondo-"))]);
const todas = new Set([...tapas, ...deCuentos, ...dePaginas].filter((s) => s?.startsWith("/assets/img/")));

async function llena(foto, src) {
  // En los fondos de / y /panoramica/, la parte de los símbolos
  const { data, info } = await sharp(foto).resize(ANCHO, ALTO, { fit: "outside" }).toBuffer({ resolveWithObject: true });
  const lugar = src.includes("/fondo-") ? 0.28 : 0.5;
  const left = Math.round((info.width - ANCHO) / 2),
    top = Math.round((info.height - ALTO) * lugar);
  return sharp(data).extract({ left, top, width: ANCHO, height: ALTO });
}

async function entera(foto) {
  const { data, info } = await sharp(foto).resize({ width: 1136, height: 566, fit: "inside" }).toBuffer({ resolveWithObject: true });
  const { width, height } = info,
    left = Math.round((ANCHO - width) / 2),
    top = Math.round((ALTO - height) / 2);
  const capa = (w, h, alpha) => ({ create: { width: w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha } } });
  const sombra = await sharp(capa(ANCHO, ALTO, 0))
    .composite([{ input: capa(width, height, 0.55), left, top: top + 6 }])
    .png()
    .toBuffer();
  return sharp(foto)
    .resize(ANCHO, ALTO, { fit: "cover" })
    .blur(40)
    .modulate({ brightness: 0.85 })
    .composite([{ input: await sharp(sombra).blur(14).toBuffer() }, { input: data, left, top }]);
}

mkdirSync("assets/img/compartir", { recursive: true });
await Promise.all(
  [...todas].map(async (src) => {
    // El mismo nombre que arma _includes/compartir.html
    const archivo = `assets/img/compartir/${src.split("/").pop().split(".")[0].replace(/ /g, "-")}.jpg`;
    if (existsSync(archivo)) return;
    const foto = await sharp(`.${src}`).rotate().flatten({ background: "#fff" }).png().toBuffer();
    const imagen = await (await (enteras.has(src) ? entera(foto) : llena(foto, src))).png().toBuffer();
    let calidad = 88,
      datos;
    do datos = await sharp(imagen).jpeg({ quality: (calidad -= 4), mozjpeg: true }).toBuffer();
    while (datos.length > MAXIMO && calidad > 40);
    writeFileSync(archivo, datos);
  }),
);
console.log(`${todas.size} para compartir`);
