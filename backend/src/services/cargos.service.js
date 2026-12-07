// Cuenta del episodio (CU-05, CU-18, RF-22 a RF-24, RN-14, RN-15, RN-21).
//
// Dos momentos:
//   1. Mientras el paciente está en el área, la cuenta se CALCULA al vuelo con
//      lo registrado hasta ese momento (estado "PRELIMINAR"). Si se agrega un
//      insumo, el total cambia solo (RN-14 ejemplo 3).
//   2. Al egreso, las líneas calculadas se GUARDAN en la tabla "cargo"
//      (estado "FINAL"). A partir de ahí la cuenta ya no cambia: es un documento.
// El total nunca se guarda: es la suma de las líneas (RN-14 ejemplo negativo 3).
const { pool } = require('../config/db');
const ErrorApp = require('../utils/ErrorApp');
const capacidadService = require('./capacidad.service');
const episodiosService = require('./episodios.service');
const { ROLES } = require('../utils/roles');

const CONCEPTOS = ['HONORARIOS', 'ESTUDIOS', 'MEDICAMENTOS', 'INSUMOS', 'PROCEDIMIENTOS', 'HOSPITALIZACION'];

const DESCRIPCION_ROL = {
  [ROLES.MEDICO_GENERAL]: 'Medicina general',
  [ROLES.MEDICO_URGENCIAS]: 'Médico de urgencias',
  [ROLES.ENFERMERO]: 'Servicios de enfermería',
};

// Trabajar en centavos evita errores de punto flotante (0.1 + 0.2 = 0.30000000000000004).
const aCentavos = (monto) => Math.round(Number(monto) * 100);
const aPesos = (centavos) => centavos / 100;
const dinero = (monto) => `$${Number(monto).toFixed(2)}`;

// "ejecutor" es el pool o la conexión de una transacción (el egreso calcula la
// cuenta dentro de su transacción, antes de confirmarla).
async function consultar(ejecutor, sql, parametros) {
  const [filas] = await ejecutor.execute(sql, parametros);
  return filas;
}

async function calcular(idEpisodio, ejecutor = pool) {
  const lineas = [];
  const agregar = (concepto, descripcion, base_calculo, importe) => {
    if (importe === null || importe === undefined || Number.isNaN(Number(importe))) {
      // ERR-18: un concepto sin importe no permite presentar un total parcial.
      throw new ErrorApp(
        'ERR-18',
        `No se puede generar el resumen de cargos porque existen conceptos sin información registrada (${descripcion}).`,
        409
      );
    }
    lineas.push({ concepto, descripcion, base_calculo, importe: aPesos(aCentavos(importe)) });
  };

  // --- HONORARIOS (RN-21) ----------------------------------------------------
  // Se cobra una vez por ROL que intervino en el episodio, sin importar cuántas
  // personas de ese rol participaron: enfermería es $200 por episodio aunque
  // hayan atendido dos enfermeros (RN-21 ejemplo negativo 2).
  // "Intervino" = aparece en cualquier registro clínico del episodio.
  const participacion = Array(10).fill(idEpisodio);
  const roles = await consultar(
    ejecutor,
    `SELECT DISTINCT r.nombre, r.honorario
       FROM usuario u
       JOIN rol r ON r.id_rol = u.id_rol
      WHERE r.nombre IN (?, ?, ?)
        AND u.id_usuario IN (
              SELECT id_enfermero FROM triage                  WHERE id_episodio = ?
        UNION SELECT id_enfermero FROM signos_vitales          WHERE id_episodio = ?
        UNION SELECT id_enfermero FROM asignacion_espacio      WHERE id_episodio = ?
        UNION SELECT id_medico    FROM valoracion_medica       WHERE id_episodio = ?
        UNION SELECT id_medico    FROM orden_estudio           WHERE id_episodio = ?
        UNION SELECT id_usuario   FROM medicamento_administrado WHERE id_episodio = ?
        UNION SELECT id_usuario   FROM insumo_utilizado        WHERE id_episodio = ?
        UNION SELECT id_usuario   FROM procedimiento_realizado WHERE id_episodio = ?
        UNION SELECT id_medico    FROM egreso                  WHERE id_episodio = ?
        UNION SELECT r2.id_medico FROM receta r2 JOIN egreso e2 ON e2.id_egreso = r2.id_egreso WHERE e2.id_episodio = ?
        )
      ORDER BY r.honorario DESC`,
    [ROLES.MEDICO_GENERAL, ROLES.MEDICO_URGENCIAS, ROLES.ENFERMERO, ...participacion]
  );
  for (const rol of roles) {
    const base = rol.nombre === ROLES.ENFERMERO ? 'Cuota fija por episodio' : 'Costo fijo por rol';
    agregar('HONORARIOS', DESCRIPCION_ROL[rol.nombre], base, rol.honorario);
  }

  // Datos del egreso, si ya existe (especialista y hospitalización).
  const [egreso] = await consultar(
    ejecutor,
    `SELECT e.dias_estancia, e.honorario_especialista, t.nombre AS tipo
       FROM egreso e JOIN tipo_egreso t ON t.id_tipo_egreso = e.id_tipo_egreso
      WHERE e.id_episodio = ?`,
    [idEpisodio]
  );
  if (egreso && egreso.honorario_especialista !== null) {
    agregar('HONORARIOS', 'Honorario de especialista', 'Capturado por el médico de urgencias', egreso.honorario_especialista);
  }

  // --- ESTUDIOS: una línea por orden, con el costo que tenía al pedirla -----
  const estudios = await consultar(
    ejecutor,
    `SELECT t.nombre, o.costo_aplicado
       FROM orden_estudio o JOIN tipo_estudio t ON t.id_tipo_estudio = o.id_tipo_estudio
      WHERE o.id_episodio = ? ORDER BY o.fecha_solicitud`,
    [idEpisodio]
  );
  for (const e of estudios) {
    agregar('ESTUDIOS', e.nombre, 'Costo del estudio', e.costo_aplicado);
  }

  // --- MEDICAMENTOS, INSUMOS y PROCEDIMIENTOS: cantidad × precio aplicado ---
  const medicamentos = await consultar(
    ejecutor,
    `SELECT CONCAT_WS(' ', m.nombre, m.presentacion) AS nombre, ma.cantidad, ma.precio_aplicado
       FROM medicamento_administrado ma JOIN medicamento m ON m.id_medicamento = ma.id_medicamento
      WHERE ma.id_episodio = ? ORDER BY ma.fecha_hora`,
    [idEpisodio]
  );
  for (const m of medicamentos) {
    agregar('MEDICAMENTOS', m.nombre, `${m.cantidad} × ${dinero(m.precio_aplicado)}`, m.cantidad * m.precio_aplicado);
  }

  const insumos = await consultar(
    ejecutor,
    `SELECT i.nombre, i.unidad, iu.cantidad, iu.precio_aplicado
       FROM insumo_utilizado iu JOIN insumo i ON i.id_insumo = iu.id_insumo
      WHERE iu.id_episodio = ? ORDER BY iu.fecha_hora`,
    [idEpisodio]
  );
  for (const i of insumos) {
    agregar('INSUMOS', i.nombre, `${i.cantidad} ${i.unidad} × ${dinero(i.precio_aplicado)}`, i.cantidad * i.precio_aplicado);
  }

  const procedimientos = await consultar(
    ejecutor,
    `SELECT p.nombre, pr.cantidad, pr.costo_aplicado
       FROM procedimiento_realizado pr JOIN procedimiento p ON p.id_procedimiento = pr.id_procedimiento
      WHERE pr.id_episodio = ? ORDER BY pr.fecha_hora`,
    [idEpisodio]
  );
  for (const p of procedimientos) {
    agregar('PROCEDIMIENTOS', p.nombre, `${p.cantidad} × ${dinero(p.costo_aplicado)}`, p.cantidad * p.costo_aplicado);
  }

  // --- HOSPITALIZACIÓN (RN-15): $1,000 por cada periodo de 3 días ---------
  // Un periodo empezado cuenta completo: 4 días = 2 periodos (Math.ceil).
  // El monto y los días por periodo salen de configuracion_area (RT-18).
  if (egreso && egreso.tipo === 'HOSPITALIZACION') {
    if (!egreso.dias_estancia || egreso.dias_estancia < 1) {
      throw new ErrorApp('ERR-19', 'No se pudo calcular el cargo de hospitalización. Verifique el periodo de estancia registrado.', 409);
    }
    const config = await capacidadService.configuracionVigente();
    const periodos = Math.ceil(egreso.dias_estancia / config.dias_por_periodo);
    agregar(
      'HOSPITALIZACION',
      'Cargo por periodo de hospitalización',
      `${egreso.dias_estancia} día(s) → ${periodos} periodo(s) de ${config.dias_por_periodo} días × ${dinero(config.cargo_hospitalizacion)}`,
      periodos * config.cargo_hospitalizacion
    );
  }

  return resumir(lineas);
}

