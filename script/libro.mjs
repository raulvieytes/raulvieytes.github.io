// Books and chapters from PDFs, one command per task (see .claude/skills/libros-y-capitulos/SKILL.md):
//   node script/libro.mjs mirar    file.pdf                       can it be converted? Pages, first line of each, bookmarks
//   node script/libro.mjs partir   book.pdf 1,9,20 folder         one PDF per chapter, given the page where each one starts
//   node script/libro.mjs nuevo    <libro> --titulo T --tapa photo [--origen "…"] --resena blurb.txt [--comentario text.txt] [--banda "#…"] [--acento "#…"] [--fondo "#…"]
//   node script/libro.mjs agregar  <libro> a.pdf --titulo A [b.pdf --titulo B …] [--numero "7."|no] [--parte "Parte 2"] [--despues-de x.pdf]
//   node script/libro.mjs reemplazar <libro> x.pdf new.pdf [--titulo T]      keeps the address and the corrections made by hand
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { aqui, argumentos, comillas, entrada, guardarFoto, herramientas, palabras, revisar, slug } from "./comun.mjs";
import { campo, capitulos, indice, orden } from "./lectura/capitulos.mjs";

herramientas();
const { convertir, leer } = await import("./lectura/convertir.mjs");
const { glifos } = await import("./lectura/glifos.mjs");
const { esc, html } = await import("./lectura/html.mjs");
const { modelo } = await import("./lectura/modelo.mjs");
const { partir } = await import("./lectura/partir.mjs");

