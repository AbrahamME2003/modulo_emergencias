// Consultas del área en general: lista de espera, espacios, capacidad y catálogos.
const triageService = require('../services/triage.service');
const espaciosService = require('../services/espacios.service');
const capacidadService = require('../services/capacidad.service');
const { query } = require('../config/db');
const { idPositivo } = require('../validaciones/comunes');
const ErrorApp = require('../utils/ErrorApp');
const { enviarOk } = require('../utils/respuesta');

// GET /api/lista-espera → MSG-05 si no hay nadie esperando
async function listaEspera(req, res) {
  const lista = await triageService.listaDeEspera();
  const vacia = lista.en_espera.length === 0 && lista.pendientes_triage.length === 0;
  enviarOk(res, lista, vacia ? 'MSG-05' : null);
}

// GET /api/espacios
async function listarEspacios(req, res) {
  enviarOk(res, await espaciosService.listar());
}

// PATCH /api/espacios/:id/estado → MSG-08 "Estado del espacio actualizado a {estado}"
async function cambiarEstadoEspacio(req, res) {
  const resultado = idPositivo.safeParse(req.params.id);
  if (!resultado.success) {
    throw new ErrorApp('ERR-02', 'El identificador del espacio no es válido.', 400);
  }
  const cambio = await espaciosService.cambiarEstado(
    resultado.data,
    req.body.estado,
    req.body.observaciones,
    req.usuario.id
  );
  enviarOk(res, cambio, 'MSG-08');
}

// GET /api/capacidad → ocupación, personal y alertas activas.
// También recalcula las alertas, por si cambió el personal disponible.
async function capacidad(req, res) {
  const { estado, advertencias } = await capacidadService.evaluarAlertas();
  enviarOk(res, { ...estado, alertas: await capacidadService.alertasActivas() }, null, 200, advertencias);
}

// GET /api/alertas
async function alertas(req, res) {
  enviarOk(res, await capacidadService.alertasActivas());
}

// GET /api/catalogos/... → listas para llenar los <select> del frontend.
// ¿Por qué pedirlas a la API y no escribirlas en el frontend? Si mañana se
// agrega un estudio o cambia un precio, basta con cambiar la BD.
const CATALOGOS = {
  'niveles-triage': 'SELECT id_nivel, color, descripcion, prioridad, tiempo_max_min FROM nivel_triage ORDER BY prioridad',
  'estados-espacio': 'SELECT id_estado_espacio, nombre FROM estado_espacio ORDER BY id_estado_espacio',
  'tipos-estudio': 'SELECT id_tipo_estudio, categoria, nombre, costo FROM tipo_estudio ORDER BY categoria, nombre',
  medicamentos: 'SELECT id_medicamento, nombre, presentacion, precio_unitario FROM medicamento ORDER BY nombre',
  insumos: 'SELECT id_insumo, nombre, unidad, precio_unitario FROM insumo ORDER BY nombre',
  procedimientos: 'SELECT id_procedimiento, nombre, costo FROM procedimiento ORDER BY nombre',
  'tipos-egreso': 'SELECT id_tipo_egreso, nombre FROM tipo_egreso ORDER BY id_tipo_egreso',
};

async function catalogo(req, res) {
  const sql = CATALOGOS[req.params.nombre];
  if (!sql) {
    throw new ErrorApp('ERR-404', `No existe el catálogo "${req.params.nombre}".`, 404);
  }
  enviarOk(res, await query(sql));
}

module.exports = { listaEspera, listarEspacios, cambiarEstadoEspacio, capacidad, alertas, catalogo };
