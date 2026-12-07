// Egreso del paciente y receta médica (CU-17 a CU-19, RF-25 a RF-27, RN-15 a RN-18).
//
// Es la operación más grande del sistema, porque cierra el episodio. Todo va en
// UNA transacción: si falla cualquier paso (por ejemplo, un medicamento de la
// receta no existe), no se guarda NADA y el paciente sigue en el área igual que
// antes (TA-CU01-05: "no conserva información incompleta").
const { query, transaccion } = require('../config/db');
const ErrorApp = require('../utils/ErrorApp');
const { registrarBitacora } = require('../utils/bitacora');
const episodiosService = require('./episodios.service');
const cargosService = require('./cargos.service');
const capacidadService = require('./capacidad.service');

async function ejecutar(conexion, sql, parametros) {
  const [resultado] = await conexion.execute(sql, parametros);
  return resultado;
}

async function registrar(idEpisodio, datos, idMedico) {
  const episodio = await episodiosService.obtenerActivo(idEpisodio);
  const esObservacion = datos.tipo === 'OBSERVACION';

  // ¿Ya tiene egreso? Solo se permite cambiarlo si era "Observación": el
  // paciente estuvo en vigilancia y ahora el médico registra el resultado final
  // sobre ese mismo egreso (la bitácora conserva el historial).
  const [egresoPrevio] = await query(
    `SELECT e.id_egreso, t.nombre AS tipo
       FROM egreso e JOIN tipo_egreso t ON t.id_tipo_egreso = e.id_tipo_egreso
      WHERE e.id_episodio = ?`,
    [idEpisodio]
  );
  if (egresoPrevio && egresoPrevio.tipo !== 'OBSERVACION') {
    throw new ErrorApp('ERR-409', 'El episodio ya tiene un egreso registrado.', 409);
  }
  if (egresoPrevio && esObservacion) {
    throw new ErrorApp('ERR-409', 'El paciente ya está en observación. Registre el resultado final de la atención.', 409);
  }

  const resultado = await transaccion(async (conexion) => {
    // 1. Egreso (nuevo o actualización del de observación).
    const [tipo] = await ejecutar(conexion, 'SELECT id_tipo_egreso FROM tipo_egreso WHERE nombre = ?', [datos.tipo]);
    if (!tipo) {
      throw new ErrorApp('ERR-21', 'El tipo de egreso seleccionado no es válido.', 400);
    }
    const valoresEgreso = [
      tipo.id_tipo_egreso,
      idMedico,
      datos.resumen_clinico,
      datos.dias_estancia ?? null,
      datos.honorario_especialista ?? null,
    ];

    let idEgreso;
    if (egresoPrevio) {
      idEgreso = egresoPrevio.id_egreso;
      await ejecutar(
        conexion,
        `UPDATE egreso
            SET id_tipo_egreso = ?, id_medico = ?, resumen_clinico = ?, dias_estancia = ?,
                honorario_especialista = ?, fecha_hora = NOW()
          WHERE id_egreso = ?`,
        [...valoresEgreso, idEgreso]
      );
    } else {
      const insertado = await ejecutar(
        conexion,
        `INSERT INTO egreso (id_tipo_egreso, id_medico, resumen_clinico, dias_estancia, honorario_especialista, id_episodio)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [...valoresEgreso, idEpisodio]
      );
      idEgreso = insertado.insertId;
    }

    // 2. Observación: el paciente se queda en el área (y en su camilla).
    //    Todavía no hay cuenta final ni receta.
    if (esObservacion) {
      await ejecutar(conexion, `UPDATE episodio_emergencia SET estado = 'EN_OBSERVACION' WHERE id_episodio = ?`, [idEpisodio]);
      await registrarBitacora(idMedico, 'EGRESO_OBSERVACION', { tabla: 'egreso', idRegistro: idEgreso, idEpisodio }, conexion);
      return { idEgreso, receta: null, cuenta: null };
    }

    // 3. Receta (RN-18). El médico y la fecha de emisión los pone el sistema.
    let receta = null;
    if (datos.receta) {
      const insertada = await ejecutar(conexion, 'INSERT INTO receta (id_egreso, id_medico) VALUES (?, ?)', [idEgreso, idMedico]);
      for (const detalle of datos.receta) {
        const [medicamento] = await ejecutar(conexion, 'SELECT id_medicamento FROM medicamento WHERE id_medicamento = ?', [
          detalle.id_medicamento,
        ]);
        if (!medicamento) {
          throw new ErrorApp('ERR-22', `No se puede generar la receta: el medicamento ${detalle.id_medicamento} no existe.`, 400);
        }
        await ejecutar(
          conexion,
          `INSERT INTO detalle_receta (id_receta, id_medicamento, dosis, frecuencia, duracion, indicaciones)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [insertada.insertId, detalle.id_medicamento, detalle.dosis, detalle.frecuencia, detalle.duracion, detalle.indicaciones]
        );
      }
      receta = insertada.insertId;
    }

    // 4. Cerrar el episodio.
    await ejecutar(conexion, `UPDATE episodio_emergencia SET estado = 'EGRESADO' WHERE id_episodio = ?`, [idEpisodio]);

    // 5. Liberar la camilla: pasa a En limpieza, no a Disponible (RN-07 ejemplo 1).
    const [asignacion] = await ejecutar(
      conexion,
      'SELECT id_asignacion, id_espacio FROM asignacion_espacio WHERE id_episodio = ? AND fecha_hora_liberacion IS NULL',
      [idEpisodio]
    );
    if (asignacion) {
      await ejecutar(conexion, 'UPDATE asignacion_espacio SET fecha_hora_liberacion = NOW() WHERE id_asignacion = ?', [
        asignacion.id_asignacion,
      ]);
      await ejecutar(
        conexion,
        `UPDATE espacio SET id_estado_espacio = (SELECT id_estado_espacio FROM estado_espacio WHERE nombre = 'EN_LIMPIEZA')
          WHERE id_espacio = ?`,
        [asignacion.id_espacio]
      );
    }

    // 6. Cuenta final: se calcula con todo lo registrado y se guarda en "cargo".
    const cuenta = await cargosService.guardarFinal(idEpisodio, conexion);

    await registrarBitacora(idMedico, `EGRESO_${datos.tipo}`, { tabla: 'egreso', idRegistro: idEgreso, idEpisodio }, conexion);
    return { idEgreso, receta, cuenta };
  });

  // Salió un paciente → se recalcula la ocupación (RN-08 ejemplo 3).
  if (!esObservacion) {
    await capacidadService.evaluarAlertas();
  }

  // Mensajes adicionales para el frontend: MSG-19 si hubo receta y MSG-17 si
  // fue hospitalización (informativo).
  const avisos = [];
  if (resultado.receta) avisos.push('MSG-19');
  if (datos.tipo === 'HOSPITALIZACION') avisos.push('MSG-17');

  return {
    episodio: await episodiosService.obtenerPorId(idEpisodio),
    egreso: await obtenerEgreso(idEpisodio),
    cuenta: resultado.cuenta,
    avisos,
    estado_anterior: episodio.estado,
  };
}