const escribirFotos = (fotos) => {
  mkdirSync("assets/img/capitulos", { recursive: true });
  for (const f of fotos) writeFileSync("." + f.src, f.datos);
};
const pagina = (libro, pdf, url, texto) => `---\nlibro: ${libro}\npdf: ${pdf}\npermalink: ${url}\n---\n${texto}`;
const letras = (h) => h.replace(/\{%[^]*?%\}|<[^>]+>|\s/g, "");
const avisar = (m) => console.log(`  LOOK: ${m}`);
const lineaDe = (lineas, pdf) => lineas.findIndex((l) => /^ *- \{/.test(l) && campo(l, "pdf") === pdf);

// Three versions of a page into one, word by word: the page, what the converter made of the old PDF, and the new PDF.
// An empty line between words, so that a correction beside a change of the author does not count as a clash.
function unir(pagina, viejo, nuevo) {
  const dir = mkdtempSync(join(tmpdir(), "capitulo-"));
  const intentar = (cortar) => {
    const tres = [pagina, viejo, nuevo].map((t, i) => {
      writeFileSync(
        join(dir, `${i}`),
        cortar(t)
          .map((x) => JSON.stringify(x) + "\n\n")
          .join(""),
      );
      return join(dir, `${i}`);
    });
    const git = (...op) => {
      const r = spawnSync("git", ["merge-file", "-p", "-q", ...op, ...tres], { encoding: "utf8", maxBuffer: 1e9 });
      if (r.error || r.status > 127) throw Error("git merge-file failed: nothing was changed");
      return r.stdout;
    };
    const texto = (t) =>
      t
        .split("\n")
        .filter((l) => l.startsWith('"'))
        .map((l) => JSON.parse(l))
        .join("");
    const marcado = git();
    return {
      final: texto(git("--theirs")),
      choques: [...marcado.matchAll(/^<{7}[^\n]*\n([^]*?)^={7}\n([^]*?)^>{7}/gm)].map((m) => ({
        antes: texto(marcado.slice(0, m.index)).slice(-60).trim(),
        pagina: texto(m[1]),
        nuevo: texto(m[2]),
      })),
    };
  };
  // each line must close the tags it opens; if words mixed them up, whole lines are compared instead
  const cerradas = (l) => {
    const abiertas = [];
    for (const [, cierra, tag] of l.matchAll(/<(\/?)(p|h2|a|strong|em|u|s|sup|sub|span)\b[^>]*>/g))
      if (!cierra) abiertas.push(tag);
      else if (abiertas.pop() !== tag) return false;
    return !abiertas.length;
  };
  const palabra = intentar((t) => t.split(/(?<=[ \n>])|(?=<)/));
  const parrafos = (t) => t.replace(/<br>\n/g, "<br>").split("\n");
  const r = parrafos(palabra.final).every(cerradas) ? palabra : intentar((t) => t.split(/(?<=\n)/));
  rmSync(dir, { recursive: true });
  return r;
}

const tareas = {
  async mirar() {
    const archivo = entrada(argumentos([]).resto[1]);
    const { d, m } = await leer(archivo);
    const cuerpo = m.geo.size;
    console.log(
      `${basename(archivo)}: ${d.pages.length} pages, can be converted; ${m.notes.length} notes, ${d.pages.flatMap((p) => p.images).length} pictures`,
    );
    m.warn.forEach(avisar);
    console.log("First line of each page (* = looks like the start of a chapter):");
    const lineas = m.P.flatMap((q) => q.lines).filter((l) => !l.empty);
    d.pages.forEach((p, i) => {
      const mias = lineas.filter((l) => l.p === i),
        l = mias[0];
      if (!l) return console.log(`  ${i + 1}  (no text)`);
      const texto = l.g
        .map((g) => g.c)
        .join("")
        .trim();
      const visibles = l.g.filter((g) => g.c.trim());
      const titulo =
        l.s > cuerpo * 1.1 ||
        visibles.every((g) => g.f.b) ||
        /^(cap[ií]tulo|parte|pr[oó]logo|ep[ií]logo|introducci[oó]n)\b/i.test(texto);
      // pages that end early are followed by a page break
      const antes = lineas.filter((k) => k.p === i - 1).at(-1);
      const corte = !i || !antes || antes.y > p.h * 0.45;
      console.log(`${titulo || corte ? "*" : " "} ${i + 1}  ${texto.slice(0, 90)}`);
    });
  },

  async partir() {
    const [, archivo, paginas, carpeta] = argumentos([]).resto;
    if (!carpeta) throw Error("usage: libro.mjs partir book.pdf 1,9,20 folder");
    const pdf = entrada(archivo),
      destino = aqui(carpeta);
    mkdirSync(destino, { recursive: true });
    const partes = partir(pdf, paginas.split(",").map(Number));
    const todo = (await glifos(pdf)).pages.flatMap((p) => p.gl.map((g) => g[0])).join("");
    let junto = "";
    for (const [i, datos] of partes.entries()) {
      const parte = join(destino, `${String(i + 1).padStart(2, "0")}.pdf`);
      if (existsSync(parte)) throw Error(`${parte} exists: give an empty folder`);
      writeFileSync(parte, datos);
      const { d, m } = await leer(parte);
      junto += d.pages.flatMap((p) => p.gl.map((g) => g[0])).join("");
      const primera = m.P.flatMap((q) => q.lines).find((l) => !l.empty);
      console.log(
        `${parte}  ${d.pages.length} pages  ${primera.g
          .map((g) => g.c)
          .join("")
          .trim()
          .slice(0, 70)}`,
      );
      m.warn.forEach(avisar);
    }
    // from the first page given on: what comes before (cover, index) is left out on purpose
    if (!todo.endsWith(junto)) throw Error("the parts do not add up to the letters of the book: do not use them");
    console.log("Every letter of the book, from the first page given, is in one of the parts");
  },

  async nuevo() {
    const { opciones: o, resto } = argumentos(["titulo", "tapa", "origen", "resena", "comentario", "banda", "acento", "fondo"]);
    const libro = resto[1],
      [titulo] = o.titulo ?? [],
      leerTexto = (f) => readFileSync(entrada(f), "utf8").trim();
    if (!titulo || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(libro ?? ""))
      throw Error("usage: libro.mjs nuevo <libro, in lower case, no accents> --titulo T --tapa photo [--origen "…"] --resena blurb.txt");
    const url = `/${libro}/`;
    if ([`_libros/${libro}.html`, `${libro}.html`, `${libro}.md`, libro].some((f) => existsSync(f)) || existsSync(`assets/pdf/${libro}`))
      throw Error(`${libro} exists: choose another name`);
    if (
      [...readdirSync("."), ...readdirSync("_libros").map((f) => `_libros/${f}`)].some(
        (f) =>
          /\.(html|md)$/.test(f) &&
          campo(readFileSync(f, "utf8").split(/^---\s*$/m)[1] ?? "", "permalink")?.replace(/\/$/, "") === `/${libro}`,
      )
    )
      throw Error(`${url} is the address of another page`);

    const datos = readFileSync("_data/books.yaml", "utf8");
    const [cabeza, ...libros] = datos.split(/^(?=- titulo:)/m);
    const mismo = (t) => palabras(t).join(" ");
    const ya = libros.findIndex((l) => mismo(campo(l.slice(2), "titulo") ?? "") === mismo(titulo));
    if (ya >= 0 && /^ +url:/m.test(libros[ya])) throw Error(`"${titulo}" is already on the site`);
    if (!o.tapa) throw Error("--tapa is missing: ask for the cover");
    if (!o.resena) throw Error("--resena is missing: ask for the blurb, never write it");
    const resena = leerTexto(o.resena[0]);
    if (!resena) throw Error("the blurb is empty");
    const comentario = o.comentario ? leerTexto(o.comentario[0]) : "";
    for (const c of ["banda", "acento", "fondo"])
      if (o[c] && !/^#[0-9a-f]{6}$/i.test(o[c][0])) throw Error(`--${c} must be like "#5a55c8"`);

    const tapa = await guardarFoto(o.tapa[0], `${libro}-tapa`, o.origen?.[0]);
    const entradaLibro = `- titulo: ${comillas(titulo)}\n  url: ${url}\n  tapa: '${tapa}'\n  resena: ${comillas(resena)}\n\n`;
    if (ya >= 0) libros[ya] = entradaLibro;
    else {
      const p = libros.findIndex((l) => !/^ +url:/m.test(l));
      libros.splice(p < 0 ? libros.length : p, 0, entradaLibro);
      if (p < 0) libros[libros.length - 2] = libros.at(-2).trimEnd() + "\n\n";
    }
    writeFileSync("_data/books.yaml", (cabeza + libros.join("")).trimEnd() + "\n");
    const parrafos = comentario
      ? comentario
          .split(/\n\s*\n/)
          .map((p) => `<p>${esc(p.replace(/\s*\n\s*/g, " "))}</p>\n`)
          .join("")
      : "";
    writeFileSync(
      `_libros/${libro}.html`,
      `---\npermalink: ${url}\ntitle: ${comillas(titulo)}\ncarpeta: '${libro}'\nfondo: '${o.fondo?.[0] ?? "#fbf6df"}'\nacento: '${o.acento?.[0] ?? "#833085"}'\nbanda: '${o.banda?.[0] ?? "#833085"}'\nindice:\n  - titulo: 'Índice de capítulos'\n    capitulos: []\n---\n${parrafos}`,
    );
    console.log(
      `_libros/${libro}.html, _data/books.yaml and ${tapa} are ready. Now add its chapters: node script/libro.mjs agregar ${libro} …`,
    );
  },

  async agregar() {
    const { opciones: o, resto } = argumentos(["titulo", "numero", "parte", "despues-de"]);
    const [, libro, ...archivos] = resto,
      titulos = (o.titulo ?? []).map((t) => t.replace(/\s+/g, " ").trim());
    if (!archivos.length || titulos.length !== archivos.length) throw Error("give one --titulo for each PDF, in the same order");
    if (o.numero && o.numero.length !== archivos.length)
      throw Error('give no --numero, or one for each PDF ("no" = without number)');
    const { archivo, permalink, capitulos: lista } = indice(libro);
    const hechos = capitulos(libro);
    let lineas = readFileSync(archivo, "utf8").split("\n");

    // Everything is converted before the first file is written: a PDF that fails leaves nothing half done
    const usados = lista.map((c) => ({
      ...c,
      bytes: existsSync(`assets/pdf/${libro}/${c.pdf}`) && readFileSync(`assets/pdf/${libro}/${c.pdf}`),
    }));
    const textos = hechos.map((h) => ({ quien: h.archivo, letras: letras(h.texto) })),
      urls = new Set(hechos.map((h) => h.permalink));
    const modeloPdf = lista.at(-1)?.pdf ?? `${libro}-00.pdf`;
    let ultimo = Math.max(0, ...lista.map((c) => +orden(c.pdf)));
    const nuevos = [];
    for (const [i, a] of archivos.entries()) {
      const pdf = entrada(a),
        titulo = titulos[i],
        bytes = readFileSync(pdf);
      const igual = usados.find((c) => c.bytes && c.bytes.equals(bytes));
      if (igual) throw Error(`${basename(pdf)} is already in the book: "${igual.titulo}" (${igual.pdf})`);
      if (usados.some((c) => palabras(c.titulo).join(" ") === palabras(titulo).join(" ")))
        throw Error(`the book already has a chapter "${titulo}". A new version of it? Then use: reemplazar`);
      const n = String(++ultimo);
      const nombre = /\d/.test(modeloPdf)
        ? modeloPdf.replace(/\d+(?=\D*$)/, (v) => n.padStart(v.length, "0"))
        : `${libro}-${n.padStart(2, "0")}.pdf`;
      const s = slug(titulo),
        nn = orden(nombre),
        url = `${permalink}${s}/`;
      if (urls.has(url)) throw Error(`${url} is the address of another chapter: ask for a different title`);
      const { texto, fotos, avisos } = await convertir(pdf, titulo, `${libro}-${nn}`);
      const repetido = textos.find((t) => t.letras === letras(texto));
      if (repetido) throw Error(`${basename(pdf)} has the same text as ${repetido.quien}`);
      usados.push({ titulo, pdf: nombre, bytes });
      textos.push({ quien: basename(pdf), letras: letras(texto) });
      urls.add(url);
      nuevos.push({
        titulo,
        pdf: nombre,
        bytes,
        texto,
        fotos,
        avisos,
        url,
        salida: `_capitulos/${libro}/${s.startsWith(nn) ? s : `${nn}-${s}`}.html`,
      });
    }

    // Its line in the index: after the chapter given, or at the end of the part given, or at the end of the book
    let en;
    if (o["despues-de"]) {
      en = lineaDe(lineas, o["despues-de"][0]);
      if (en < 0) throw Error(`${o["despues-de"][0]} is not in the index of ${archivo}`);
    } else {
      const partes = lineas.flatMap((l, i) =>
        /^ {2}- titulo:/.test(l) ? [{ i, titulo: campo(l.replace(/^ *- /, ""), "titulo") }] : [],
      );
      if (!partes.length) throw Error(`${archivo} has no part in its index`);
      let k = partes.length - 1;
      if (o.parte) {
        k = partes.findIndex((p) => p.titulo === o.parte[0]);
        if (k < 0 && !lista.length) {
          k = 0;
          lineas[partes[0].i] = `  - titulo: ${comillas(o.parte[0])}`;
        } else if (k < 0) {
          let fin = lineas.findLastIndex((l) => /^ *- \{/.test(l)) + 1;
          lineas.splice(fin, 0, `  - titulo: ${comillas(o.parte[0])}`, "    capitulos: []");
          partes.push({ i: fin });
          k = partes.length - 1;
        }
      }
      en = partes[k].i + 1;
      lineas[en] = lineas[en].replace(/ *\[\]$/, "");
      while (/^ *- \{/.test(lineas[en + 1])) en++;
    }
    for (const [i, c] of nuevos.entries()) {
      const previa = lineas.slice(0, en + 1).findLast((l) => /^ *- \{/.test(l)),
        anterior = previa && campo(previa, "numero");
      const numero = o.numero
        ? o.numero[i] === "no"
          ? ""
          : o.numero[i]
        : !previa && !lista.length
          ? "1."
          : /^\d+\.$/.test(anterior ?? "")
            ? `${parseInt(anterior) + 1}.`
            : "";
      lineas.splice(
        ++en,
        0,
        `      - { ${numero ? `numero: ${comillas(numero)}, ` : ""}titulo: ${comillas(c.titulo)}, pdf: '${c.pdf}' }`,
      );
      c.numero = numero;
    }
    const numeros = lineas
      .filter((l) => /^ *- \{/.test(l))
      .map((l) => campo(l, "numero"))
      .filter(Boolean);
    // without this width the numbers print over the titles
    const corte = lineas.indexOf("indice:");
    if (numeros.length && !lineas.slice(0, corte).some((l) => l.startsWith("ancho_numero:")))
      lineas.splice(corte, 0, "ancho_numero: '2.4rem'");
    const doble = numeros.find((n, i) => numeros.indexOf(n) !== i);

    mkdirSync(`assets/pdf/${libro}`, { recursive: true });
    mkdirSync(`_capitulos/${libro}`, { recursive: true });
    for (const c of nuevos) {
      writeFileSync(`assets/pdf/${libro}/${c.pdf}`, c.bytes);
      escribirFotos(c.fotos);
      writeFileSync(c.salida, pagina(libro, c.pdf, c.url, c.texto));
      console.log(
        `${c.numero ? `${c.numero} ` : ""}${c.titulo}\n  text ${c.salida}\n  PDF assets/pdf/${libro}/${c.pdf}\n  address ${c.url}`,
      );
      if (/^<h2/.test(c.texto))
        avisar(
          `the text begins with a heading, "${c.texto.match(/^<h2[^>]*>([^]*?)<\/h2>/)[1].replace(/<[^>]+>/g, "")}": it stays because it is not the title given; if it is the title, start again with that one`,
        );
      c.avisos.forEach(avisar);
      if (c.fotos.length) avisar(`${c.fotos.length} picture(s): write their alt="" in ${c.salida}`);
    }
    writeFileSync(archivo, lineas.join("\n"));
    if (doble) avisar(`two chapters are number ${doble}: renumber the lines of the index in ${archivo}`);
    revisar(libro, ...nuevos.map((c) => c.pdf));
  },

  async reemplazar() {
    const { opciones: o, resto } = argumentos(["titulo"]);
    const [, libro, pdf, a] = resto;
    if (!a) throw Error("usage: libro.mjs reemplazar <libro> <PDF of the chapter, as in the index> new.pdf");
    const { archivo, capitulos: lista } = indice(libro);
    const c = lista.find((c) => c.pdf === pdf),
      hecho = capitulos(libro).find((h) => h.pdf === pdf);
    if (!c || !hecho)
      throw Error(
        `${pdf} is not a chapter of ${libro}. Its chapters:\n${lista.map((c) => `  ${c.pdf}  ${c.titulo}`).join("\n")}`,
      );
    const nuevo = entrada(a),
      viejo = `assets/pdf/${libro}/${pdf}`,
      nombre = `${libro}-${orden(pdf)}`;
    if (readFileSync(nuevo).equals(readFileSync(viejo)))
      throw Error(`${basename(nuevo)} is the same PDF that is on the site: nothing to replace`);
    const titulo = o.titulo?.[0].trim() ?? c.titulo;

    const extension = (t) =>
      t.replace(
        /(capitulos\/[\w-]+\.)"/g,
        (_, src) => `${src}${hecho.texto.match(new RegExp(`${src.replace(/[./]/g, "\\$&")}(\\w+)`))?.[1] ?? "jpg"}"`,
      );
    const base = extension(html(modelo(await glifos(viejo)), c.titulo, nombre).texto);
    const { texto, fotos, avisos } = await convertir(nuevo, titulo, nombre);
    const doble = capitulos(libro).find((h) => h.pdf !== pdf && letras(h.texto) === letras(texto));
    if (doble) throw Error(`${basename(nuevo)} has the same text as ${doble.archivo}: is it the right file?`);
    const { final, choques } = unir(hecho.texto, base, texto);
    const deBase = new Set(base.split("\n")),
      corregidas = hecho.texto.split("\n").filter((l) => !deBase.has(l)).length;
    rmSync(viejo);
    writeFileSync(viejo, readFileSync(nuevo));
    for (const f of readdirSync("assets/img/chicas"))
      if (new RegExp(`^${nombre}-\\d+-\\d+\\.webp$`).test(f)) rmSync(`assets/img/chicas/${f}`);
    if (existsSync("assets/img/capitulos"))
      for (const f of readdirSync("assets/img/capitulos"))
        if (new RegExp(`^${nombre}-\\d+\\.\\w+$`).test(f)) rmSync(`assets/img/capitulos/${f}`);
    escribirFotos(fotos);
    writeFileSync(hecho.archivo, pagina(libro, pdf, hecho.permalink, final));
    if (titulo !== c.titulo) {
      const lineas = readFileSync(archivo, "utf8").split("\n"),
        i = lineaDe(lineas, pdf);
      lineas[i] = lineas[i].replace(/titulo: (?:'(?:[^']|'')*'|"[^"]*"|[^,}]*)/, () => `titulo: ${comillas(titulo)}`);
      writeFileSync(archivo, lineas.join("\n"));
    }
    console.log(`${hecho.archivo} replaced; same address ${hecho.permalink}`);
    console.log(
      `${corregidas} line(s) had been corrected by hand: ${choques.length ? `kept, except ${choques.length} clash(es)` : "all kept"}`,
    );
    avisos.forEach(avisar);
    if (fotos.length) avisar(`${fotos.length} picture(s): compare each one with its alt`);
    if (choques.length) {
      avisar("where a correction by hand and the new PDF change the same words, the page has the new PDF's. Decide each one:");
      for (const c of choques)
        console.log(
          `  after "…${c.antes}"\n    corrected by hand: ${c.pagina || "(nothing)"}\n    new PDF:           ${c.nuevo || "(nothing)"}`,
        );
    }
    revisar(libro, pdf);
  },
};

const tarea = tareas[process.argv[2]];
if (!tarea) throw Error(`usage: node script/libro.mjs ${Object.keys(tareas).join(" | ")} …`);
await tarea();
