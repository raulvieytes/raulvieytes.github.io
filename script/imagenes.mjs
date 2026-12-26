// Prepara las fotos del sitio: medidas, copia mínima (se ve mientras carga) y copias livianas en assets/img/chicas/ (los originales no se tocan).
// Uso: node script/imagenes.mjs
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { herramientas } from "./comun.mjs";

herramientas();
const { default: sharp } = await import("sharp");

const leer = (f) => readFileSync(f, "utf8");
const capitulos = readdirSync("_capitulos", { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => `_capitulos/${d.name}/`);
const paginas = ["", "_layouts/", "_includes/", "_libros/", "_posts/", ...capitulos].flatMap((d) =>
  readdirSync(d || ".")
    .filter((f) => /\.(html|md)$/.test(f) && !/^[A-Z]+\.md$/.test(f))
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
    const previa = await foto.clone().resize(64).avif({ quality: 40, effort: 9, chromaSubsampling: "4:4:4" }).toBuffer();
    let texto = `"${src}":\n  ancho: ${width}\n  alto: ${height}\n  previa: data:image/avif;base64,${previa.toString("base64")}\n`;
    // Una foto chica solo se copia si pesa: con su mismo ancho y mejor calidad
    const chica = width <= 700;
    const anchos = chica ? (statSync(`.${src}`).size > 60_000 ? [width] : []) : [700, ...(width >= 1240 ? [1080] : []), Math.min(1400, width)];
    if (anchos.length) texto += "  copias:\n";
    for (const ancho of anchos) {
      const nombre = src
        .split("/")
        .pop()
        .replace(/\.\w+$/, "")
        .replace(/ /g, "-");
      const copia = `/assets/img/chicas/${nombre}-${ancho}.webp`;
      if (!existsSync(`.${copia}`))
        await foto.clone().resize(ancho).webp({ quality: chica ? 90 : 80, smartSubsample: true }).toFile(`.${copia}`);
      texto += `    - { src: ${copia}, ancho: ${ancho} }\n`;
    }
    return texto;
  }),
);
writeFileSync("_data/imagenes.yaml", "# Lo escribe script/imagenes.mjs: no editar a mano\n" + bloques.join(""));
console.log(`${bloques.length} fotos`);
