// Adds a story from the author's file, letter for letter: .docx, .pdf (from Google Docs), .txt or .md (pasted text, taken literally).
//   node script/cuento.mjs --titulo "T" --texto file --imagen photo.jpg [--origen "Pintura de Raúl Vieytes"] [--fecha 2026-05-25] [--banda "#5a55c8"] [--banda-texto "#241a2b"]
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, extname } from "node:path";
import { inflateRawSync } from "node:zlib";
import { argumentos, entrada, guardarFoto, palabras, revisar, slug } from "./comun.mjs";
import { esc, norm } from "./lectura/html.mjs";

const { opciones: o } = argumentos(["titulo", "texto", "imagen", "origen", "fecha", "banda", "banda-texto"]);
const titulo = o.titulo?.[0].replace(/\s+/g, " ").trim();
for (const k of ["titulo", "texto", "imagen"]) if (!o[k]) throw Error(`--${k} is missing`);
const avisos = [];

const parrafo = (clases, dentro) => `<p${clases.length ? ` class="${clases.join(" ")}"` : ""}>${dentro}</p>`;

// Pasted text: paragraphs end at an empty line; without empty lines, each line is one
function deTexto(archivo) {
  const t = readFileSync(archivo, "utf8")
    .replace(/^\ufeff/, "")
    .replace(/\r\n?/g, "\n")
    .trim();
  if (t.includes("\ufffd")) throw Error(`${basename(archivo)} is not saved as UTF-8: its accents would be lost`);
  const partes = /\n[ \t]*\n/.test(t) ? t.split(/\n[ \t]*\n\s*/) : t.split("\n");
  if (/[*_]\S/.test(t)) avisos.push("the text has * or _, shown as they are; if they mean italics, change those to <em>…</em>");
  return partes.filter((p) => p.trim()).map((p) => parrafo([], esc(p.trim()).replace(/[ \t]*\n[ \t]*/g, "<br>\n")));
}

// A .docx is a zip with the text in word/document.xml
function deWord(archivo) {
  const z = readFileSync(archivo),
    fin = z.lastIndexOf("PK\x05\x06", undefined, "latin1");
  let xml;
  for (let i = 0, p = fin < 0 ? 0 : z.readUInt32LE(fin + 16), n = fin < 0 ? 0 : z.readUInt16LE(fin + 10); i < n; i++) {
    const largo = z.readUInt16LE(p + 28);
    if (z.toString("utf8", p + 46, p + 46 + largo) === "word/document.xml") {
      const en = z.readUInt32LE(p + 42),
        desde = en + 30 + z.readUInt16LE(en + 26) + z.readUInt16LE(en + 28),
        datos = z.subarray(desde, desde + z.readUInt32LE(p + 20));
      xml = (z.readUInt16LE(p + 10) ? inflateRawSync(datos) : datos).toString("utf8");
    }
    p += 46 + largo + z.readUInt16LE(p + 30) + z.readUInt16LE(p + 32);
  }
  if (!xml) throw Error(`${basename(archivo)} is not a Word document (.docx)`);
  if (/<w:(?:del|ins|moveFrom|moveTo) /.test(xml))
    throw Error(
      `${basename(archivo)} has tracked changes or suggestions still open. Ask for a copy with all of them accepted or rejected (Word: Review > Accept All)`,
    );
  xml = xml.replace(/<mc:Fallback>[^]*?<\/mc:Fallback>/g, "");
  for (const [marca, que] of [
    ["<w:footnoteReference", "footnotes"],
    ["<w:endnoteReference", "endnotes"],
    ["<w:drawing", "pictures"],
    ["<w:tbl>", "a table"],
    ["<w:numPr>", "a numbered or bulleted list, whose signs are lost"],
    ["<w:rStyle ", "letters with a style of their own (often italics), which is lost"],
    ["<w:u ", "underlined words, which come out plain"],
  ])
    if (xml.includes(marca)) avisos.push(`the document has ${que}: look at how the page was left`);
  const texto = (s) =>
    s
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)))
      .replace(/&amp;/g, "&");
  const prendido = (pr, k) => new RegExp(`<w:${k}(?:/>| w:val="(?:1|true|on)")`).test(pr);
  const filas = [...xml.matchAll(/<w:p(?: [^>]*?)?(?:\/>|>([^]*?)<\/w:p>)/g)].map(([, p = ""]) => {
    const tramos = [];
    for (const [, r] of p.matchAll(/<w:r(?: [^>]*)?>([^]*?)<\/w:r>/g)) {
      const pr = r.match(/<w:rPr>([^]*?)<\/w:rPr>/)?.[1] ?? "",
        marca = (prendido(pr, "b") ? "b" : "") + (prendido(pr, "i") ? "i" : "");
      let t = "";
      for (const m of r
        .replace(/<w:rPr>[^]*?<\/w:rPr>/, "")
        .matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>|<w:(br|cr|tab|noBreakHyphen)\b[^>]*>/g))
        t +=
          m[1] !== undefined
            ? esc(texto(m[1]))
            : m[2] === "tab"
              ? " "
              : m[2] === "noBreakHyphen"
                ? "-"
                : /type="page"/.test(m[0])
                  ? ""
                  : "<br>\n";
      const ultimo = tramos.at(-1);
      if (ultimo && (ultimo.marca === marca || !t.trim())) ultimo.t += t;
      else if (t) tramos.push({ marca, t });
    }
    const dentro = tramos
      .map(({ marca, t }) => {
        const [, a, medio, z] = t.match(/^(\s*)([^]*?)(\s*)$/);
        if (!medio || !marca) return t;
        return (
          a +
          (marca.includes("b") ? "<strong>" : "") +
          (marca.includes("i") ? "<em>" : "") +
          medio +
          (marca.includes("i") ? "</em>" : "") +
          (marca.includes("b") ? "</strong>" : "") +
          z
        );
      })
      .join("")
      .trim();
    const jc = p.match(/<w:jc w:val="(\w+)"/)?.[1];
    return { dentro, clase: jc === "center" ? "centro" : jc === "right" || jc === "end" ? "derecha" : "" };
  });
  const llenas = filas.filter((f) => f.dentro),
    sueltas = filas.filter((f, i) => f.dentro && i && !filas[i - 1].dentro).length;
  const siempre = sueltas > llenas.length * 0.6; // an empty line between all of them says nothing
  return filas.flatMap((f, i) =>
    f.dentro
      ? [
          parrafo(
            [f.clase, i && !filas[i - 1].dentro && !siempre && filas.slice(0, i).some((g) => g.dentro) ? "aire" : ""].filter(
              Boolean,
            ),
            f.dentro,
          ),
        ]
      : [],
  );
}

