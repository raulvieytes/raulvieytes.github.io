// What the site knows about its books and chapters, read from their front matter
import { existsSync, readFileSync, readdirSync } from "node:fs";

const encabezado = (texto) => texto.split(/^---\s*$/m)[1] ?? "";
export const campo = (y, k) =>
  y
    .match(new RegExp(`(?:^|[{,]) *${k}: *(?:'((?:[^']|'')*)'|"([^"]*)"|([^,}\\n]*))`, "m"))
    ?.slice(1)
    .find((v) => v !== undefined)
    ?.replace(/''/g, "'")
    .trim();

// The index of a book: the page of the root with `carpeta: <libro>`
export function indice(libro) {
  const paginas = readdirSync("_libros")
    .filter((f) => f.endsWith(".html"))
    .map((f) => ({ archivo: `_libros/${f}`, y: encabezado(readFileSync(`_libros/${f}`, "utf8")) }));
  const { archivo, y } = paginas.find(({ y }) => campo(y, "carpeta") === libro) ?? {};
  if (!y)
    throw Error(
      `there is no book "${libro}". Books: ${paginas
        .map(({ y }) => campo(y, "carpeta"))
        .filter(Boolean)
        .join(", ")}`,
    );
  const capitulos = [...y.matchAll(/^ *- (\{.*\}) *$/gm)].map(([, c]) => ({ titulo: campo(c, "titulo"), pdf: campo(c, "pdf") }));
  return { archivo, permalink: campo(y, "permalink"), capitulos: capitulos.filter((c) => c.pdf) };
}

// The reading pages of a book
export function capitulos(libro) {
  const dir = `_capitulos/${libro}`;
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".html"))
    .sort()
    .map((f) => {
      const todo = readFileSync(`${dir}/${f}`, "utf8"),
        y = encabezado(todo);
      return {
        archivo: `${dir}/${f}`,
        pdf: campo(y, "pdf"),
        permalink: campo(y, "permalink"),
        texto: todo.replace(/^---\n[^]*?\n---\n/, ""),
      };
    });
}
// The number in the name of its PDF: orders the files and names the pictures
export const orden = (pdf) => pdf.match(/\d+(?=\D*$)/)?.[0].padStart(2, "0") ?? "";
export const libros = () => (existsSync("_capitulos") ? readdirSync("_capitulos").filter((d) => !d.includes(".")) : []);
