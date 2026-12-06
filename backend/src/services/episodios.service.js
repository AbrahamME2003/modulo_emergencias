// Ingreso a emergencias (CU-04, RF-04). Un "episodio" es una atención completa:
// desde que el paciente llega hasta que egresa. Todo lo demás (triage, signos,
// estudios, cargos, egreso) se cuelga de su id_episodio (RT-07).
const { query } = require('../config/db');
const ErrorApp = require('../utils/ErrorApp');
const { registrarBitacora } = require('../utils/bitacora');
const capacidadService = require('./capacidad.service');

async function obtenerPorId(id) {
  const [episodio] = await query(
    `SELECT e.id_episodio, e.id_paciente, e.fecha_hora_ingreso, e.motivo_ingreso, e.estado,
            CONCAT_WS(' ', p.nombre, p.apellido_paterno, p.apellido_materno) AS paciente,
            p.curp, p.edad, p.sexo,
            CONCAT_WS(' ', u.nombre, u.apellido_paterno) AS recepcionista,
            nt.color AS triage_nivel, nt.descripcion AS triage_descripcion,
            es.id_espacio, es.clave AS espacio
       FROM episodio_emergencia e
       JOIN paciente p ON p.id_paciente = e.id_paciente
       JOIN usuario  u ON u.id_usuario  = e.id_recepcionista
       LEFT JOIN triage t        ON t.id_episodio = e.id_episodio
       LEFT JOIN nivel_triage nt ON nt.id_nivel = t.id_nivel
       LEFT JOIN asignacion_espacio a ON a.id_episodio = e.id_episodio AND a.fecha_hora_liberacion IS NULL
       LEFT JOIN espacio es      ON es.id_espacio = a.id_espacio
      WHERE e.id_episodio = ?`,
    [id]
  );
  if (!episodio) {
    throw new ErrorApp('ERR-404', 'El episodio de emergencia no existe.', 404);
  }
  return episodio;
}

// Para las operaciones clínicas (triage, signos, espacios): el episodio debe
// existir y seguir abierto. A un paciente egresado ya no se le registra nada.
async function obtenerActivo(id) {
  const episodio = await obtenerPorId(id);
  if (episodio.estado === 'EGRESADO') {
    throw new ErrorApp('ERR-409', 'El episodio ya fue egresado; no se pueden registrar más datos.', 409);
  }
  return episodio;
}

async function registrarIngreso({ id_paciente, motivo_ingreso }, idRecepcionista) {
  // ERR-04: no se puede abrir un ingreso para un paciente que no está registrado.
  const [paciente] = await query('SELECT id_paciente FROM paciente WHERE id_paciente = ?', [id_paciente]);
  if (!paciente) {
    throw new ErrorApp('ERR-04', 'No se puede registrar el ingreso porque el paciente no se encuentra registrado.', 404);
  }

  // Evita abrir dos atenciones al mismo tiempo para la misma persona.
  // (Regla propuesta por nosotros, no viene numerada en el documento.)
  const [abierto] = await query(
    `SELECT id_episodio FROM episodio_emergencia WHERE id_paciente = ? AND estado <> 'EGRESADO' LIMIT 1`,
    [id_paciente]
  );
  if (abierto) {
    throw new ErrorApp('ERR-04', 'El paciente ya tiene un ingreso activo en emergencias.', 409, {
      id_episodio_activo: abierto.id_episodio,
    });
  }

  // La fecha y hora y el estado inicial (PENDIENTE_TRIAGE) los pone la BD.
  const resultado = await query(
    'INSERT INTO episodio_emergencia (id_paciente, id_recepcionista, motivo_ingreso) VALUES (?, ?, ?)',
    [id_paciente, idRecepcionista, motivo_ingreso]
  );

  const idEpisodio = resultado.insertId;
  await registrarBitacora(idRecepcionista, 'REGISTRAR_INGRESO', {
    tabla: 'episodio_emergencia',
    idRegistro: idEpisodio,
    idEpisodio,
  });

  // RN-08 a RN-10: cambió la cantidad de pacientes → se recalcula la ocupación
  // y la proporción de personal. El ingreso NO se bloquea (un paciente grave no
  // se puede rechazar); solo se avisa con ERR-11 / ERR-12 como advertencia.
  const { advertencias } = await capacidadService.evaluarAlertas();

  const episodio = await obtenerPorId(idEpisodio);
  return { episodio, advertencias };
}

module.exports = { obtenerPorId, obtenerActivo, registrarIngreso };
