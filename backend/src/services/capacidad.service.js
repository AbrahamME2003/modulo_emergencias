// Capacidad del área y proporción de personal (RF-28 a RF-30, RN-08 a RN-10).
//
// La idea: se calcula todo con lo que hay en la BD en este momento (RT-16), y
// los límites salen de la tabla configuracion_area, no del código (RT-18).
// Si mañana cambian la capacidad a 180, basta con un UPDATE en esa tabla.
const { query } = require('../config/db');
const { ROLES } = require('../utils/roles');

async function configuracionVigente() {
  const [config] = await query(
    `SELECT capacidad_maxima, pacientes_por_personal, cargo_hospitalizacion, dias_por_periodo
       FROM configuracion_area
      ORDER BY vigente_desde DESC, id_config DESC
      LIMIT 1`
  );
  return config;
}

async function calcularEstado() {
  const config = await configuracionVigente();

  // Pacientes en el área = episodios que aún no egresan.
  const [{ pacientes }] = await query(
    `SELECT COUNT(*) AS pacientes FROM episodio_emergencia WHERE estado <> 'EGRESADO'`
  );

  // Personal disponible: activo y marcado como disponible.
  // Médicos = médicos generales + médicos de urgencias.
  const [personal] = await query(
    `SELECT
        SUM(r.nombre IN (?, ?)) AS medicos,
        SUM(r.nombre = ?)       AS enfermeros
       FROM usuario u
       JOIN rol r ON r.id_rol = u.id_rol
      WHERE u.activo = 1 AND u.disponible = 1`,
    [ROLES.MEDICO_GENERAL, ROLES.MEDICO_URGENCIAS, ROLES.ENFERMERO]
  );
  const medicos = Number(personal.medicos) || 0;
  const enfermeros = Number(personal.enfermeros) || 0;

  // RN-09: 1 médico + 1 enfermero por cada N pacientes. Cuenta el MÍNIMO de los
  // dos, porque una pareja necesita ambos (ejemplo negativo 2 de la RN-09:
  // 2 médicos y 1 enfermero solo cubren 5 pacientes).
  const porPersona = config.pacientes_por_personal;
  const cobertura = Math.min(medicos, enfermeros) * porPersona;
  const parejasNecesarias = Math.ceil(pacientes / porPersona);

  return {
    ocupacion: {
      pacientes,
      capacidad_maxima: config.capacidad_maxima,
      porcentaje: Math.round((pacientes / config.capacidad_maxima) * 100),
      limite_alcanzado: pacientes >= config.capacidad_maxima,
    },
    personal: {
      medicos,
      enfermeros,
      // Sin nadie marcado como disponible no hay datos para calcular la proporción:
      // el frontend muestra "Actualice el personal disponible" en lugar de "Déficit"
      // (CP-CU20-06).
      sin_informacion: medicos + enfermeros === 0,
      pacientes_por_personal: porPersona,
      cobertura,
      cumple_proporcion: pacientes <= cobertura,
      deficit_medicos: Math.max(0, parejasNecesarias - medicos),
      deficit_enfermeros: Math.max(0, parejasNecesarias - enfermeros),
    },
  };
}

// Prende o apaga una alerta en la tabla "alerta" sin duplicarla:
// si la condición se cumple y no hay una activa → se crea;
// si ya no se cumple → se desactiva (RN-10 ejemplo positivo 2: "la alerta desaparece").
async function sincronizarAlerta(tipo, activa, mensaje) {
  if (activa) {
    const [existente] = await query('SELECT id_alerta FROM alerta WHERE tipo = ? AND activa = 1 LIMIT 1', [tipo]);
    if (!existente) {
      await query('INSERT INTO alerta (tipo, mensaje) VALUES (?, ?)', [tipo, mensaje]);
    }
  } else {
    await query('UPDATE alerta SET activa = 0 WHERE tipo = ? AND activa = 1', [tipo]);
  }
}

// Se llama cada vez que cambia la cantidad de pacientes (ingreso, egreso).
// Regresa las advertencias para incluirlas en la respuesta.
async function evaluarAlertas() {
  const estado = await calcularEstado();
  const { ocupacion, personal } = estado;
  const advertencias = [];

  const mensajeCapacidad = `Se alcanzó el límite de capacidad configurado para el área de emergencias (${ocupacion.pacientes}/${ocupacion.capacidad_maxima}).`;
  await sincronizarAlerta('CAPACIDAD', ocupacion.limite_alcanzado, mensajeCapacidad);
  if (ocupacion.limite_alcanzado) {
    advertencias.push({ codigo: 'ERR-12', mensaje: mensajeCapacidad });
  }

  const mensajePersonal =
    `La cantidad de personal disponible no cumple con la proporción de un médico y un enfermero ` +
    `por cada ${personal.pacientes_por_personal} pacientes. Faltan ${personal.deficit_medicos} médico(s) ` +
    `y ${personal.deficit_enfermeros} enfermero(s).`;
  await sincronizarAlerta('PERSONAL_INSUFICIENTE', !personal.cumple_proporcion, mensajePersonal);
  if (!personal.cumple_proporcion) {
    advertencias.push({ codigo: 'ERR-11', mensaje: mensajePersonal });
  }

  return { estado, advertencias };
}

async function alertasActivas() {
  return query(
    'SELECT id_alerta, tipo, mensaje, fecha_hora FROM alerta WHERE activa = 1 ORDER BY fecha_hora DESC'
  );
}

module.exports = { configuracionVigente, calcularEstado, evaluarAlertas, alertasActivas };
