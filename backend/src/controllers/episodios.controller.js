const episodiosService = require('../services/episodios.service');
const triageService = require('../services/triage.service');
const signosService = require('../services/signos.service');
const espaciosService = require('../services/espacios.service');
const { idPositivo } = require('../validaciones/comunes');
const ErrorApp = require('../utils/ErrorApp');
const { enviarOk } = require('../utils/respuesta');

function leerIdEpisodio(req) {
  const resultado = idPositivo.safeParse(req.params.id);
  if (!resultado.success) {
    throw new ErrorApp('ERR-02', 'El identificador del episodio no es válido.', 400);
  }
  return resultado.data;
}

// POST /api/episodios → MSG-20, más advertencias de capacidad si las hay.
async function registrarIngreso(req, res) {
  const { episodio, advertencias } = await episodiosService.registrarIngreso(req.body, req.usuario.id);
  enviarOk(res, episodio, 'MSG-20', 201, advertencias);
}

// GET /api/episodios/:id
async function obtener(req, res) {
  const episodio = await episodiosService.obtenerPorId(leerIdEpisodio(req));
  enviarOk(res, episodio);
}

// POST /api/episodios/:id/triage → MSG-04
async function clasificarTriage(req, res) {
  const episodio = await triageService.clasificar(leerIdEpisodio(req), req.body.nivel, req.usuario.id);
  enviarOk(res, episodio, 'MSG-04');
}

// POST /api/episodios/:id/signos → MSG-06
async function registrarSignos(req, res) {
  const registro = await signosService.registrar(leerIdEpisodio(req), req.body, req.usuario.id);
  enviarOk(res, registro, 'MSG-06', 201);
}

// GET /api/episodios/:id/signos
async function consultarSignos(req, res) {
  const historial = await signosService.consultar(leerIdEpisodio(req));
  enviarOk(res, historial);
}

// POST /api/episodios/:id/asignacion → MSG-07
async function asignarEspacio(req, res) {
  const episodio = await espaciosService.asignar(leerIdEpisodio(req), req.body.id_espacio, req.usuario.id);
  enviarOk(res, episodio, 'MSG-07', 201);
}

module.exports = {
  registrarIngreso,
  obtener,
  clasificarTriage,
  registrarSignos,
  consultarSignos,
  asignarEspacio,
};