async function dePdf(archivo) {
  const { convertir } = await import("./lectura/convertir.mjs");
  const r = await convertir(archivo, titulo, "cuento");
  avisos.push(...r.avisos);
  if (r.fotos.length) avisos.push(`the PDF has ${r.fotos.length} picture(s), left out of the text`);
  if (r.texto.includes('<section class="notas"'))
    throw Error("the PDF has footnotes, which stories cannot show: ask whether it is a chapter of a book");
  return r.texto
    .replace(/<figure>[^]*?<\/figure>\n|<img class="signo"[^>]*>/g, "")
    .trim()
    .split(/\n(?=<(?:p|h2)\b)/);
}

const archivo = entrada(o.texto[0]),
  tipo = extname(archivo).toLowerCase();
const leer = { ".txt": deTexto, ".md": deTexto, ".docx": deWord, ".pdf": dePdf }[tipo];
if (!leer) throw Error(`${tipo || "this file"} cannot be read: save it as .docx, or paste the text`);
let bloques = await leer(archivo);
const plano = (b) =>
  b
    ?.replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#123;/g, "{")
    .replace(/&amp;/g, "&") ?? "";
if (norm(plano(bloques[0])) === norm(titulo)) bloques = bloques.slice(1);
if (!bloques.some((b) => plano(b).trim())) throw Error(`${basename(archivo)} has no text`);

const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date()),
  fecha = o.fecha?.[0] ?? hoy;
if (!/^\d{4}-\d\d-\d\d$/.test(fecha) || isNaN(new Date(fecha)) || new Date(fecha).toISOString().slice(0, 10) !== fecha || fecha > hoy)
  throw Error("--fecha must be a real day, YYYY-MM-DD, and not in the future: that story would not be published");
const s = slug(titulo);
for (const f of readdirSync("_posts")) {
  const otro = readFileSync(`_posts/${f}`, "utf8").match(/^title: *["']?(.*?)["']? *$/m)?.[1] ?? "";
  if (f.slice(11).replace(/\.\w+$/, "") === s || palabras(otro).join(" ") === palabras(titulo).join(" "))
    throw Error(`the story is already on the site: _posts/${f}`);
}
const luz = (c) => {
  const [r, g, b] = c
    .match(/[0-9a-f]{2}/gi)
    .map((x) => parseInt(x, 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
for (const k of ["banda", "banda-texto"])
  if (o[k] && !/^#[0-9a-f]{6}$/i.test(o[k][0])) throw Error(`--${k} must be like "#5a55c8"`);
if (o.banda) {
  const [a, b] = [luz(o.banda[0]), luz(o["banda-texto"]?.[0] ?? "#ffffff")].sort((x, y) => y - x);
  if ((a + 0.05) / (b + 0.05) < 3)
    throw Error(`the title would not read on ${o.banda[0]}: choose a darker colour, or give --banda-texto "#241a2b"`);
}
const imagen = await guardarFoto(o.imagen[0], undefined, o.origen?.[0]);
const salida = `_posts/${fecha}-${s}.md`;
if (existsSync(salida)) throw Error(`${salida} exists`);
const extra = (k, v) => (v ? `${k}: '${v[0]}'\n` : "");
writeFileSync(
  salida,
  `---\ntitle: ${JSON.stringify(titulo)}\nimage: ${imagen}\n${extra("banda", o.banda)}${extra("banda_texto", o["banda-texto"])}---\n\n${bloques.join("\n\n")}\n`,
);
console.log(`${salida}: ${bloques.length} paragraphs\n  address /${fecha.replace(/-/g, "/")}/${s}.html\n  picture ${imagen}`);
console.log(`  begins: ${plano(bloques[0]).slice(0, 100)}\n  ends: ${plano(bloques.at(-1)).slice(-100)}`);
avisos.forEach((a) => console.log(`  LOOK: ${a}`));
revisar();
