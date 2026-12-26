// Lector: avance, notas a mano y "seguir donde quedaste". Todo por delegación: sigue andando cuando root.html cambia la página en el lugar.
{
    const raiz = document.documentElement;
    const leer = (k) => {
            try {
                return JSON.parse(localStorage.getItem(k));
            } catch {
                return null;
            }
        },
        guardar = (k, v) => {
            try {
                localStorage.setItem(k, JSON.stringify(v));
            } catch {}
        };
    const $ = (s) => document.querySelector(s);
    document.addEventListener("click", (e) => {
        const n = e.target.closest(".llamada a");
        if (n && HTMLElement.prototype.showPopover) {
            e.preventDefault();
            let c = $(".nota-suelta");
            if (!c) {
                c = Object.assign(document.createElement("aside"), { className: "nota-suelta", popover: "auto", role: "dialog", ariaLabel: "Nota", tabIndex: -1, autofocus: true });
                document.body.append(c);
            }
            const nota = $(n.hash).cloneNode(true);
            nota.querySelector(".volver")?.remove();
            nota.firstElementChild.prepend(Object.assign(document.createElement("b"), { textContent: n.textContent + ". " }));
            c.replaceChildren(...nota.childNodes);
            c.showPopover();
            c.scrollTop = 0;
        }
    });
    let pausa, clave; // clave: la de la lectura que se ve, que con Atrás no siempre es la de la dirección
    const mover = () => {
        const x = $(".lector-texto"),
            nav = $(".lector-nav");
        if (!x) return;
        const r = x.getBoundingClientRect(),
            a = scrollY < 40 ? 0 : Math.min(1, Math.max(0, (innerHeight - r.top) / r.height));
        nav.style.setProperty("--avance", a);
        clearTimeout(pausa);
        pausa = setTimeout(() => {
            if (scrollY < 300) return;
            const p = [...x.children].findIndex((e) => e.getBoundingClientRect().bottom > 110);
            guardar(clave, { p, a });
        }, 300);
    };
    addEventListener("scroll", mover, { passive: true });
    addEventListener("resize", mover);
    const centrar = () => {
        const i = $(".lector-indice"),
            a = i?.querySelector("[aria-current]");
        if (a) i.scrollTop += a.getBoundingClientRect().top - i.getBoundingClientRect().top - i.clientHeight / 2;
    };
    document.addEventListener("toggle", (e) => e.newState === "open" && e.target.id === "indice" && centrar(), true);
    const abrir = () => {
        const l = $(".lector");
        if (!l || l.dataset.listo) return;
        l.dataset.listo = 1;
        clave = "lector:" + location.pathname;
        const v = leer(clave);
        centrar();
        if (v && v.p > 2 && v.a < 0.97 && !location.hash) {
            const b = Object.assign(document.createElement("button"), { type: "button", textContent: `Seguir donde quedaste (${Math.round(v.a * 100)} %)` });
            b.onclick = () => $(".lector-texto").children[v.p]?.scrollIntoView();
            $(".lector-datos").append(b);
        }
    };
    document.addEventListener("DOMContentLoaded", () => {
        abrir();
        new MutationObserver(abrir).observe(raiz, { childList: true });
    });
}
