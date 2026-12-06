// Ingreso a emergencias (CU-04, RF-04). Un "episodio" es una atención completa:
// desde que el paciente llega hasta que egresa. Todo lo demás (triage, signos,
// estudios, cargos, egreso) se cuelga de su id_episodio (RT-07).
const { query } = require('../config/db');
const ErrorApp = require('../utils/ErrorApp');
const { registrarBitacora } = require('../utils/bitacora');

async function obtenerPorId(id) {
  const [episodio] = await query(
    `SELECT e.id_episodio, e.id_paciente, e.fecha_hora_ingreso, e.motivo_ingreso, e.estado,
            CONCAT_WS(' ', p.nombre, p.apellido_paterno, p.apellido_materno) AS paciente,
            p.curp,
            CONCAT_WS(' ', u.nombre, u.apellido_paterno) AS recepcionista
       FROM episodio_emergencia e
       JOIN paciente p ON p.id_paciente = e.id_paciente
       JOIN usuario  u ON u.id_usuario  = e.id_recepcionista
      WHERE e.id_episodio = ?`,
    [id]
  );
  if (!episodio) {
    throw new ErrorApp('ERR-404', 'El episodio de emergencia no existe.', 404);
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
  return obtenerPorId(idEpisodio);
}

module.exports = { obtenerPorId, registrarIngreso };
