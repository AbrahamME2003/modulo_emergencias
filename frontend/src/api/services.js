// Una función por cada endpoint del backend (ver backend/src/routes). Las pantallas usan
// estas funciones y no escriben URLs directamente.
import { api } from './client';

export const auth = {
  login: (usuario, contrasena) => api('POST', '/auth/login', { body: { usuario, contrasena } }),
  me: () => api('GET', '/auth/me'),
};

export const pacientes = {
  buscar: (filtros = {}) => api('GET', '/pacientes', { query: filtros }),
  obtener: (id) => api('GET', `/pacientes/${id}`),
  crear: (datos) => api('POST', '/pacientes', { body: datos }),
  actualizar: (id, datos) => api('PUT', `/pacientes/${id}`, { body: datos }),
  episodios: (id) => api('GET', `/pacientes/${id}/episodios`),
};

export const episodios = {
  crear: (id_paciente, motivo_ingreso) => api('POST', '/episodios', { body: { id_paciente, motivo_ingreso } }),
  obtener: (id) => api('GET', `/episodios/${id}`),
  cargos: (id) => api('GET', `/episodios/${id}/cargos`),
  triage: (id, nivel) => api('POST', `/episodios/${id}/triage`, { body: { nivel } }),
  signos: (id) => api('GET', `/episodios/${id}/signos`),
  registrarSignos: (id, datos) => api('POST', `/episodios/${id}/signos`, { body: datos }),
  asignar: (id, id_espacio) => api('POST', `/episodios/${id}/asignacion`, { body: { id_espacio } }),
  expediente: (id) => api('GET', `/episodios/${id}/expediente`),
  valoracion: (id, datos) => api('POST', `/episodios/${id}/valoraciones`, { body: datos }),
  ordenes: (id) => api('GET', `/episodios/${id}/ordenes`),
  solicitarOrden: (id, datos) => api('POST', `/episodios/${id}/ordenes`, { body: datos }),
  recursos: (id) => api('GET', `/episodios/${id}/recursos`),
  // tipo: 'medicamento' | 'insumo' | 'procedimiento'
  registrarRecurso: (id, tipo, datos) => api('POST', `/episodios/${id}/${tipo}s`, { body: datos }),
  egreso: (id, datos) => api('POST', `/episodios/${id}/egreso`, { body: datos }),
};

export const ordenes = {
  cambiarEstado: (id, estado) => api('PATCH', `/ordenes/${id}/estado`, { body: { estado } }),
};

export const area = {
  listaEspera: () => api('GET', '/lista-espera'),
  espacios: () => api('GET', '/espacios'),
  cambiarEstadoEspacio: (id, estado, observaciones) =>
    api('PATCH', `/espacios/${id}/estado`, { body: { estado, observaciones } }),
  capacidad: () => api('GET', '/capacidad'),
  catalogo: (nombre) => api('GET', `/catalogos/${nombre}`),
};

export const reportes = {
  todos: (desde, hasta) => api('GET', '/reportes', { query: { desde, hasta } }),
  csv: (tipo, desde, hasta) => api('GET', `/reportes/${tipo}`, { query: { desde, hasta, formato: 'csv' }, blob: true }),
};
