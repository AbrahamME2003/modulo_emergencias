// Camillas y cubículos (CU-09, CU-10, RF-10 a RF-12, RN-04 a RN-07).
const { query, transaccion } = require('../config/db');
const ErrorApp = require('../utils/ErrorApp');
const { registrarBitacora } = require('../utils/bitacora');
const episodiosService = require('./episodios.service');

// Etiquetas legibles para los mensajes (MSG-08 "actualizado a {estado}").
const ETIQUETAS = {
  DISPONIBLE: 'Disponible',
  OCUPADO: 'Ocupado',
  EN_LIMPIEZA: 'En limpieza',
  FUERA_DE_SERVICIO: 'Fuera de servicio',
};

// "Máquina de estados" de un espacio: desde cada estado, a cuáles se puede pasar
// con un cambio manual. Tenerla en un solo objeto hace que la regla se lea de un
// vistazo y que agregar un caso sea cambiar una línea.
//
//   OCUPADO     → EN_LIMPIEZA          (RN-07: al retirar al paciente, primero limpieza)
//   EN_LIMPIEZA → DISPONIBLE           (RN-07: después de limpiar)
//   *           → FUERA_DE_SERVICIO    (mantenimiento), excepto si está ocupado
//   FUERA_DE_SERVICIO → DISPONIBLE     (terminó el mantenimiento)
//   A OCUPADO solo se llega asignando un paciente (RN-06), nunca a mano.
const TRANSICIONES = {
  DISPONIBLE: ['FUERA_DE_SERVICIO'],
  OCUPADO: ['EN_LIMPIEZA'],
  EN_LIMPIEZA: ['DISPONIBLE', 'FUERA_DE_SERVICIO'],
  FUERA_DE_SERVICIO: ['DISPONIBLE'],
};

// RF-10: estado actual de todos los espacios, con el paciente que ocupa cada uno.
async function listar() {
  const espacios = await query(
    `SELECT es.id_espacio, es.clave, es.tipo, ee.nombre AS estado, es.observaciones,
            a.id_episodio,
            -- NULLIF: si no hay paciente, CONCAT_WS daría '' (texto vacío); así da NULL.
            NULLIF(CONCAT_WS(' ', p.nombre, p.apellido_paterno, p.apellido_materno), '') AS paciente,
            a.fecha_hora_asignacion
       FROM espacio es
       JOIN estado_espacio ee ON ee.id_estado_espacio = es.id_estado_espacio
       LEFT JOIN asignacion_espacio a ON a.id_espacio = es.id_espacio AND a.fecha_hora_liberacion IS NULL
       LEFT JOIN episodio_emergencia e ON e.id_episodio = a.id_episodio
       LEFT JOIN paciente p ON p.id_paciente = e.id_paciente
      ORDER BY es.clave`
  );

  // Contadores para la parte de arriba de la pantalla (RN-06 ejemplo 2).
  const resumen = { DISPONIBLE: 0, OCUPADO: 0, EN_LIMPIEZA: 0, FUERA_DE_SERVICIO: 0 };
  for (const espacio of espacios) {
    resumen[espacio.estado] += 1;
  }

  return { resumen, espacios };
}

async function idEstado(nombre, ejecutor) {
  const [filas] = await ejecutor.execute('SELECT id_estado_espacio FROM estado_espacio WHERE nombre = ?', [nombre]);
  return filas[0].id_estado_espacio;
}

// RF-11: asignar un espacio a un paciente.
// Va dentro de una TRANSACCIÓN: insertar la asignación y cambiar el espacio a
// Ocupado deben pasar juntos o no pasar. Además "SELECT … FOR UPDATE" bloquea
// esa fila del espacio hasta terminar: si dos enfermeros intentan asignar la
// misma camilla al mismo tiempo, el segundo espera y luego ve que ya está
// Ocupada (evita el ejemplo negativo 2 de la RN-06: dos pacientes en una camilla).
async function asignar(idEpisodio, idEspacio, idEnfermero) {
  const episodio = await episodiosService.obtenerActivo(idEpisodio);
  if (episodio.id_espacio) {
    throw new ErrorApp(
      'ERR-409',
      `El paciente ya tiene asignado el espacio "${episodio.espacio}". Libérelo antes de asignar otro.`,
      409
    );
  }

  await transaccion(async (conexion) => {
    const [filas] = await conexion.execute(
      `SELECT es.id_espacio, es.clave, ee.nombre AS estado
         FROM espacio es
         JOIN estado_espacio ee ON ee.id_estado_espacio = es.id_estado_espacio
        WHERE es.id_espacio = ?
        FOR UPDATE`,
      [idEspacio]
    );
    const espacio = filas[0];
    if (!espacio) {
      throw new ErrorApp('ERR-404', 'La camilla o cubículo no existe.', 404);
    }

    // RN-05 / ERR-08: solo espacios Disponibles.
    if (espacio.estado !== 'DISPONIBLE') {
      throw new ErrorApp(
        'ERR-08',
        `No se puede asignar el espacio seleccionado porque no está disponible (estado actual: ${ETIQUETAS[espacio.estado]}).`,
        409
      );
    }

    const [resultado] = await conexion.execute(
      'INSERT INTO asignacion_espacio (id_episodio, id_espacio, id_enfermero) VALUES (?, ?, ?)',
      [idEpisodio, idEspacio, idEnfermero]
    );

    // RN-06: el estado cambia solo a Ocupado, sin que el enfermero lo haga a mano.
    await conexion.execute('UPDATE espacio SET id_estado_espacio = ? WHERE id_espacio = ?', [
      await idEstado('OCUPADO', conexion),
      idEspacio,
    ]);

    await registrarBitacora(
      idEnfermero,
      'ASIGNAR_ESPACIO',
      { tabla: 'asignacion_espacio', idRegistro: resultado.insertId, idEpisodio },
      conexion
    );
  });

  return episodiosService.obtenerPorId(idEpisodio);
}

