import { supabase } from "./supabase.js";
import { planillas } from "./planillas/index.js";

export async function consultarSocioStyle(eventId) {
  try {
    const { data, error } = await supabase
      .from("sociostyle")
      .select('eventid, "color de fondo", planilla, tipografia')
      .eq("eventid", eventId)
      .maybeSingle();

    return error ? null : data;
  } catch {
    return null;
  }
}

export function aplicarSocioStyle(container, estilo) {
  const pagina = container.parentElement;
  pagina.style.backgroundColor = estilo?.["color de fondo"] || "";
  pagina.style.fontFamily = estilo?.tipografia || "";

  const fondo = getComputedStyle(pagina).backgroundColor.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
  if (fondo) {
    const [rojo, verde, azul] = fondo.slice(1).map((componente) => {
      const canal = Number(componente) / 255;
      return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4;
    });
    const luminancia = 0.2126 * rojo + 0.7152 * verde + 0.0722 * azul;
    container.style.color = luminancia < 0.18 ? "#fff" : (luminancia < 0.23 ? "#000" : "#111827");
  }

  const identificador = estilo?.planilla;
  if (Object.hasOwn(planillas, identificador)) {
    planillas[identificador](container);
  }
}
