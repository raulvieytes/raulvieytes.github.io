// Shared by the commands of script/: tools, arguments, names, photos and the final check
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const desde = process.cwd();
export const RAIZ = dirname(dirname(fileURLToPath(import.meta.url)));
process.chdir(RAIZ);

// The person who asks needs the reason, not a stack trace
process.on("uncaughtException", (e) => {
  console.error(`ERROR ${e.message}`);
  process.exit(1);
});

// Installs what is missing in node_modules, which git ignores. Always both: npm removes the ones that are not named
const PAQUETES = ["pdfjs-dist@4.10.38", "sharp@0.35.6"];
export function herramientas() {
  if (PAQUETES.every((p) => existsSync(`node_modules/${p.split("@")[0]}/package.json`))) return;
  console.log("Installing pdfjs-dist and sharp in node_modules (only the first time)…");
  const args = [
    "install",
    "--no-save",
    "--no-package-lock",
    "--no-audit",
    "--no-fund",
    "--loglevel=error",
    "--prefix",
    ".",
    ...PAQUETES,
  ];
  const r = spawnSync("npm", args, { stdio: ["ignore", "ignore", "inherit"], shell: process.platform === "win32" });
  if (r.status !== 0) throw Error("npm could not install the tools: is Node installed, and is there a connection?");
}

// "--name value" options and the rest; an option given twice becomes a list
export function argumentos(validas, args = process.argv.slice(2)) {
  const opciones = {},
    resto = [];
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith("--")) {
      resto.push(args[i]);
      continue;
    }
    const k = args[i].slice(2);
    if (!validas.includes(k)) throw Error(`unknown option --${k}; valid: ${validas.map((v) => `--${v}`).join(" ")}`);
    if (args[i + 1] === undefined || args[i + 1].startsWith("--")) throw Error(`--${k} needs a value`);
    (opciones[k] ??= []).push(args[++i]);
  }
  return { opciones, resto };
}

export const aqui = (ruta) => resolve(desde, ruta.replace(/^~(?=\/)/, homedir()));

// A file named by the person, relative to where the command was run
export function entrada(archivo) {
  if (!archivo) throw Error("a file is missing");
  const ruta = aqui(archivo);
  const hallada = [ruta, ruta.normalize("NFC"), ruta.normalize("NFD")].find((r) => existsSync(r));
  if (!hallada || !statSync(hallada).isFile()) throw Error(`no file ${ruta}`);
  return hallada;
}

export const palabras = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? [];

// Address of a page: its title in lower case without accents, cut at 50 letters, never ending in a loose "de" or "y"
export function slug(titulo) {
  const p = palabras(titulo);
  if (!p.length) throw Error(`"${titulo}" has no letters for an address`);
  let s = p.shift();
  while (p.length && s.length + 1 + p[0].length <= 50) s += "-" + p.shift();
  return p.length ? s.replace(/(-(a|al|como|con|de|del|e|el|en|es|la|las|lo|los|ni|no|o|por|que|se|si|su|un|una|y))+$/, "") : s;
}

export const comillas = (s) => `'${s.replace(/\s+/g, " ").trim().replace(/'/g, "''")}'`;

// Copies a photo to assets/img, turned upright, at most 1600 px, without its hidden data (place, camera). Never overwrites.
// A new one needs its origin, which goes to _data/origenes.yaml: only free material is published
export async function guardarFoto(archivo, nombre, origen) {
  const ruta = existsSync(`.${archivo}`) && archivo.startsWith("/assets/img/") ? resolve(`.${archivo}`) : entrada(archivo);
  if (dirname(ruta) === resolve("assets/img")) return `/assets/img/${basename(ruta)}`;
  const n = palabras(nombre ?? basename(ruta).replace(/\.\w+$/, "")).join("-");
  if (!n) throw Error("the photo needs a name");
  const tomado = readdirSync("assets/img").find((f) => f.toLowerCase().replace(/\.\w+$/, "") === n);
  if (tomado)
    throw Error(
      `assets/img/${tomado} exists and is never overwritten. Give the photo another name with script/foto.mjs, and use the address it prints`,
    );
  if (!origen?.trim())
    throw Error(
      `say where the photo comes from, for example --origen 'Pintura de Raúl Vieytes' or --origen 'Foto de Fulano, licencia CC BY 4.0, https://…'. Only the author's own work or material with a free licence: if you do not know, ask`,
    );
  herramientas();
  const { default: sharp } = await import("sharp");
  let datos;
  try {
    datos = await sharp(ruta)
      .rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#fff" })
      .jpeg({ quality: 85, mozjpeg: true })
      .toBuffer();
  } catch (e) {
    throw Error(`${basename(ruta)} cannot be read as a photo (${e.message.split("\n")[0]}): export it as JPG and try again`);
  }
  writeFileSync(`assets/img/${n}.jpg`, datos);
  appendFileSync("_data/origenes.yaml", `"img/${n}.jpg": ${comillas(origen)}\n`);
  return `/assets/img/${n}.jpg`;
}

const correr = (programa, ...args) => spawnSync(programa, args, { stdio: "inherit", shell: process.platform === "win32" });
export const nodo = (...args) => correr(process.execPath, ...args).status === 0;

// Pictures, letters of the chapters against their PDF (if a book is given) and the check of the site
export function revisar(libro, ...pdfs) {
  const pasos = [
    ["pictures", nodo("script/imagenes.mjs")],
    ["backgrounds", nodo("script/fondos.mjs")],
    ["pictures of shared links", nodo("script/compartir.mjs")],
  ];
  if (libro) pasos.push(["letters against the PDF", nodo("script/lectura/verificar.mjs", libro, ...pdfs)]);
  const r = correr("bundle", "exec", "ruby", "script/check.rb");
  if (r.error) console.log("Ruby or Bundler is not installed: script/check.rb did not run (see Commands in AGENTS.md)");
  pasos.push(["check of the site", r.status === 0]);
  const mal = pasos.filter(([, bien]) => !bien).map(([n]) => n);
  console.log(mal.length ? `FAILED: ${mal.join(", ")}` : "OK: everything passed");
  if (mal.length) process.exitCode = 1;
}
