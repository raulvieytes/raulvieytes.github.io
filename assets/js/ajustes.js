// Ajustes de lectura. Va en el <head>, sin defer: así lo elegido está puesto antes de que se vea la página.
// Lo elegido vive en <html> (data-papel, data-fuente…) y todo escucha desde document: sigue andando cuando root.html cambia el body.
{
const raiz = document.documentElement, CLAVE = "lector-ajustes";
const PASOS = [0.8, 0.9, 1, 1.2, 1.5, 2, 2.75];
// La primera opción de cada una es la predeterminada, y no se guarda ni se marca
const OPCIONES = {
    fuente: ["literata", "atkinson", "maquina"],
    papel: ["original", "arena", "verde", "gris", "violeta", "noche"],
    renglon: ["normal", "juntos", "sueltos"],
    margen: ["normal", "anchos", "finos"],
    borde: ["parejo", "izquierda"],
};
const NORMAL = { cuerpo: 2, ...Object.fromEntries(Object.entries(OPCIONES).map(([k, v]) => [k, v[0]])) };
const $ = (s) => document.querySelector(s);
let a;

const leer = () => {
    let v;
    try { v = JSON.parse(localStorage.getItem(CLAVE)); } catch {}
    a = { ...NORMAL };
    if (PASOS[v?.cuerpo]) a.cuerpo = v.cuerpo;
    for (const k in OPCIONES) if (OPCIONES[k].includes(v?.[k])) a[k] = v[k];
};
const guardar = () => {
    try { esNormal() ? localStorage.removeItem(CLAVE) : localStorage.setItem(CLAVE, JSON.stringify(a)); } catch {}
};
const esNormal = () => Object.keys(NORMAL).every((k) => a[k] === NORMAL[k]);

// Con letra muy grande en pantalla angosta, justificar deja huecos enormes: ahí va siempre a la izquierda
const angosto = () => (Math.min(innerWidth, 688) - 48) / (18 * PASOS[a.cuerpo] * 0.48) < 24;

const aplicar = () => {
    for (const k in OPCIONES) {
        const v = k === "borde" && angosto() ? "izquierda" : a[k];
        v === NORMAL[k] ? delete raiz.dataset[k] : (raiz.dataset[k] = v);
    }
    if (a.cuerpo === NORMAL.cuerpo) {
        delete raiz.dataset.cuerpo;
        raiz.style.removeProperty("--escala");
    } else {
        raiz.dataset.cuerpo = a.cuerpo;
        raiz.style.setProperty("--escala", PASOS[a.cuerpo]);
    }
};

// Pone el panel y el botón de acuerdo con lo elegido
const mostrar = () => {
    if (!raiz.showPopover) return; // navegador viejo: ajustes.css esconde el botón
    $(".lector-ajustes-abrir")?.setAttribute("popovertarget", "ajustes");
    const p = $("#ajustes");
    $(".lector-ajustes-abrir")?.setAttribute("aria-expanded", !!p?.matches(":popover-open"));
    if (!p) return;
    for (const i of p.querySelectorAll("input")) {
        const k = i.name.slice(3);
        i.checked = i.value === String(raiz.dataset[k] ?? NORMAL[k]);
        i.disabled = k === "borde" && i.value === "parejo" && angosto();
    }
    p.querySelector('[data-ajustes="normal"]').setAttribute("aria-disabled", esNormal());
};
const avisar = (t) => { const e = $("#ajustes [data-aviso]"); if (e) e.textContent = t; };

// El renglón que se lee no se mueve: se busca la letra que está a un tercio de lo visible y se la deja a la misma altura.
// Mientras no se desplace la página se usa siempre la misma, para que no se corra de a poco.
let ancla = null;
const buscar = () => {
    if (ancla?.vale()) return ancla;
    ancla = null;
    const cuerpo = $(".lector-cuerpo");
    if (!cuerpo) return;
    const arriba = $(".barra")?.getBoundingClientRect().bottom ?? 0, c = cuerpo.getBoundingClientRect();
    const abajo = Math.min(innerHeight, (raiz.showPopover && $("#ajustes:popover-open"))?.getBoundingClientRect().top || innerHeight);
    if (c.top > arriba + (abajo - arriba) / 2) return; // todavía está en el título: arriba no cambia nada
    const x = Math.min(c.left + c.width / 2, innerWidth - 2);
    let r;
    for (let y = arriba + Math.max(24, (abajo - arriba) / 3); y > arriba && !r; y -= 12) {
        const q = document.caretPositionFromPoint?.(x, y), v = q ? null : document.caretRangeFromPoint?.(x, y);
        const n = q?.offsetNode ?? v?.startContainer, o = q?.offset ?? v?.startOffset;
        if (n?.nodeType !== 3 || !cuerpo.contains(n)) continue;
        r = document.createRange();
        const i = Math.min(o, n.length - 1);
        r.setStart(n, i);
        r.setEnd(n, i + 1);
        if (!r.getBoundingClientRect().height) r = null;
    }
    r ??= [...document.querySelectorAll(".lector-cuerpo *, .lector-sigue")].find((e) => e.getBoundingClientRect().bottom > arriba + 24);
    if (!r) return;
    const medio = () => { const b = r.getBoundingClientRect(); return r instanceof Range ? b.top + b.height / 2 : b.top; };
    const lugar = medio();
    let fin = scrollY;
    ancla = {
        vale: () => Math.abs(scrollY - fin) < 2 && (r.startContainer ?? r).isConnected,
        volver: () => { scrollBy({ top: medio() - lugar, behavior: "instant" }); fin = scrollY; },
    };
    return ancla;
};

let turno = 0;
const cambiar = async (nuevo, aviso) => {
    const este = ++turno;
    Object.assign(a, nuevo);
    guardar();
    // La letra se baja recién cuando se elige, y se cambia cuando ya llegó: el texto nunca desaparece
    if (a.fuente === "atkinson" && raiz.dataset.fuente !== "atkinson") {
        await Promise.race([
            Promise.all(["", "italic ", "bold "].map((e) => document.fonts.load(e + "1em Atkinson"))).catch(() => {}),
            new Promise((ok) => setTimeout(ok, 3000)),
        ]);
        if (este !== turno) return;
    }
    const lugar = buscar();
    raiz.style.overflowAnchor = "none"; // que el navegador no corrija también por su cuenta
    aplicar();
    mostrar();
    lugar?.volver();
    requestAnimationFrame(() => requestAnimationFrame(() => (raiz.style.overflowAnchor = "")));
    dispatchEvent(new Event("scroll")); // la línea de avance se vuelve a medir
    if (aviso) avisar(aviso);
};

document.addEventListener("change", (e) => {
    if (!e.target.matches("#ajustes input")) return;
    const k = e.target.name.slice(3), v = e.target.value;
    cambiar({ [k]: k === "cuerpo" ? +v : v });
});
document.addEventListener("click", (e) => {
    const b = e.target.closest?.("#ajustes button");
    if (!b || b.ariaDisabled === "true") return;
    if (b.dataset.ajustes) cambiar({ ...NORMAL }, "Volviste a los valores predeterminados");
});
// Al abrir, el foco entra al panel. Escape, tocar afuera y devolver el foco los resuelve popover
document.addEventListener("toggle", (e) => {
    if (e.target.id !== "ajustes") return;
    $(".lector-ajustes-abrir")?.setAttribute("aria-expanded", e.newState === "open");
    if (e.newState === "open") $("#ajustes input:checked")?.focus({ preventScroll: true });
    else avisar("");
}, true);
document.addEventListener("focusout", (e) => {
    const p = e.target.closest?.("#ajustes"), va = e.relatedTarget;
    if (p && va && !p.contains(va) && !va.matches(".lector-ajustes-abrir") && p.matches(":popover-open")) p.hidePopover();
});

const otra = () => { leer(); aplicar(); mostrar(); };
addEventListener("storage", (e) => (e.key === CLAVE || e.key === null) && otra()); // otra pestaña
addEventListener("pageshow", (e) => e.persisted && otra()); // volver con el botón Atrás
addEventListener("resize", () => { aplicar(); mostrar(); });

leer();
aplicar();
if (a.fuente === "atkinson") {
    // Se pide enseguida, como las otras fuentes, y solo si es la elegida
    const base = document.currentScript?.dataset.fuentes;
    if (base) document.head.append(Object.assign(document.createElement("link"), { rel: "preload", as: "font", type: "font/woff2", crossOrigin: "", href: base + "atkinson.woff2" }));
}
document.addEventListener("DOMContentLoaded", () => {
    mostrar();
    new MutationObserver(mostrar).observe(raiz, { childList: true }); // cambió el body
});
}
