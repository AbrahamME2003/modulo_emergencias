// Reportes operativos del área (CU-19, RF-31 a RF-36, RN-20).
//
// Reglas que siguen todos los reportes:
//   - Solo LEEN lo registrado en los episodios; no se captura ninguna cifra a
//     mano (RN-20, CA-CU19-08). Todo sale de consultas SELECT.
//   - El periodo incluye completos los días "desde" y "hasta". En SQL se usa
//     fecha >= desde AND fecha < (hasta + 1 día) para que el último día cuente
//     hasta las 23:59:59.
//   - Las cuentas de cada reporte se hacen en MySQL (COUNT, SUM, AVG, GROUP BY):
//     la base de datos agrupa mucho más rápido que si trajéramos todas las filas
//     a JavaScript para contarlas.
const { query } = require('../config/db');

const ENTRE = (columna) => `${columna} >= ? AND ${columna} < DATE_ADD(?, INTERVAL 1 DAY)`;

// --- RF-31: pacientes atendidos ---------------------------------------------
async function pacientes(desde, hasta) {
  const [totales] = await query(
    `SELECT COUNT(*) AS episodios, COUNT(DISTINCT id_paciente) AS pacientes_distintos
       FROM episodio_emergencia WHERE ${ENTRE('fecha_hora_ingreso')}`,
    [desde, hasta]
  );

  const porDiaBD = await query(
    `SELECT DATE_FORMAT(fecha_hora_ingreso, '%Y-%m-%d') AS fecha, COUNT(*) AS pacientes
       FROM episodio_emergencia WHERE ${ENTRE('fecha_hora_ingreso')}
      GROUP BY DATE_FORMAT(fecha_hora_ingreso, '%Y-%m-%d')`,
    [desde, hasta]
  );
  // Rellenamos los días sin pacientes con 0, para que la gráfica no tenga huecos.
  const conteo = Object.fromEntries(porDiaBD.map((d) => [d.fecha, d.pacientes]));
  const por_dia = diasEntre(desde, hasta).map((fecha) => ({ fecha, pacientes: conteo[fecha] ?? 0 }));

  const por_estado = await query(
    `SELECT estado, COUNT(*) AS pacientes
       FROM episodio_emergencia WHERE ${ENTRE('fecha_hora_ingreso')}
      GROUP BY estado ORDER BY pacientes DESC`,
    [desde, hasta]
  );

  const por_tipo_egreso = await query(
    `SELECT t.nombre AS tipo_egreso, COUNT(*) AS pacientes
       FROM egreso eg
       JOIN tipo_egreso t ON t.id_tipo_egreso = eg.id_tipo_egreso
       JOIN episodio_emergencia e ON e.id_episodio = eg.id_episodio
      WHERE ${ENTRE('e.fecha_hora_ingreso')}
      GROUP BY t.nombre ORDER BY pacientes DESC`,
    [desde, hasta]
  );

  return { ...totales, por_dia, por_estado, por_tipo_egreso };
}

// --- RF-32: clasificación de triage ------------------------------------------
// LEFT JOIN desde nivel_triage: así salen los 5 colores aunque alguno tenga 0.
async function triage(desde, hasta) {
  const niveles = await query(
    `SELECT nt.color AS nivel, nt.descripcion, nt.prioridad, COUNT(e.id_episodio) AS pacientes
       FROM nivel_triage nt
       LEFT JOIN triage t ON t.id_nivel = nt.id_nivel
       LEFT JOIN episodio_emergencia e
              ON e.id_episodio = t.id_episodio AND ${ENTRE('e.fecha_hora_ingreso')}
      GROUP BY nt.id_nivel, nt.color, nt.descripcion, nt.prioridad
      ORDER BY nt.prioridad`,
    [desde, hasta]
  );

  const [{ sin_clasificar }] = await query(
    `SELECT COUNT(*) AS sin_clasificar
       FROM episodio_emergencia e
       LEFT JOIN triage t ON t.id_episodio = e.id_episodio
      WHERE t.id_triage IS NULL AND ${ENTRE('e.fecha_hora_ingreso')}`,
    [desde, hasta]
  );

  const total = niveles.reduce((suma, n) => suma + n.pacientes, 0);
  for (const n of niveles) {
    n.porcentaje = total ? Math.round((n.pacientes / total) * 1000) / 10 : 0;
  }
  return { total_clasificados: total, sin_clasificar, niveles };
}