// Subtotal por concepto (los que no tienen registros aparecen en $0, RN-14
// ejemplo 2) y total general.
function resumir(lineas) {
  const subtotales = Object.fromEntries(CONCEPTOS.map((c) => [c, 0]));
  let totalCentavos = 0;
  for (const linea of lineas) {
    const centavos = aCentavos(linea.importe);
    subtotales[linea.concepto] = aPesos(aCentavos(subtotales[linea.concepto]) + centavos);
    totalCentavos += centavos;
  }
  return { lineas, subtotales, total: aPesos(totalCentavos) };
}

// Guarda la cuenta definitiva en la tabla "cargo" (se llama dentro de la
// transacción del egreso).
async function guardarFinal(idEpisodio, conexion) {
  const cuenta = await calcular(idEpisodio, conexion);
  for (const linea of cuenta.lineas) {
    await conexion.execute(
      'INSERT INTO cargo (id_episodio, concepto, descripcion, base_calculo, importe) VALUES (?, ?, ?, ?, ?)',
      [idEpisodio, linea.concepto, linea.descripcion, linea.base_calculo, linea.importe]
    );
  }
  return { estado: 'FINAL', ...cuenta };
}

// RF-22 / RF-23: lo que ve la recepcionista.
async function obtenerResumen(idEpisodio) {
  const episodio = await episodiosService.obtenerPorId(idEpisodio);

  if (episodio.estado === 'EGRESADO') {
    const lineas = await consultar(
      pool,
      `SELECT concepto, descripcion, base_calculo, importe, fecha_generacion
         FROM cargo WHERE id_episodio = ? ORDER BY id_cargo`,
      [idEpisodio]
    );
    if (lineas.length > 0) {
      return { id_episodio: idEpisodio, paciente: episodio.paciente, estado: 'FINAL', ...resumir(lineas) };
    }
  }

  const cuenta = await calcular(idEpisodio);
  return { id_episodio: idEpisodio, paciente: episodio.paciente, estado: 'PRELIMINAR', ...cuenta };
}

module.exports = { calcular, guardarFinal, obtenerResumen };
