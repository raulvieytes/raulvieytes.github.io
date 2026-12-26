// Lectura: avance, menú que se corre, notas a mano y "seguir donde quedaste". Sin esto la página se lee igual.
const raiz = document.documentElement;
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const leer = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const hoja = document.querySelector(".lector-texto");

if (hoja) {
    const clave = "lectura:" + location.pathname;
    const parrafos = [...hoja.children];
    const linea = Object.assign(document.createElement("div"), { className: "lector-avance" });
    linea.setAttribute("aria-hidden", "true");
    document.body.append(linea);

    // Hasta dónde se llegó: se guarda el párrafo, que no cambia al girar el teléfono ni al agrandar la letra
    const antes = leer(clave);
    let boton;
    if (antes && antes.p > 2 && antes.a < 0.97 && !location.hash) {
        boton = Object.assign(document.createElement("button"), { type: "button", className: "lector-seguir", textContent: `Seguir donde quedaste (${Math.round(antes.a * 100)} %)` });
        boton.onclick = () => { parrafos[antes.p]?.scrollIntoView({ block: "start" }); boton.remove(); raiz.classList.remove("leyendo"); };
        document.body.append(boton);
    }

    let ultimo = scrollY, espera;
    const mover = () => {
        const caja = hoja.getBoundingClientRect();
        const avance = Math.min(1, Math.max(0, (innerHeight - caja.top) / caja.height));
        const parte = scrollY < 40 ? 0 : avance;
        linea.style.transform = `scaleX(${parte})`;
        if (Math.abs(scrollY - ultimo) > 8) {
            raiz.classList.toggle("leyendo", scrollY > ultimo && scrollY > 160 && avance < 1);
            ultimo = scrollY;
        }
        if (scrollY > innerHeight * 1.5) boton?.remove();
        clearTimeout(espera);
        espera = setTimeout(() => {
            if (scrollY < 200) return; // abrir y mirar no borra lo guardado
            const p = parrafos.findIndex((e) => e.getBoundingClientRect().bottom > 90);
            guardar(clave, { p: p < 0 ? parrafos.length - 1 : p, a: avance });
        }, 300);
    };
    addEventListener("scroll", mover, { passive: true });
    addEventListener("resize", mover);

    // La nota aparece abajo de la pantalla; se va tocando afuera o con Escape. Sin popover, el enlace baja a la nota
    if (HTMLElement.prototype.showPopover) {
        const caja = Object.assign(document.createElement("aside"), { className: "nota-suelta" });
        caja.popover = "auto";
        caja.tabIndex = -1; // el foco pasa a la nota y, al cerrarla, vuelve a la llamada
        caja.setAttribute("aria-label", "Nota");
        document.body.append(caja);
        hoja.addEventListener("click", (e) => {
            const a = e.target.closest(".llamada a");
            if (!a) return;
            e.preventDefault();
            const nota = document.querySelector(a.hash).cloneNode(true);
            nota.querySelector(".volver")?.remove();
            nota.firstElementChild.prepend(Object.assign(document.createElement("b"), { textContent: a.textContent + ". " }));
            caja.replaceChildren(...nota.childNodes);
            caja.showPopover();
            caja.scrollTop = 0;
            caja.focus();
        });
    }
}