// --- RF-33: tiempos de atención ----------------------------------------------
// Espera = minutos desde el ingreso hasta la PRIMERA valoración médica
// (RN-20 ejemplo 3). Una subconsulta saca la primera valoración de cada episodio.
async function tiempos(desde, hasta) {
  const base = `
    FROM episodio_emergencia e
    JOIN (SELECT id_episodio, MIN(fecha_hora) AS primera_valoracion
            FROM valoracion_medica GROUP BY id_episodio) v ON v.id_episodio = e.id_episodio
    LEFT JOIN triage t        ON t.id_episodio = e.id_episodio
    LEFT JOIN nivel_triage nt ON nt.id_nivel = t.id_nivel
   WHERE ${ENTRE('e.fecha_hora_ingreso')}`;

  const [general] = await query(
    `SELECT COUNT(*) AS episodios_valorados,
            ROUND(AVG(TIMESTAMPDIFF(MINUTE, e.fecha_hora_ingreso, v.primera_valoracion)), 1) AS espera_promedio_min,
            MIN(TIMESTAMPDIFF(MINUTE, e.fecha_hora_ingreso, v.primera_valoracion)) AS espera_minima_min,
            MAX(TIMESTAMPDIFF(MINUTE, e.fecha_hora_ingreso, v.primera_valoracion)) AS espera_maxima_min
       ${base}`,
    [desde, hasta]
  );

  // Por nivel: ¿se respetó el tiempo máximo de cada color? (Azul no tiene límite.)
  const por_nivel = await query(
    `SELECT nt.color AS nivel, nt.tiempo_max_min, COUNT(*) AS episodios,
            ROUND(AVG(TIMESTAMPDIFF(MINUTE, e.fecha_hora_ingreso, v.primera_valoracion)), 1) AS espera_promedio_min,
            SUM(nt.tiempo_max_min IS NOT NULL
                AND TIMESTAMPDIFF(MINUTE, e.fecha_hora_ingreso, v.primera_valoracion) <= nt.tiempo_max_min) AS dentro_del_tiempo
       ${base} AND nt.id_nivel IS NOT NULL
      GROUP BY nt.id_nivel, nt.color, nt.tiempo_max_min
      ORDER BY nt.prioridad`,
    [desde, hasta]
  );
  for (const n of por_nivel) {
    n.dentro_del_tiempo = Number(n.dentro_del_tiempo);
  }

  const [triageTiempo] = await query(
    `SELECT ROUND(AVG(TIMESTAMPDIFF(MINUTE, e.fecha_hora_ingreso, t.fecha_hora)), 1) AS ingreso_a_triage_promedio_min
       FROM episodio_emergencia e JOIN triage t ON t.id_episodio = e.id_episodio
      WHERE ${ENTRE('e.fecha_hora_ingreso')}`,
    [desde, hasta]
  );

  return { ...general, ...triageTiempo, por_nivel };
}

// --- RF-34: ocupación de camillas y cubículos --------------------------------
// Uso de cada espacio en el periodo: cuántas veces se asignó y cuántos minutos
// estuvo ocupado (si el paciente sigue ahí, se cuenta hasta este momento).
async function ocupacion(desde, hasta) {
  const espacios = await query(
    `SELECT es.clave, es.tipo, ee.nombre AS estado_actual,
            COUNT(a.id_asignacion) AS asignaciones,
            COALESCE(SUM(TIMESTAMPDIFF(MINUTE, a.fecha_hora_asignacion,
                                       COALESCE(a.fecha_hora_liberacion, NOW()))), 0) AS minutos_ocupado
       FROM espacio es
       JOIN estado_espacio ee ON ee.id_estado_espacio = es.id_estado_espacio
       LEFT JOIN asignacion_espacio a
              ON a.id_espacio = es.id_espacio AND ${ENTRE('a.fecha_hora_asignacion')}
      GROUP BY es.id_espacio, es.clave, es.tipo, ee.nombre
      ORDER BY es.clave`,
    [desde, hasta]
  );
  for (const e of espacios) {
    e.minutos_ocupado = Number(e.minutos_ocupado);
    e.horas_ocupado = Math.round((e.minutos_ocupado / 60) * 10) / 10;
  }

  const estado_actual = { DISPONIBLE: 0, OCUPADO: 0, EN_LIMPIEZA: 0, FUERA_DE_SERVICIO: 0 };
  for (const e of espacios) estado_actual[e.estado_actual] += 1;

  return {
    total_espacios: espacios.length,
    total_asignaciones: espacios.reduce((s, e) => s + e.asignaciones, 0),
    estado_actual,
    espacios,
  };
}

