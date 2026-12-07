// Controladores de la atención médica: valoración, expediente, estudios,
// recursos, cargos y egreso.
const valoracionService = require('../services/valoracion.service');
const expedienteService = require('../services/expediente.service');
const estudiosService = require('../services/estudios.service');
const recursosService = require('../services/recursos.service');
const cargosService = require('../services/cargos.service');
const egresoService = require('../services/egreso.service');
const { idPositivo } = require('../validaciones/comunes');
const ErrorApp = require('../utils/ErrorApp');
const { enviarOk } = require('../utils/respuesta');

function leerId(req, nombre = 'episodio') {
  const resultado = idPositivo.safeParse(req.params.id);
  if (!resultado.success) {
    throw new ErrorApp('ERR-02', `El identificador del ${nombre} no es válido.`, 400);
  }
  return resultado.data;
}

// POST /api/episodios/:id/valoraciones
async function registrarValoracion(req, res) {
  const valoracion = await valoracionService.registrar(leerId(req), req.body, req.usuario.id);
  enviarOk(res, valoracion, 'Valoración médica registrada correctamente.', 201);
}

// GET /api/episodios/:id/expediente
async function expediente(req, res) {
  enviarOk(res, await expedienteService.obtener(leerId(req)));
}

// POST /api/episodios/:id/ordenes → MSG-09, MSG-10 o MSG-11 según la categoría
async function solicitarEstudio(req, res) {
  const { orden, mensaje } = await estudiosService.solicitar(leerId(req), req.body, req.usuario.id);
  enviarOk(res, orden, mensaje, 201);
}

// GET /api/episodios/:id/ordenes
async function listarEstudios(req, res) {
  enviarOk(res, await estudiosService.listarPorEpisodio(leerId(req)));
}

// GET /api/ordenes/:id → MSG-12 "Estado actual de la orden: {estado}"
async function obtenerOrden(req, res) {
  enviarOk(res, await estudiosService.obtener(leerId(req, 'orden')), 'MSG-12');
}

// PATCH /api/ordenes/:id/estado
async function cambiarEstadoOrden(req, res) {
  const orden = await estudiosService.cambiarEstado(leerId(req, 'orden'), req.body.estado, req.usuario.id);
  enviarOk(res, orden, 'MSG-12');
}

// POST /api/episodios/:id/medicamentos | /insumos | /procedimientos → MSG-13, 14, 15
function registrarRecurso(tipo) {
  return async (req, res) => {
    const { mensaje, ...registro } = await recursosService.registrar(tipo, leerId(req), req.body, req.usuario.id);
    enviarOk(res, registro, mensaje, 201);
  };
}

// GET /api/episodios/:id/recursos
async function listarRecursos(req, res) {
  enviarOk(res, await recursosService.listar(leerId(req)));
}

// GET /api/episodios/:id/cargos → MSG-16 "Resumen de cargos del paciente: total {monto} MXN"
async function resumenCargos(req, res) {
  enviarOk(res, await cargosService.obtenerResumen(leerId(req)), 'MSG-16');
}

// POST /api/episodios/:id/egreso → MSG-18 (+ avisos MSG-19 / MSG-17)
async function registrarEgreso(req, res) {
  const resultado = await egresoService.registrar(leerId(req), req.body, req.usuario.id);
  enviarOk(res, resultado, 'MSG-18', 201);
}

module.exports = {
  registrarValoracion,
  expediente,
  solicitarEstudio,
  listarEstudios,
  obtenerOrden,
  cambiarEstadoOrden,
  registrarRecurso,
  listarRecursos,
  resumenCargos,
  registrarEgreso,
};
