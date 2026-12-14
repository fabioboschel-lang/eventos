/*

==========================================================

CARGAR DATOS DEL EVENTO

==========================================================
*/


export function cargarDatos(
  evento
) {


  /*

  ========================================================

  RENDERIZAR IMAGEN

  ========================================================
  */


  document
  .getElementById("eventoImagen")
  .src =
  evento.imagen;


  /*

  ========================================================

  RENDERIZAR NOMBRE

  ========================================================
  */


  document
  .getElementById("eventoNombre")
  .textContent =
  evento.nombre;


  /*

  ========================================================

  RENDERIZAR DESCRIPCIÓN

  ========================================================
  */


  document
  .getElementById("eventoDescripcion")
  .textContent =
  evento.descripcion;


  /*

  ========================================================

  RENDERIZAR FECHA

  ========================================================
  */


  document
  .getElementById("eventoUbicacion")
  .textContent =
  evento.ubicacion || "";


  const fecha =
  new Date(
    evento.fecha
  );


  document
  .getElementById("eventoFecha")
  .textContent =
  `📅 ${fecha.toLocaleString(
    "es-AR",
    {
      dateStyle:
        "full",

      timeStyle:
        "short"
    }
  )}`;


  // El precio pertenece a cada tipo de entrada de ticketsdate.
  document.getElementById("eventoValor").hidden = true;
}
