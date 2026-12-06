// Valoración médica y expediente del episodio (CU-11, CU-12, RF-13, RF-14).
const { query } = require('../config/db');
const ErrorApp = require('../utils/ErrorApp');
const { registrarBitacora } = require('../utils/bitacora');
const episodiosService = require('./episodios.service');

const CAMPOS = ['motivo_consulta', 'antecedentes', 'diagnostico_preliminar', 'indicaciones', 'observaciones', 'evolucion'];

// RF-13. Un episodio puede tener varias valoraciones (la primera y las notas
// de evolución posteriores); por eso siempre se inserta, nunca se sobrescribe.
async function registrar(idEpisodio, datos, idMedico) {
  const episodio = await episodiosService.obtenerActivo(idEpisodio);

  // RN-01 ejemplo negativo 3: sin triage no se pasa a valoración (ERR-05).
  if (episodio.estado === 'PENDIENTE_TRIAGE') {
    throw new ErrorApp(
      'ERR-05',
      'El paciente no cuenta con una clasificación de triage registrada. Debe clasificarse antes de la valoración.',
      409
    );
  }

  const resultado = await query(
    `INSERT INTO valoracion_medica (id_episodio, id_medico, ${CAMPOS.join(', ')})
     VALUES (?, ?, ${CAMPOS.map(() => '?').join(', ')})`,
    [idEpisodio, idMedico, ...CAMPOS.map((campo) => datos[campo] ?? null)]
  );

  // Con la primera valoración el paciente sale de la lista de espera.
  if (episodio.estado === 'EN_ESPERA') {
    await query(`UPDATE episodio_emergencia SET estado = 'EN_ATENCION' WHERE id_episodio = ?`, [idEpisodio]);
  }

  await registrarBitacora(idMedico, 'REGISTRAR_VALORACION', {
    tabla: 'valoracion_medica',
    idRegistro: resultado.insertId,
    idEpisodio,
  });

  const [valoracion] = await listar(idEpisodio, resultado.insertId);
  return valoracion;
}

async function listar(idEpisodio, idValoracion = null) {
  return query(
    `SELECT v.id_valoracion, ${CAMPOS.map((c) => `v.${c}`).join(', ')}, v.fecha_hora,
            CONCAT_WS(' ', u.nombre, u.apellido_paterno) AS medico, r.nombre AS rol_medico
       FROM valoracion_medica v
       JOIN usuario u ON u.id_usuario = v.id_medico
       JOIN rol r     ON r.id_rol = u.id_rol
      WHERE v.id_episodio = ? ${idValoracion ? 'AND v.id_valoracion = ?' : ''}
      ORDER BY v.fecha_hora ASC, v.id_valoracion ASC`,
    idValoracion ? [idEpisodio, idValoracion] : [idEpisodio]
  );
}

module.exports = { registrar, listar };
