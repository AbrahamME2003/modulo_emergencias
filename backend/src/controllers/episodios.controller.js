const episodiosService = require('../services/episodios.service');
const { idPositivo } = require('../validaciones/comunes');
const ErrorApp = require('../utils/ErrorApp');
const { enviarOk } = require('../utils/respuesta');

// POST /api/episodios → MSG-20 "Ingreso a emergencias registrado"
async function registrarIngreso(req, res) {
  const episodio = await episodiosService.registrarIngreso(req.body, req.usuario.id);
  enviarOk(res, episodio, 'MSG-20', 201);
}

// GET /api/episodios/:id
async function obtener(req, res) {
  const resultado = idPositivo.safeParse(req.params.id);
  if (!resultado.success) {
    throw new ErrorApp('ERR-02', 'El identificador del episodio no es válido.', 400);
  }
  const episodio = await episodiosService.obtenerPorId(resultado.data);
  enviarOk(res, episodio);
}

module.exports = { registrarIngreso, obtener };
