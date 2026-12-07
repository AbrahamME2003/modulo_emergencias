// Cliente único para hablar con el backend con Fetch API.
// Todas las respuestas exitosas tienen la forma { ok: true, data, mensaje, advertencias? }.
import { API_URL, USE_MOCKS } from '../config';
import { ApiError } from './errors';
import { mockRequest } from './mock';

const CLAVE_TOKEN = 'urgencias_token';
export const guardarToken = (t) => localStorage.setItem(CLAVE_TOKEN, t);
export const leerToken = () => localStorage.getItem(CLAVE_TOKEN);
export const borrarToken = () => localStorage.removeItem(CLAVE_TOKEN);

// AuthContext registra aquí qué hacer cuando el servidor responde 401 (sesión vencida).
let alExpirarSesion = null;
export const registrarAlExpirar = (fn) => {
  alExpirarSesion = fn;
};

export async function api(metodo, ruta, { body, query, blob = false } = {}) {
  if (USE_MOCKS) return mockRequest(metodo, ruta, { body, query, blob, token: leerToken() });

  const params = new URLSearchParams();
  Object.entries(query || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') params.append(k, String(v).trim());
  });
  const url = `${API_URL}${ruta}${params.toString() ? `?${params}` : ''}`;

  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = leerToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let respuesta;
  try {
    respuesta = await fetch(url, { method: metodo, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError('ERR-RED', 'No se pudo conectar con el servidor. Verifique que el backend esté encendido.');
  }

  if (blob && respuesta.ok) return respuesta.blob();

  let json = null;
  try {
    json = await respuesta.json();
  } catch {
    /* respuesta sin JSON */
  }

  if (!respuesta.ok || !json || json.ok === false) {
    if (respuesta.status === 401 && ruta !== '/auth/login' && alExpirarSesion) alExpirarSesion();
    const e = json?.error;
    throw new ApiError(
      e?.codigo || 'ERR-25',
      e?.mensaje || 'Ocurrió un problema al guardar la información. Intente nuevamente.',
      respuesta.status,
      e?.detalles ?? null
    );
  }
  return json;
}
