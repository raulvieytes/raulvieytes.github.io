// Cuts a PDF exported by Google Docs into one PDF per chapter, keeping its paragraphs, which other tools lose.
// The objects are copied as they are, with the same numbers; what a part does not use is left out.
import { readFileSync } from "node:fs";

export function partir(archivo, inicios) {
  const raw = readFileSync(archivo, "latin1");
  const xref = +raw.match(/startxref\s+(\d+)\s+%%EOF\s*$/)?.[1];
  const tabla = raw.slice(xref).match(/^xref\s+0 (\d+)\s+([^]*?)trailer\s*<<([^]*?)>>\s*startxref/);
  if (!tabla || !raw.includes("/StructTreeRoot")) throw Error("only a PDF downloaded from Google Docs can be cut");
  const lugares = [...tabla[2].matchAll(/^(\d{10}) \d{5} ([nf])/gm)]
    .map((m, id) => ({ id, en: +m[1], vale: m[2] === "n" }))
    .filter((o) => o.vale);
  const orden = lugares.sort((a, b) => a.en - b.en);
  const objetos = new Map(orden.map((o, i) => [o.id, raw.slice(o.en, orden[i + 1]?.en ?? xref)]));
  const dic = (id) => objetos.get(id)?.split(/>>\s*stream\r?\n/)[0] ?? "";
  const refs = (s) => [...s.matchAll(/(\d+) 0 R\b/g)].map((m) => +m[1]);
  const uno = (s, k) => +s.match(new RegExp(`/${k} (\\d+) 0 R`))?.[1];

  const raiz = uno(tabla[3], "Root"),
    info = uno(tabla[3], "Info"),
    catalogo = dic(raiz);
  const hojas = (id) => (/\/Type \/Pages\b/.test(dic(id)) ? refs(dic(id).match(/\/Kids \[([^\]]*)\]/)[1]).flatMap(hojas) : [id]);
  const arbol = uno(catalogo, "Pages"),
    paginas = hojas(arbol);
  if (inicios.some((p, i) => !Number.isInteger(p) || p < 1 || p > paginas.length || (i && p <= inicios[i - 1])))
    throw Error(`the first pages of the chapters must go up, between 1 and ${paginas.length}`);

  return inicios.map((primera, i) => {
    const mias = paginas.slice(primera - 1, (inicios[i + 1] ?? paginas.length + 1) - 1);
    const ajena = new Set(paginas.filter((p) => !mias.includes(p)));
    // A paragraph stays if any of its pages does, without the pieces of the others
    const parrafo = (id) => {
      const s = dic(id);
      if (!/\/Type \/StructElem\b/.test(s)) return s;
      const corte = s.indexOf("/K "),
        propia = ajena.has(uno(s.replace(/<<\/Type \/(MCR|OBJR)[^]*?>>/g, ""), "Pg"));
      if (corte < 0) return propia ? null : s;
      let k = s.slice(corte).replace(/<<\/Type \/(?:MCR|OBJR)[^]*?>>/g, (x) => (ajena.has(uno(x, "Pg")) ? "" : x));
      if (propia) k = k.replace(/(<<[^]*?>>)|(\d+ 0 R)|(\/MCID \d+)|\b\d+\b/g, (x, a, b) => (a || b ? x : ""));
      const sin = k.replace(/\d+ 0 R/g, "");
      if (!/<<|\d/.test(sin) && !refs(k).some((h) => queda(h))) return null;
      return s.slice(0, corte) + k;
    };
    const vistos = new Map();
    const queda = (id) => {
      if (!vistos.has(id)) vistos.set(id, parrafo(id));
      return vistos.get(id) !== null;
    };

    const nuevos = new Map([
      [
        arbol,
        `${arbol} 0 obj\n<</Type /Pages\n/Count ${mias.length}\n/Kids [${mias.map((p) => `${p} 0 R`).join(" ")}]>>\nendobj\n`,
      ],
      [
        raiz,
        objetos
          .get(raiz)
          .replace(/\n\/(Outlines|Dests|Names|OpenAction) (\d+ 0 R|\[[^\]]*\])/g, "")
          .replace(/\n\/PageMode \/\w+/, ""),
      ],
    ]);
    const cola = [raiz, info].filter(Boolean),
      van = new Set(cola);
    while (cola.length) {
      const id = cola.shift();
      if (!nuevos.has(id)) {
        const s = dic(id);
        const limpio = /\/Type \/StructElem\b/.test(s) ? (queda(id), vistos.get(id)) : s;
        let todo = limpio + objetos.get(id).slice(s.length);
        if (mias.includes(id)) todo = todo.replace(/\/Parent \d+ 0 R/, `/Parent ${arbol} 0 R`);
        nuevos.set(id, todo);
      }
      for (const r of refs(nuevos.get(id).split(/>>\s*stream\r?\n/)[0]))
        if (!van.has(r) && objetos.has(r) && !ajena.has(r) && queda(r)) {
          van.add(r);
          cola.push(r);
        }
    }

    let pdf = raw.slice(0, orden[0].en);
    const filas = new Map();
    for (const id of [...van].sort((a, b) => a - b)) {
      filas.set(id, pdf.length);
      pdf += nuevos.get(id);
    }
    const total = +tabla[1],
      fin = pdf.length;
    pdf += `xref\n0 ${total}\n`;
    for (let id = 0; id < total; id++)
      pdf += filas.has(id) ? `${String(filas.get(id)).padStart(10, "0")} 00000 n \n` : "0000000000 65535 f \n";
    pdf += `trailer\n<</Size ${total}\n/Root ${raiz} 0 R${info ? `\n/Info ${info} 0 R` : ""}>>\nstartxref\n${fin}\n%%EOF\n`;
    return Buffer.from(pdf, "latin1");
  });
}
