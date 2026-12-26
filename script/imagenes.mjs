// Prepara las fotos del sitio: medidas, color de espera y copias livianas en assets/img/chicas/ (los originales no se tocan).
// Uso: node script/imagenes.mjs
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { herramientas } from "./comun.mjs";

herramientas();
const { default: sharp } = await import("sharp");

const leer = (f) => readFileSync(f, "utf8");
const capitulos = readdirSync("_capitulos", { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => `_capitulos/${d.name}/`);
const paginas = ["", "_layouts/", "_includes/", ...capitulos].flatMap((d) =>
  readdirSync(d || ".")
    .filter((f) => f.endsWith(".html"))
    .map((f) => d + f),
);
const usadas = new Set(
  [
    ...readdirSync("_posts").flatMap((f) => leer(`_posts/${f}`).match(/^image: *(.+)$/m)?.[1] ?? []),
    ...[...leer("_data/books.yaml").matchAll(/^ +tapa: *(.+)$/gm)].map((m) => m[1]),
    ...paginas.flatMap((f) => [...leer(f).matchAll(/imagen\.html src="([^"]+)"/g)].map((m) => m[1])),
  ]
    .map((s) => s.trim().replace(/^['"]|['"]$/g, ""))
    .filter((s) => s.startsWith("/assets/img/")),
);

mkdirSync("assets/img/chicas", { recursive: true });
const bloques = await Promise.all(
  [...usadas].sort().map(async (src) => {
    const foto = sharp(await sharp(`.${src}`).rotate().toBuffer());
    const { width, height } = await foto.metadata();
    const { data } = await foto
      .clone()
      .resize(1, 1)
      .removeAlpha()
      .toColourspace("srgb")
      .raw()
      .toBuffer({ resolveWithObject: true });
    const color = "#" + [...data.subarray(0, 3)].map((n) => n.toString(16).padStart(2, "0")).join("");
    let texto = `"${src}":\n  ancho: ${width}\n  alto: ${height}\n  color: "${color}"\n`;
    const anchos = width > 700 ? [700, Math.min(1400, width)] : [];
    if (anchos.length) texto += "  copias:\n";
    for (const ancho of anchos) {
      const nombre = src
        .split("/")
        .pop()
        .replace(/\.\w+$/, "")
        .replace(/ /g, "-");
      const copia = `/assets/img/chicas/${nombre}-${ancho}.webp`;
      if (!existsSync(`.${copia}`))
        await foto.clone().resize(ancho).webp({ quality: 80, smartSubsample: true }).toFile(`.${copia}`);
      texto += `    - { src: ${copia}, ancho: ${ancho} }\n`;
    }
    return texto;
  }),
);
writeFileSync("_data/imagenes.yaml", "# Lo escribe script/imagenes.mjs: no editar a mano\n" + bloques.join(""));
console.log(`${bloques.length} fotos`);
