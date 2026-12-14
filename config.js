// En localhost y orígenes de pruebas usar únicamente los proyectos aislados.
// Los valores de los dos sitios existentes son los que ya utilizaba el checkout.
const origen = globalThis.location?.origin;
const publicado = origen === "https://ventas.passflow.space" ||
  (origen === "https://fabioboschel-lang.github.io" && location.pathname.startsWith("/eventos/"));

export const ventas = publicado ? {
  url: "https://qexgbswdbwlpydolpcll.supabase.co",
  clave: "sb_publishable_3Vo6VOuDzVbN5355c9HeDA_1YwQPR6l"
} : {
  url: "http://127.0.0.1:54321",
  clave: "sb_publishable_reemplazar_por_clave_local"
};

export const compradores = publicado ? {
  url: "https://uumcsdpfggtdinhvhvqy.supabase.co",
  clave: "sb_publishable_Nlzh5xlBaD12RxYYkex3OQ_XtW7Emig"
} : {
  url: "http://localhost:55321",
  clave: "sb_publishable_reemplazar_por_clave_compradores_local"
};

export const MERCADO_PAGO_PUBLIC_KEY = publicado
  ? "APP_USR-c92cedc2-0108-40f5-8368-c5a92bc6a41d"
  : "TEST-reemplazar_por_clave_publica_de_prueba";

export const vendedoresHabilitados = true;