// RF-12: cambiar el estado de un espacio a mano.
async function cambiarEstado(idEspacio, nuevoEstado, observaciones, idUsuario) {
  return transaccion(async (conexion) => {
    const [filas] = await conexion.execute(
      `SELECT es.id_espacio, es.clave, ee.nombre AS estado
         FROM espacio es
         JOIN estado_espacio ee ON ee.id_estado_espacio = es.id_estado_espacio
        WHERE es.id_espacio = ?
        FOR UPDATE`,
      [idEspacio]
    );
    const espacio = filas[0];
    if (!espacio) {
      throw new ErrorApp('ERR-404', 'La camilla o cubículo no existe.', 404);
    }

    const actual = espacio.estado;
    if (actual === nuevoEstado) {
      throw new ErrorApp('ERR-09', `El espacio ya está en estado ${ETIQUETAS[actual]}.`, 400);
    }
    if (nuevoEstado === 'OCUPADO') {
      throw new ErrorApp('ERR-09', 'Un espacio solo pasa a Ocupado al asignarle un paciente.', 400);
    }
    // RN-07 / ERR-10: de Ocupado no se puede saltar directo a Disponible.
    if (actual === 'OCUPADO' && nuevoEstado === 'DISPONIBLE') {
      throw new ErrorApp(
        'ERR-10',
        'No se puede marcar el espacio como disponible sin completar primero el proceso de limpieza.',
        409
      );
    }
    if (!TRANSICIONES[actual].includes(nuevoEstado)) {
      throw new ErrorApp(
        'ERR-09',
        `No se puede cambiar de ${ETIQUETAS[actual]} a ${ETIQUETAS[nuevoEstado]}.`,
        409
      );
    }

    // Si se libera un espacio ocupado, se cierra la asignación del paciente
    // (fecha_hora_liberacion deja de ser NULL).
    let idEpisodio = null;
    if (actual === 'OCUPADO') {
      const [asignaciones] = await conexion.execute(
        `SELECT id_asignacion, id_episodio FROM asignacion_espacio
          WHERE id_espacio = ? AND fecha_hora_liberacion IS NULL`,
        [idEspacio]
      );
      if (asignaciones[0]) {
        idEpisodio = asignaciones[0].id_episodio;
        await conexion.execute('UPDATE asignacion_espacio SET fecha_hora_liberacion = NOW() WHERE id_asignacion = ?', [
          asignaciones[0].id_asignacion,
        ]);
      }
    }

    // Las observaciones se guardan solo cuando se mandan (por ejemplo, el motivo
    // de "Fuera de servicio"); al volver a Disponible se limpian.
    const nuevasObservaciones = nuevoEstado === 'DISPONIBLE' ? null : observaciones;
    await conexion.execute(
      'UPDATE espacio SET id_estado_espacio = ?, observaciones = ? WHERE id_espacio = ?',
      [await idEstado(nuevoEstado, conexion), nuevasObservaciones, idEspacio]
    );

    await registrarBitacora(
      idUsuario,
      `ESPACIO_${nuevoEstado}`,
      { tabla: 'espacio', idRegistro: idEspacio, idEpisodio },
      conexion
    );

    return { id_espacio: idEspacio, clave: espacio.clave, estado_anterior: actual, estado: nuevoEstado, etiqueta: ETIQUETAS[nuevoEstado] };
  });
}

module.exports = { listar, asignar, cambiarEstado, ETIQUETAS };
