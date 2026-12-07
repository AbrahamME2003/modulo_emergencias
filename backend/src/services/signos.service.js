// Signos vitales (CU-08, RF-07 a RF-09).
// RF-09 "actualizar" NO sobrescribe: cada medición es un registro nuevo con su
// fecha y hora. Así el médico ve cómo evolucionó el paciente (historial).
const { query } = require('../config/db');
const { registrarBitacora } = require('../utils/bitacora');
const episodiosService = require('./episodios.service');

const CAMPOS = [
  'presion_sistolica',
  'presion_diastolica',
  'frecuencia_cardiaca',
  'frecuencia_respiratoria',
  'temperatura',
  'saturacion_oxigeno',
  'glucosa_capilar',
  'escala_dolor',
];

async function registrar(idEpisodio, signos, idEnfermero) {
  await episodiosService.obtenerActivo(idEpisodio);

  const resultado = await query(
    `INSERT INTO signos_vitales (id_episodio, id_enfermero, ${CAMPOS.join(', ')})
     VALUES (?, ?, ${CAMPOS.map(() => '?').join(', ')})`,
    [idEpisodio, idEnfermero, ...CAMPOS.map((campo) => signos[campo])]
  );

  await registrarBitacora(idEnfermero, 'REGISTRAR_SIGNOS', {
    tabla: 'signos_vitales',
    idRegistro: resultado.insertId,
    idEpisodio,
  });

  const [registro] = await consultar(idEpisodio, resultado.insertId);
  return registro;
}

// RF-08: historial del episodio, la medición más reciente primero.
async function consultar(idEpisodio, idSignos = null) {
  await episodiosService.obtenerPorId(idEpisodio); // si no existe → 404
  return query(
    `SELECT s.id_signos, ${CAMPOS.map((c) => `s.${c}`).join(', ')}, s.fecha_hora,
            CONCAT_WS(' ', u.nombre, u.apellido_paterno) AS enfermero
       FROM signos_vitales s
       JOIN usuario u ON u.id_usuario = s.id_enfermero
      WHERE s.id_episodio = ? ${idSignos ? 'AND s.id_signos = ?' : ''}
      ORDER BY s.fecha_hora DESC, s.id_signos DESC`,
    idSignos ? [idEpisodio, idSignos] : [idEpisodio]
  );
}

module.exports = { registrar, consultar };
