export function obtenerEventoID() {
  const [, id] = window.location.hash.match(/^#\/?evento\/([^/]+)\/?$/) || [];

  try {
    return id ? decodeURIComponent(id) : null;
  } catch {
    return null;
  }
}
