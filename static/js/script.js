// El número de WhatsApp y los precios se cambian en app.py
const WHATSAPP = document.body.dataset.whatsapp;
const SEGUNDOS_CARRUSEL = 5;
const CANTIDAD_MAXIMA = 99;

/* ---------- Carrusel ---------- */
const carrusel = document.querySelector(".carrusel");
const diapositivas = [...carrusel.querySelectorAll(".diapositiva")];
const puntos = [...carrusel.querySelectorAll(".puntos button")];
const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");
let actual = 0;
let reloj = null;

function mostrar(indice) {
  actual = (indice + diapositivas.length) % diapositivas.length;
  diapositivas.forEach((d, i) => {
    d.classList.toggle("activa", i === actual);
    d.inert = i !== actual;
  });
  puntos.forEach((p, i) => {
    if (i === actual) p.setAttribute("aria-current", "true");
    else p.removeAttribute("aria-current");
  });
}

function pausar() {
  clearInterval(reloj);
}

function avanzarSolo() {
  pausar();
  const enPausa = carrusel.matches(".con-mouse") || carrusel.querySelector(":focus-visible");
  if (enPausa || sinMovimiento.matches || document.hidden) return;
  reloj = setInterval(() => mostrar(actual + 1), SEGUNDOS_CARRUSEL * 1000);
}

function irA(indice) {
  mostrar(indice);
  avanzarSolo(); // reinicia la cuenta después de un cambio manual
}

carrusel.querySelector(".anterior").addEventListener("click", () => irA(actual - 1));
carrusel.querySelector(".siguiente").addEventListener("click", () => irA(actual + 1));
puntos.forEach((p, i) => p.addEventListener("click", () => irA(i)));

// Pausa al pasar el mouse o al navegar con el teclado
carrusel.addEventListener("pointerenter", (e) => {
  if (e.pointerType !== "mouse") return;
  carrusel.classList.add("con-mouse");
  pausar();
});
carrusel.addEventListener("pointerleave", () => {
  carrusel.classList.remove("con-mouse");
  avanzarSolo();
});
carrusel.addEventListener("focusin", avanzarSolo);
carrusel.addEventListener("focusout", () => setTimeout(avanzarSolo));
document.addEventListener("visibilitychange", avanzarSolo);

// Deslizar con el dedo
let toque = null;
carrusel.addEventListener("touchstart", (e) => {
  toque = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  pausar();
}, { passive: true });
carrusel.addEventListener("touchend", (e) => {
  if (toque) {
    const dx = e.changedTouches[0].clientX - toque.x;
    const dy = e.changedTouches[0].clientY - toque.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) mostrar(actual + (dx < 0 ? 1 : -1));
  }
  toque = null;
  avanzarSolo();
});
carrusel.addEventListener("touchcancel", () => {
  toque = null;
  avanzarSolo();
});

avanzarSolo();

/* ---------- Selección de productos ---------- */
const productos = [...document.querySelectorAll(".tarjeta")].map((tarjeta) => ({
  tarjeta,
  nombre: tarjeta.dataset.nombre,
  centavos: Math.round(Number(tarjeta.dataset.precio) * 100),
  cantidad: 0, // 0 = no escogido
}));

const lista = document.querySelector(".lineas");
const vacio = document.querySelector(".vacio");
const total = document.querySelector(".total");
const formulario = document.querySelector(".resumen-datos");
const botonPedir = formulario.querySelector("button");
const flotante = document.querySelector(".flotante");
const contador = document.querySelector(".contador");

const dinero = (centavos) => "$" + (centavos / 100).toFixed(2);
const elegidos = () => productos.filter((p) => p.cantidad > 0);
const sumaTotal = () => elegidos().reduce((s, p) => s + p.cantidad * p.centavos, 0);

function cambiarCantidad(producto, cantidad) {
  producto.cantidad = Math.max(0, Math.min(CANTIDAD_MAXIMA, cantidad));
  actualizar();
}

function actualizar() {
  productos.forEach(({ tarjeta, cantidad }) => {
    const elegido = cantidad > 0;
    const boton = tarjeta.querySelector(".escoger");
    tarjeta.classList.toggle("elegida", elegido);
    boton.setAttribute("aria-pressed", elegido);
    boton.textContent = elegido ? "Escogido" : "Escoger";
    tarjeta.querySelector(".cantidad").hidden = !elegido;
    tarjeta.querySelector("output").textContent = cantidad || 1;
  });

  const pedido = elegidos();
  lista.replaceChildren(...pedido.map((p) => {
    const linea = document.createElement("li");
    const texto = document.createElement("span");
    const subtotal = document.createElement("span");
    texto.textContent = `${p.cantidad} x ${p.nombre}`;
    subtotal.textContent = dinero(p.cantidad * p.centavos);
    linea.append(texto, subtotal);
    return linea;
  }));

  const hayPedido = pedido.length > 0;
  vacio.hidden = hayPedido;
  total.hidden = !hayPedido;
  total.querySelector("strong").textContent = dinero(sumaTotal());
  botonPedir.disabled = !hayPedido;

  const unidades = pedido.reduce((s, p) => s + p.cantidad, 0);
  contador.hidden = !hayPedido;
  contador.textContent = unidades;
  flotante.setAttribute("aria-label", hayPedido
    ? `Pedir por WhatsApp, ${unidades} en tu pedido`
    : "Escribir por WhatsApp");
}

productos.forEach((producto) => {
  const { tarjeta } = producto;
  const escoger = tarjeta.querySelector(".escoger");
  escoger.addEventListener("click", () => cambiarCantidad(producto, producto.cantidad ? 0 : 1));
  tarjeta.querySelector(".mas").addEventListener("click", () => cambiarCantidad(producto, producto.cantidad + 1));
  tarjeta.querySelector(".menos").addEventListener("click", () => {
    cambiarCantidad(producto, producto.cantidad - 1);
    if (!producto.cantidad) escoger.focus({ preventScroll: true });
  });
});

// "Lo quiero": baja al pedido con ese sabor ya escogido
document.querySelectorAll("[data-quiero]").forEach((enlace) => {
  enlace.addEventListener("click", () => {
    const producto = productos[enlace.dataset.quiero];
    if (!producto.cantidad) cambiarCantidad(producto, 1);
  });
});

/* ---------- WhatsApp ---------- */
function crearMensaje() {
  const pedido = elegidos();
  if (!pedido.length) {
    return "Hola Grosellados Friends 🍒, quisiera más información sobre sus dulces de grosella.";
  }

  const cliente = document.querySelector("#cliente").value.trim();
  const nota = document.querySelector("#nota").value.trim();
  const lineas = [
    "Hola Grosellados Friends 🍒, quiero hacer este pedido:",
    "",
    ...pedido.map((p) => `• ${p.cantidad} x ${p.nombre} – ${dinero(p.cantidad * p.centavos)}`),
    "",
    `Total: ${dinero(sumaTotal())}`,
  ];
  if (cliente) lineas.push(`Nombre: ${cliente}`);
  if (nota) lineas.push(`Nota: ${nota}`);
  lineas.push("", "¡Gracias!");
  return lineas.join("\n");
}

const enlaceWhatsApp = () => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(crearMensaje())}`;

flotante.addEventListener("click", () => {
  flotante.href = enlaceWhatsApp();
});

formulario.addEventListener("submit", (e) => {
  e.preventDefault();
  if (elegidos().length) window.open(enlaceWhatsApp(), "_blank", "noopener");
});

actualizar();
