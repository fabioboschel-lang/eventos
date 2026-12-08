export function cargarDatos(container, evento) {
  const imagen = container.querySelector("#eventoImagen");
  if (evento.imagen) {
    imagen.parentElement.hidden = false;
    imagen.addEventListener("error", () => { imagen.parentElement.hidden = true; }, { once: true });
    imagen.src = evento.imagen;
  }

  container.querySelector("#eventoNombre").textContent = evento.nombre || "Evento";

  const descripcion = container.querySelector("#eventoDescripcion");
  descripcion.textContent = evento.descripcion || "";
  descripcion.hidden = !evento.descripcion;

  const ubicacion = container.querySelector("#eventoUbicacion");
  ubicacion.textContent = evento.ubicacion || "";
  ubicacion.hidden = !evento.ubicacion;

  const fecha = new Date(evento.fecha);
  container.querySelector("#eventoFecha").textContent =
    evento.fecha && !Number.isNaN(fecha.getTime())
      ? fecha.toLocaleString("es-AR", { dateStyle: "full", timeStyle: "short" })
      : "Fecha a confirmar";
}
