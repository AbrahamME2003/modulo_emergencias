// Triage y lista de espera (CU-06, CU-07, RF-05, RF-06, RN-01 a RN-03).
const { query } = require('../config/db');
const ErrorApp = require('../utils/ErrorApp');
const { registrarBitacora } = require('../utils/bitacora');
const episodiosService = require('./episodios.service');

// RF-05: asigna o cambia el nivel de triage.
// La tabla triage tiene id_episodio UNIQUE (un solo triage por episodio), pero
// la RN-03 permite reclasificar ("de Verde a Naranja porque empeoró"). Por eso:
// si no existe se inserta; si existe se actualiza. El historial del cambio
// queda en la bitácora con el nombre del enfermero.
async function clasificar(idEpisodio, nivel, idEnfermero) {
  const episodio = await episodiosService.obtenerActivo(idEpisodio);

  const [nivelTriage] = await query('SELECT id_nivel FROM nivel_triage WHERE color = ?', [nivel]);
  if (!nivelTriage) {
    throw new ErrorApp('ERR-02', 'El nivel de triage no existe.', 400);
  }

  const [existente] = await query('SELECT id_triage FROM triage WHERE id_episodio = ?', [idEpisodio]);
  let accion;
  if (existente) {
    await query(
      'UPDATE triage SET id_nivel = ?, id_enfermero = ?, fecha_hora = NOW() WHERE id_episodio = ?',
      [nivelTriage.id_nivel, idEnfermero, idEpisodio]
    );
    accion = 'RECLASIFICAR_TRIAGE';
  } else {
    await query('INSERT INTO triage (id_episodio, id_nivel, id_enfermero) VALUES (?, ?, ?)', [
      idEpisodio,
      nivelTriage.id_nivel,
      idEnfermero,
    ]);
    accion = 'REGISTRAR_TRIAGE';
  }

  // Al tener triage, el paciente entra a la lista de espera (RN-01).
  if (episodio.estado === 'PENDIENTE_TRIAGE') {
    await query(`UPDATE episodio_emergencia SET estado = 'EN_ESPERA' WHERE id_episodio = ?`, [idEpisodio]);
  }

  await registrarBitacora(idEnfermero, accion, { tabla: 'triage', idRegistro: idEpisodio, idEpisodio });
  return episodiosService.obtenerPorId(idEpisodio);
}

// RF-06 y RN-02: lista de espera ordenada primero por prioridad del triage
// (Rojo=1 … Azul=5) y, dentro del mismo nivel, por hora de llegada.
// ERR-05: sin triage no se puede entrar a la lista; esos pacientes se regresan
// aparte como "Pendiente de clasificación" (RN-01, ejemplo negativo 3).
async function listaDeEspera() {
  const columnas = `
      e.id_episodio, e.id_paciente, e.fecha_hora_ingreso, e.motivo_ingreso, e.estado,
      CONCAT_WS(' ', p.nombre, p.apellido_paterno, p.apellido_materno) AS paciente,
      p.edad, p.sexo,
      TIMESTAMPDIFF(MINUTE, e.fecha_hora_ingreso, NOW()) AS minutos_espera,
      es.clave AS espacio`;
  const uniones = `
      JOIN paciente p ON p.id_paciente = e.id_paciente
      LEFT JOIN asignacion_espacio a ON a.id_episodio = e.id_episodio AND a.fecha_hora_liberacion IS NULL
      LEFT JOIN espacio es ON es.id_espacio = a.id_espacio`;

  const enEspera = await query(
    `SELECT ${columnas},
            nt.color AS nivel, nt.descripcion AS nivel_descripcion, nt.prioridad, nt.tiempo_max_min
       FROM episodio_emergencia e
       JOIN triage t        ON t.id_episodio = e.id_episodio
       JOIN nivel_triage nt ON nt.id_nivel = t.id_nivel
       ${uniones}
      WHERE e.estado = 'EN_ESPERA'
      ORDER BY nt.prioridad ASC, e.fecha_hora_ingreso ASC`
  );

  const pendientesTriage = await query(
    `SELECT ${columnas}
       FROM episodio_emergencia e
       ${uniones}
      WHERE e.estado = 'PENDIENTE_TRIAGE'
      ORDER BY e.fecha_hora_ingreso ASC`
  );

  // ¿Ya pasó el tiempo máximo de su nivel? (Rojo 0, Naranja 15, Amarillo 30,
  // Verde 60 minutos; Azul no tiene límite). Útil para pintarlo en rojo en la pantalla.
  for (const paciente of enEspera) {
    paciente.tiempo_excedido =
      paciente.tiempo_max_min !== null && paciente.minutos_espera > paciente.tiempo_max_min;
  }

  return { en_espera: enEspera, pendientes_triage: pendientesTriage };
}

module.exports = { clasificar, listaDeEspera };
