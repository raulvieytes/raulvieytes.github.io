// Compares every letter of the reading pages with their PDF, in order:
//   node script/lectura/verificar.mjs [libro [a.pdf …]] [--sitio _site]   --sitio: also the pages already built in that folder
//   node script/lectura/verificar.mjs --cambios [libro [a.pdf …]]         also the lines corrected by hand (- converter, + page)
import { readFileSync } from "node:fs";
import { capitulos, indice, libros, orden } from "./capitulos.mjs";
import { glifos } from "./glifos.mjs";
import { html, norm } from "./html.mjs";
import { modelo } from "./modelo.mjs";

const args = process.argv.slice(2);
const cambios = args.includes("--cambios");
const sitio = args.includes("--sitio") ? args.splice(args.indexOf("--sitio"), 2)[1] : null;
const [libro, ...pdfs] = args.filter((a) => a !== "--cambios");

const entidades = { lt: "<", gt: ">", amp: "&", quot: '"', nbsp: " ", "#123": "{" };
const texto = (h) =>
  h
    .replace(/\{%[^]*?%\}/g, "")
    .replace(/<(script|style)\b[^]*?<\/\1>/g, "")
    .replace(/<a class="volver"[^]*?<\/a>/g, "")
    .replace(/<\/?(p|br|h\d|li|ol|div|section|figure)\b[^>]*>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#?\w+);/g, (m, e) => entidades[e] ?? m);
const junto = (s) => s.normalize("NFC").replace(/[\s\u00a0\u2009\u200b\ufeff]+/g, "");
const palabras = (s) =>
  s
    .normalize("NFC")
    .split(/[\s\u00a0\u2009]+/)
    .filter(Boolean);
const letras = (gs) => junto(gs.map((g) => g.c).join(""));

// The first place where two texts part, with what each one says there
const donde = (a, b) => {
  let i = 0;
  while (a[i] === b[i]) i++;
  return `page "…${a.slice(Math.max(0, i - 25), i + 25)}" / PDF "…${b.slice(Math.max(0, i - 25), i + 25)}"`;
};

const total = { capitulos: 0, palabras: 0, notas: 0, conCambios: 0, conProblemas: 0 };
for (const l of libro ? [libro] : libros()) {
  const { capitulos: lista } = indice(l);
  for (const c of capitulos(l).filter((c) => !pdfs.length || pdfs.includes(c.pdf))) {
    const m = modelo(await glifos(`assets/pdf/${l}/${c.pdf}`)),
      titulo = lista.find((x) => x.pdf === c.pdf)?.titulo ?? "";
    const problemas = [...m.warn];
    const [cuerpo, notas = ""] = c.texto.split(/(?=<section class="notas")/);

    const sueltas = m.G.filter((g) => junto(g.c) && !["body", "ref", "note", "num", "head"].includes(g.fate));
    if (sueltas.length) problemas.push(`letters of the PDF with no place: ${letras(sueltas)}`);

    // The chapter's title is in the index of the book, so the page may leave it out
    const pagina = junto(texto(cuerpo.replace(/<sup class="llamada">[^]*?<\/sup>/g, "")));
    const pdf = letras(m.P.flatMap((q) => q.g));
    let largo = 0;
    if (!pdf.startsWith(pagina.slice(0, 20)))
      while (largo < 250 && !(norm(pdf.slice(0, largo)) === norm(titulo) && pdf.startsWith(pagina.slice(0, 5), largo))) largo++;
    // A title changed only on the site: the PDF still opens with the old one
    if (largo === 250) {
      largo = pdf.length - pagina.length;
      if (largo < 250 && pdf.endsWith(pagina)) console.log(`${c.archivo}: the PDF opens with "${pdf.slice(0, largo)}", not with the title of the index`);
      else largo = 0;
    }
    if (pdf.slice(largo) !== pagina) problemas.push(`text: ${donde(pagina, pdf.slice(largo))}`);

    const items = [...notas.matchAll(/<li id="nota-(\d+)" value="\1">([^]*?)<\/li>/g)];
    const enPagina = junto(items.map((x) => texto(x[2])).join(" ")),
      enPdf = letras(m.notes.flatMap((n) => n.g));
    if (enPagina !== enPdf) problemas.push(`notes: ${donde(enPagina, enPdf)}`);
    const primera = +m.notes[0]?.n || 1; // a chapter cut from a whole book may start at 37
    const numeros = m.notes.map((_, i) => primera + i).join();
    if (items.map((x) => x[1]).join() !== numeros) problemas.push("the notes are not in order");
    const llamadas = [...cuerpo.matchAll(/<sup class="llamada"><a href="#nota-(\d+)"/g)].map((x) => x[1]).join();
    if (llamadas !== numeros) problemas.push("the note marks are not in order");

    if (sitio) {
      const publicada = junto(texto(readFileSync(`${sitio}${c.permalink}index.html`, "utf8")));
      for (const parte of [cuerpo, notas])
        if (!publicada.includes(junto(texto(parte)))) problemas.push("the built page does not hold the whole text");
    }

    // Spaces and markup: any difference with a fresh conversion was made by hand
    const limpiar = (h) =>
      h
        .replace(/ alt="[^"]*"/g, "")
        .replace(/(capitulos\/[\w-]+\.)\w*/g, "$1")
        .split("\n");
    const nuevo = limpiar(html(m, titulo, `${l}-${orden(c.pdf)}`).texto);
    const actual = limpiar(c.texto),
      viejas = new Set(nuevo),
      nuevas = new Set(actual);
    const menos = nuevo.filter((r) => !nuevas.has(r)),
      mas = actual.filter((r) => !viejas.has(r));

    total.capitulos++;
    total.palabras +=
      palabras(texto(cuerpo.replace(/<sup class="llamada">[^]*?<\/sup>/g, ""))).length +
      palabras(items.map((x) => texto(x[2])).join(" ")).length;
    total.notas += items.length;
    if (menos.length || mas.length) total.conCambios++;
    if (problemas.length) total.conProblemas++;
    if (problemas.length) console.log(c.archivo + problemas.map((p) => `\n  ${p}`).join(""));
    if (cambios && (menos.length || mas.length))
      console.log([c.archivo, ...menos.map((r) => `- ${r}`), ...mas.map((r) => `+ ${r}`)].join("\n"));
  }
}
console.log(
  `${total.capitulos} chapters, ${total.palabras} words, ${total.notas} notes; ${total.conCambios} corrected by hand; ${total.conProblemas} differ from their PDF`,
);
if (total.conProblemas) process.exitCode = 1;
