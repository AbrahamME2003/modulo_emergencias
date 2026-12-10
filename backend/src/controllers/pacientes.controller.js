const pacientesService = require('../services/pacientes.service');
const { idPositivo } = require('../validaciones/comunes');
const ErrorApp = require('../utils/ErrorApp');
const { enviarOk } = require('../utils/respuesta');

// Convierte el :id de la URL en número y lo valida.
function leerId(req) {
  const resultado = idPositivo.safeParse(req.params.id);
  if (!resultado.success) {
    throw new ErrorApp('ERR-02', 'El identificador del paciente no es válido.', 400);
  }
  return resultado.data;
}

// GET /api/pacientes?id=&curp=&nombre=
async function buscar(req, res) {
  const pacientes = await pacientesService.buscar(req.query);
  // MSG-03: búsqueda sin resultados. No es un error: la petición salió bien,
  // simplemente no hay coincidencias. Por eso va con ok: true y lista vacía.
  const mensaje = pacientes.length === 0 ? 'MSG-03' : null;
  enviarOk(res, pacientes, mensaje);
}

// GET /api/pacientes/:id
async function obtener(req, res) {
  const paciente = await pacientesService.obtenerPorId(leerId(req));
  enviarOk(res, paciente);
}

// POST /api/pacientes → 201 Created y MSG-01 "Paciente registrado correctamente"
async function registrar(req, res) {
  const paciente = await pacientesService.registrar(req.body, req.usuario.id);
  enviarOk(res, paciente, 'MSG-01', 201);
}

// PUT /api/pacientes/:id → MSG-02 "Datos del paciente actualizados"
async function actualizar(req, res) {
  const paciente = await pacientesService.actualizar(leerId(req), req.body, req.usuario.id);
  enviarOk(res, paciente, 'MSG-02');
}

// GET /api/pacientes/:id/episodios
async function episodios(req, res) {
  const lista = await pacientesService.episodiosDe(leerId(req));
  enviarOk(res, lista);
}

module.exports = { buscar, obtener, registrar, actualizar, episodios };