// Egreso con su receta (para el expediente y para imprimir la receta).
async function obtenerEgreso(idEpisodio) {
  const [egreso] = await query(
    `SELECT e.id_egreso, t.nombre AS tipo, e.resumen_clinico, e.dias_estancia, e.honorario_especialista,
            e.fecha_hora, CONCAT_WS(' ', u.nombre, u.apellido_paterno) AS medico, u.cedula_profesional
       FROM egreso e
       JOIN tipo_egreso t ON t.id_tipo_egreso = e.id_tipo_egreso
       JOIN usuario u     ON u.id_usuario = e.id_medico
      WHERE e.id_episodio = ?`,
    [idEpisodio]
  );
  if (!egreso) return null;

  const [receta] = await query(
    `SELECT r.id_receta, r.fecha_emision, CONCAT_WS(' ', u.nombre, u.apellido_paterno) AS medico, u.cedula_profesional
       FROM receta r JOIN usuario u ON u.id_usuario = r.id_medico
      WHERE r.id_egreso = ?`,
    [egreso.id_egreso]
  );
  if (receta) {
    receta.medicamentos = await query(
      `SELECT m.nombre, m.presentacion, d.dosis, d.frecuencia, d.duracion, d.indicaciones
         FROM detalle_receta d JOIN medicamento m ON m.id_medicamento = d.id_medicamento
        WHERE d.id_receta = ? ORDER BY d.id_detalle`,
      [receta.id_receta]
    );
  }
  egreso.receta = receta ?? null;
  return egreso;
}

module.exports = { registrar, obtenerEgreso };
