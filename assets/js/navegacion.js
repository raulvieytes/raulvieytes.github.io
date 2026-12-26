// Al abrir el menú, o al apuntar un enlace con el mouse, ya se pide el fondo de esa página
const pedidas = new Set([location.pathname]);
async function adelantar(a) {
    if (!a || a.origin !== location.origin || /\.pdf$/.test(a.pathname) || pedidas.has(a.pathname) || navigator.connection?.saveData) return;
    pedidas.add(a.pathname);
    try {
        const pagina = new DOMParser().parseFromString(await (await fetch(a.href)).text(), "text/html");
        document.head.append(...pagina.querySelectorAll('link[rel="preload"][as="image"]'));
    } catch {}
}
// Con el dedo no: al bajar por la página se tocan muchas tarjetas, y serían datos gastados
document.addEventListener("pointerover", (e) => {
    const a = e.pointerType === "mouse" && e.target.closest("a[href]");
    if (a) setTimeout(() => a.matches(":hover") && adelantar(a), a.closest(".barra") ? 0 : 80);
});
document.addEventListener("click", (e) => {
    if (e.target.closest("[aria-controls='mobile-menu']")) document.querySelectorAll("#mobile-menu a").forEach(adelantar);
});

// Anterior y siguiente con mouse: cambia la página sin recargar, así el botón que queda bajo el cursor sigue marcado
let visible = location.pathname, pedido = 0;
async function pasar(url, nueva, y) {
    const este = ++pedido;
    try {
        const r = await fetch(url);
        if (!r.ok) throw r.status;
        const pagina = new DOMParser().parseFromString(await r.text(), "text/html");
        if (este !== pedido) return;
        const boton = document.activeElement.closest(":is(.libro-nav, .lector-nav) [rel]")?.rel;
        if (nueva) {
            history.replaceState({ y: scrollY }, ""); // para que Atrás vuelva al mismo renglón
            history.pushState(null, "", url);
        }
        visible = location.pathname;
        document.title = pagina.title;
        document.body.replaceWith(pagina.body);
        const ancla = !nueva && y == null && location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
        ancla ? ancla.scrollIntoView() : scrollTo(0, y ?? 0);
        if (boton) document.querySelector(`:is(.libro-nav, .lector-nav) [rel="${boton}"]`)?.focus({ focusVisible: false });
    } catch {
        location.href = url;
    }
}
document.addEventListener("click", (e) => {
    const a = e.target.closest(":is(.libro-nav, .lector-nav) [rel]");
    if (!a || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (!matchMedia("(hover: hover) and (width >= 64rem)").matches) return;
    e.preventDefault();
    pasar(a.href, true);
});
// Las flechas ← y → del teclado hacen lo mismo que esos botones. No si se usan para otra cosa: en un control, con Aa o el índice abiertos, con otra tecla o con la página agrandada
document.addEventListener("keydown", (e) => {
    const rel = { ArrowLeft: "prev", ArrowRight: "next" }[e.key];
    if (!rel || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (e.target.closest?.("input, select, textarea, [contenteditable]") || document.querySelector(":popover-open") || visualViewport?.scale > 1) return;
    document.querySelector(`:is(.libro-nav, .lector-nav) [rel="${rel}"]`)?.click();
});
// Si ya se ve esa página, solo se cancela el pedido que esté en camino
addEventListener("popstate", (e) => (location.pathname === visible ? pedido++ : pasar(location.href, false, e.state?.y)));