// --- RF-35: medicamentos utilizados ------------------------------------------
async function medicamentos(desde, hasta) {
  const detalle = await query(
    `SELECT m.nombre, m.presentacion,
            COUNT(*) AS veces_administrado,
            SUM(ma.cantidad) AS cantidad_total,
            SUM(ma.cantidad * ma.precio_aplicado) AS importe_total
       FROM medicamento_administrado ma
       JOIN medicamento m ON m.id_medicamento = ma.id_medicamento
      WHERE ${ENTRE('ma.fecha_hora')}
      GROUP BY m.id_medicamento, m.nombre, m.presentacion
      ORDER BY cantidad_total DESC, m.nombre`,
    [desde, hasta]
  );
  for (const d of detalle) d.cantidad_total = Number(d.cantidad_total);
  return {
    total_unidades: detalle.reduce((s, d) => s + d.cantidad_total, 0),
    importe_total: redondear(detalle.reduce((s, d) => s + d.importe_total, 0)),
    medicamentos: detalle,
  };
}

// --- RF-36: estudios solicitados ---------------------------------------------
async function estudios(desde, hasta) {
  const detalle = await query(
    `SELECT t.categoria, t.nombre, COUNT(*) AS solicitados,
            SUM(eo.nombre = 'VALIDADO') AS validados,
            SUM(o.costo_aplicado) AS importe_total
       FROM orden_estudio o
       JOIN tipo_estudio t  ON t.id_tipo_estudio = o.id_tipo_estudio
       JOIN estado_orden eo ON eo.id_estado_orden = o.id_estado_orden
      WHERE ${ENTRE('o.fecha_solicitud')}
      GROUP BY t.id_tipo_estudio, t.categoria, t.nombre
      ORDER BY solicitados DESC, t.nombre`,
    [desde, hasta]
  );
  for (const d of detalle) d.validados = Number(d.validados);

  const por_estado = await query(
    `SELECT eo.nombre AS estado, COUNT(o.id_orden) AS ordenes
       FROM estado_orden eo
       LEFT JOIN orden_estudio o ON o.id_estado_orden = eo.id_estado_orden AND ${ENTRE('o.fecha_solicitud')}
      GROUP BY eo.id_estado_orden, eo.nombre
      ORDER BY eo.id_estado_orden`,
    [desde, hasta]
  );

  return {
    total_solicitados: detalle.reduce((s, d) => s + d.solicitados, 0),
    importe_total: redondear(detalle.reduce((s, d) => s + d.importe_total, 0)),
    por_estado,
    estudios: detalle,
  };
}

// ---------------------------------------------------------------------------
const REPORTES = { pacientes, triage, tiempos, ocupacion, medicamentos, estudios };

async function generar(tipo, desde, hasta) {
  return REPORTES[tipo](desde, hasta);
}

// Todos juntos (pantalla principal de reportes, mockup 14).
async function generarTodos(desde, hasta) {
  const resultado = {};
  for (const [nombre, funcion] of Object.entries(REPORTES)) {
    resultado[nombre] = await funcion(desde, hasta);
  }
  return resultado;
}

// Lista de fechas 'YYYY-MM-DD' entre dos días, ambos incluidos.
// Se trabaja en UTC para que el cambio de horario no salte ni repita días.
function diasEntre(desde, hasta) {
  const dias = [];
  const actual = new Date(`${desde}T00:00:00Z`);
  const fin = new Date(`${hasta}T00:00:00Z`);
  while (actual <= fin) {
    dias.push(actual.toISOString().slice(0, 10));
    actual.setUTCDate(actual.getUTCDate() + 1);
  }
  return dias;
}

const redondear = (monto) => Math.round(Number(monto) * 100) / 100;

module.exports = { TIPOS: Object.keys(REPORTES), generar, generarTodos };
