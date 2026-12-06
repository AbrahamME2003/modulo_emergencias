// Órdenes de estudio (CU-13 a CU-15, RF-15 a RF-18, RN-11, RN-12).
const { query } = require('../config/db');
const ErrorApp = require('../utils/ErrorApp');
const { registrarBitacora } = require('../utils/bitacora');
const episodiosService = require('./episodios.service');
const { ESTADOS_ORDEN } = require('../validaciones/medico.validacion');

const ETIQUETAS = {
  SOLICITADO: 'Solicitado',
  EN_PROCESO: 'En proceso',
  CAPTURADO: 'Capturado',
  VALIDADO: 'Validado',
};

// Cada categoría del catálogo tiene su mensaje de éxito en el documento.
function mensajePorCategoria(categoria) {
  if (categoria === 'LABORATORIO') return 'MSG-09';
  if (categoria === 'ELECTROCARDIOGRAMA') return 'MSG-11';
  return 'MSG-10'; // RADIOGRAFIA, ULTRASONIDO, TOMOGRAFIA = imagenología
}

const SELECT_ORDEN = `
  SELECT o.id_orden, o.id_episodio, t.categoria, t.nombre AS estudio, o.indicacion_clinica,
         o.costo_aplicado, eo.nombre AS estado, o.fecha_solicitud,
         CONCAT_WS(' ', u.nombre, u.apellido_paterno) AS medico
    FROM orden_estudio o
    JOIN tipo_estudio t  ON t.id_tipo_estudio = o.id_tipo_estudio
    JOIN estado_orden eo ON eo.id_estado_orden = o.id_estado_orden
    JOIN usuario u       ON u.id_usuario = o.id_medico`;

// RF-15 a RF-17. El costo se COPIA del catálogo al momento de pedir el estudio
// (costo_aplicado): si mañana sube el precio, la cuenta de hoy no cambia.
async function solicitar(idEpisodio, { id_tipo_estudio, indicacion_clinica }, idMedico) {
  await episodiosService.obtenerActivo(idEpisodio);

  const [tipo] = await query('SELECT id_tipo_estudio, categoria, costo FROM tipo_estudio WHERE id_tipo_estudio = ?', [
    id_tipo_estudio,
  ]);
  if (!tipo) {
    throw new ErrorApp('ERR-13', 'No se puede generar la orden de estudio: el estudio no existe en el catálogo.', 400);
  }

  // id_estado_orden = 1 (SOLICITADO) lo pone la BD por defecto (RN-12 ejemplo 3).
  const resultado = await query(
    `INSERT INTO orden_estudio (id_episodio, id_tipo_estudio, id_medico, indicacion_clinica, costo_aplicado)
     VALUES (?, ?, ?, ?, ?)`,
    [idEpisodio, id_tipo_estudio, idMedico, indicacion_clinica, tipo.costo]
  );

  await registrarBitacora(idMedico, 'SOLICITAR_ESTUDIO', {
    tabla: 'orden_estudio',
    idRegistro: resultado.insertId,
    idEpisodio,
  });

  const orden = await obtener(resultado.insertId);
  return { orden, mensaje: mensajePorCategoria(tipo.categoria) };
}

async function listarPorEpisodio(idEpisodio) {
  await episodiosService.obtenerPorId(idEpisodio);
  return query(`${SELECT_ORDEN} WHERE o.id_episodio = ? ORDER BY o.fecha_solicitud DESC, o.id_orden DESC`, [idEpisodio]);
}

async function obtener(idOrden) {
  const [orden] = await query(`${SELECT_ORDEN} WHERE o.id_orden = ?`, [idOrden]);
  if (!orden) {
    throw new ErrorApp('ERR-404', 'La orden de estudio no existe.', 404);
  }
  orden.etiqueta_estado = ETIQUETAS[orden.estado];
  return orden;
}

// RF-18. Las órdenes avanzan un paso a la vez y nunca hacia atrás:
//   SOLICITADO → EN_PROCESO → CAPTURADO → VALIDADO
// Así no se puede "validar" un estudio que nadie ha capturado.
async function cambiarEstado(idOrden, nuevoEstado, idUsuario) {
  const orden = await obtener(idOrden);
  const posicionActual = ESTADOS_ORDEN.indexOf(orden.estado);
  const posicionNueva = ESTADOS_ORDEN.indexOf(nuevoEstado);

  if (posicionNueva !== posicionActual + 1) {
    const siguiente = ESTADOS_ORDEN[posicionActual + 1];
    throw new ErrorApp(
      'ERR-14',
      siguiente
        ? `El estado seleccionado para la orden no es válido. De ${ETIQUETAS[orden.estado]} solo puede pasar a ${ETIQUETAS[siguiente]}.`
        : 'La orden ya está Validada; no puede cambiar de estado.',
      409
    );
  }

  await query(
    'UPDATE orden_estudio SET id_estado_orden = (SELECT id_estado_orden FROM estado_orden WHERE nombre = ?) WHERE id_orden = ?',
    [nuevoEstado, idOrden]
  );
  await registrarBitacora(idUsuario, `ORDEN_${nuevoEstado}`, {
    tabla: 'orden_estudio',
    idRegistro: idOrden,
    idEpisodio: orden.id_episodio,
  });
  return obtener(idOrden);
}

module.exports = { solicitar, listarPorEpisodio, obtener, cambiarEstado };
