// MODO DEMO (VITE_USE_MOCKS=true): responde como el backend, pero con DATOS FICTICIOS en memoria.
// Los datos se pierden al recargar la página. Nada de esto se guarda en MySQL.
// Respeta el mismo formato de respuesta y los mismos códigos MSG/ERR del backend real.
import { ApiError } from './errors';

const pad = (n) => String(n).padStart(2, '0');
const sql = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const hace = (min) => sql(new Date(Date.now() - min * 60000));
const ahora = () => sql(new Date());
const err = (codigo, mensaje, status = 400, detalles = null) => new ApiError(codigo, mensaje, status, detalles);

const NIVELES = {
  ROJO: { descripcion: 'Crítico', prioridad: 1, max: 0 },
  NARANJA: { descripcion: 'Muy urgente', prioridad: 2, max: 15 },
  AMARILLO: { descripcion: 'Urgente', prioridad: 3, max: 30 },
  VERDE: { descripcion: 'Menor urgencia', prioridad: 4, max: 60 },
  AZUL: { descripcion: 'No urgente', prioridad: 5, max: null },
};

const CATALOGOS = {
  'niveles-triage': Object.entries(NIVELES).map(([color, n], i) => ({
    id_nivel: i + 1, color, descripcion: n.descripcion, prioridad: n.prioridad, tiempo_max_min: n.max,
  })),
  'tipos-estudio': [
    { id_tipo_estudio: 1, categoria: 'LABORATORIO', nombre: 'Biometría hemática', costo: 166 },
    { id_tipo_estudio: 2, categoria: 'LABORATORIO', nombre: 'Química sanguínea', costo: 170 },
    { id_tipo_estudio: 3, categoria: 'LABORATORIO', nombre: 'Examen general de orina', costo: 135 },
    { id_tipo_estudio: 4, categoria: 'RADIOGRAFIA', nombre: 'Radiografía de tórax', costo: 560 },
    { id_tipo_estudio: 5, categoria: 'ULTRASONIDO', nombre: 'Ultrasonido abdominal', costo: 1937 },
    { id_tipo_estudio: 6, categoria: 'TOMOGRAFIA', nombre: 'Tomografía de cráneo', costo: 3594 },
    { id_tipo_estudio: 7, categoria: 'ELECTROCARDIOGRAMA', nombre: 'Electrocardiograma', costo: 563 },
  ],
  medicamentos: [
    { id_medicamento: 1, nombre: 'Paracetamol', presentacion: 'Tableta 500 mg', precio_unitario: 2 },
    { id_medicamento: 2, nombre: 'Ketorolaco', presentacion: 'Ampolleta 30 mg/mL', precio_unitario: 16.3 },
    { id_medicamento: 3, nombre: 'Omeprazol', presentacion: 'Ampolleta 40 mg', precio_unitario: 77 },
    { id_medicamento: 4, nombre: 'Metoclopramida', presentacion: 'Ampolleta 10 mg', precio_unitario: 18.33 },
    { id_medicamento: 5, nombre: 'Solución salina', presentacion: 'Bolsa 0.9 % 500 mL', precio_unitario: 62.22 },
  ],
  insumos: [
    { id_insumo: 1, nombre: 'Jeringa desechable', unidad: 'pieza', precio_unitario: 5.4 },
    { id_insumo: 2, nombre: 'Gasas estériles', unidad: 'paquete', precio_unitario: 26 },
    { id_insumo: 3, nombre: 'Guantes de látex', unidad: 'par', precio_unitario: 4 },
    { id_insumo: 4, nombre: 'Catéter intravenoso', unidad: 'pieza', precio_unitario: 9.99 },
    { id_insumo: 5, nombre: 'Venda elástica', unidad: 'pieza', precio_unitario: 32 },
  ],
  procedimientos: [
    { id_procedimiento: 1, nombre: 'Curación', costo: 388 },
    { id_procedimiento: 2, nombre: 'Canalización', costo: 330 },
    { id_procedimiento: 3, nombre: 'Sutura simple', costo: 440 },
  ],
};

const HONORARIO = { ENFERMERO: 200, MEDICO_GENERAL: 500, MEDICO_URGENCIAS: 1000 };
const DESC_ROL = { MEDICO_GENERAL: 'Medicina general', MEDICO_URGENCIAS: 'Médico de urgencias', ENFERMERO: 'Servicios de enfermería' };
const ETIQUETA_ESPACIO = { DISPONIBLE: 'Disponible', OCUPADO: 'Ocupado', EN_LIMPIEZA: 'En limpieza', FUERA_DE_SERVICIO: 'Fuera de servicio' };
const ORDEN_ESTADOS = ['SOLICITADO', 'EN_PROCESO', 'CAPTURADO', 'VALIDADO'];

// ---------------------------------------------------------------- datos ficticios
const USUARIOS = [
  { id: 1, nombre: 'Lucía Torres', usuario: 'ltorres', correo: 'ltorres@hospital.mx', rol: 'RECEPCIONISTA' },
  { id: 2, nombre: 'Daniel Ríos', usuario: 'drios', correo: 'drios@hospital.mx', rol: 'ENFERMERO' },
  { id: 3, nombre: 'Javier Soto', usuario: 'jsoto', correo: 'jsoto@hospital.mx', rol: 'MEDICO_GENERAL' },
  { id: 4, nombre: 'Elena Vargas', usuario: 'evargas', correo: 'evargas@hospital.mx', rol: 'MEDICO_URGENCIAS' },
];
const CONTRASENA_DEMO = 'Urgencias2026';

const db = { pacientes: [], episodios: [], triage: {}, signos: [], valoraciones: [], ordenes: [], med: [], ins: [], proc: [], egresos: {}, espacios: [], sig: { orden: 140 } };

function curpFicticia(i, sexo) {
  return `ZZPA${String(900100 + i)}${sexo === 'F' ? 'M' : 'H'}DFRTS0${i % 10}`;
}
function nuevoPaciente(id, nombre, paterno, materno, edad, sexo, curp, tel, familiar, actualizado) {
  db.pacientes.push({
    id_paciente: id, nombre, apellido_paterno: paterno, apellido_materno: materno, edad, sexo,
    curp: curp || curpFicticia(id, sexo), telefono_contacto: tel, familiar_responsable: familiar,
    fecha_registro: actualizado, fecha_actualizacion: actualizado,
  });
}
function nuevoEpisodio(id, idPac, motivo, minutos, estado, nivel) {
  db.episodios.push({ id_episodio: id, id_paciente: idPac, fecha_hora_ingreso: hace(minutos), motivo_ingreso: motivo, estado });
  if (nivel) db.triage[id] = { nivel, fecha_hora: hace(minutos - 2), enfermero: 'Daniel Ríos' };
}

(function semilla() {
  // Pacientes de la pantalla "Pacientes" (datos ficticios)
  nuevoPaciente(124, 'María Fernanda', 'López', null, 38, 'F', 'LOLF880312MDFPPR04', '5555550101', 'Carlos López', hace(30));
  nuevoPaciente(92, 'María Elena', 'García', null, 56, 'F', 'GAEM680412MDFRLR08', '5555550102', 'Rosa García', '2026-11-19 10:00:00');
  nuevoPaciente(77, 'Ana María', 'Pérez', null, 24, 'F', 'PEMA020915MDFRRN05', '5555550103', 'Luis Pérez', '2026-11-18 10:00:00');
  nuevoPaciente(65, 'María Isabel', 'Ruiz', null, 47, 'F', 'RUIM790620MDFZSB04', '5555550104', 'Pedro Ruiz', '2026-11-16 10:00:00');
  nuevoPaciente(31, 'María Teresa', 'Díaz', null, 63, 'F', 'DIAM630101MDFZZR02', '5555550105', 'Jorge Díaz', '2026-11-14 10:00:00');
  // Pacientes con episodio activo
  const activos = [
    [201, 'José', 'Martínez', 'M', 51, 'Dificultad respiratoria', 0, 'EN_ESPERA', 'ROJO'],
    [202, 'Laura', 'Méndez', 'F', 44, 'Dolor torácico', 4, 'EN_ESPERA', 'NARANJA'],
    [124, null, null, null, null, 'Dolor abdominal', 12, 'EN_ESPERA', 'AMARILLO'],
    [203, 'Pedro', 'Salas', 'M', 33, 'Lesión en tobillo', 18, 'EN_ESPERA', 'AMARILLO'],
    [204, 'Sofía', 'Ramírez', 'F', 29, 'Herida superficial', 22, 'EN_ESPERA', 'VERDE'],
    [205, 'Luis', 'Herrera', 'M', 61, 'Dolor de garganta', 28, 'EN_ESPERA', 'VERDE'],
    [206, 'Ana', 'Castro', 'F', 19, 'Molestia leve', 35, 'EN_ESPERA', 'AZUL'],
  ];
  let ep = 250;
  activos.forEach(([idPac, nom, pat, sexo, edad, motivo, min, estado, nivel]) => {
    if (nom) nuevoPaciente(idPac, nom, pat, null, edad, sexo, null, `55555502${pad(idPac % 100)}`, 'Familiar ficticio', hace(min));
    nuevoEpisodio(idPac === 124 ? 248 : ep++, idPac, motivo, min + 2, estado, nivel);
  });
  // Pacientes ya asignados a camillas
  const enCamilla = [[301, 'Elena', 'Cruz', 'F', 'Camilla 01'], [302, 'Jorge', 'Ríos', 'M', 'Camilla 02'], [303, 'Andrés', 'Mora', 'M', 'Camilla 05'], [304, 'Lucía', 'Romero', 'F', 'Camilla 07']];
  const claves = ['Camilla 01', 'Camilla 02', 'Camilla 03', 'Camilla 04', 'Camilla 05', 'Camilla 06', 'Camilla 07', 'Camilla 08', 'Cubículo 09', 'Cubículo 10', 'Cubículo 11', 'Cubículo 12'];
  claves.forEach((clave, i) =>
    db.espacios.push({ id_espacio: i + 1, clave, tipo: clave.startsWith('Cub') ? 'CUBICULO' : 'CAMILLA', estado: 'DISPONIBLE', observaciones: null, id_episodio: null, fecha_hora_asignacion: null })
  );
  enCamilla.forEach(([idPac, nom, pat, sexo, clave], i) => {
    nuevoPaciente(idPac, nom, pat, null, 40 + i, sexo, null, '5555550300', 'Familiar ficticio', hace(90));
    const idEp = 230 + i;
    nuevoEpisodio(idEp, idPac, 'Atención en curso', 80, 'EN_ATENCION', 'AMARILLO');
    const esp = db.espacios.find((e) => e.clave === clave);
    Object.assign(esp, { estado: 'OCUPADO', id_episodio: idEp, fecha_hora_asignacion: hace(70) });
  });
  db.espacios.find((e) => e.clave === 'Camilla 06').estado = 'EN_LIMPIEZA';
  Object.assign(db.espacios.find((e) => e.clave === 'Cubículo 12'), { estado: 'FUERA_DE_SERVICIO', observaciones: 'Mantenimiento' });
  // Signos y valoración de María Fernanda (episodio 248)
  db.signos.push({ id_signos: 1, id_episodio: 248, presion_sistolica: 120, presion_diastolica: 80, frecuencia_cardiaca: 84, frecuencia_respiratoria: 18, temperatura: 36.7, saturacion_oxigeno: 98, glucosa_capilar: 98, escala_dolor: 4, fecha_hora: hace(8), enfermero: 'Daniel Ríos' });
  // Órdenes de ejemplo (episodio 248)
  [[1, 'Biometría hemática', 'LABORATORIO', 166, 'VALIDADO', 'Javier Soto'], [5, 'Ultrasonido abdominal', 'ULTRASONIDO', 1937, 'EN_PROCESO', 'Javier Soto'], [7, 'Electrocardiograma', 'ELECTROCARDIOGRAMA', 563, 'SOLICITADO', 'Elena Vargas']].forEach(([, nombre, categoria, costo, estado, medico], i) =>
    db.ordenes.push({ id_orden: 141 + i, id_episodio: 248, categoria, estudio: nombre, indicacion_clinica: 'Dolor abdominal de inicio reciente', costo_aplicado: costo, estado, fecha_solicitud: hace(6 - i), medico })
  );
  db.sig.orden = 143;
})();

// ---------------------------------------------------------------- ayudas
const paciente = (id) => db.pacientes.find((p) => p.id_paciente === Number(id));
const episodio = (id) => db.episodios.find((e) => e.id_episodio === Number(id));
const nombrePac = (p) => [p.nombre, p.apellido_paterno, p.apellido_materno].filter(Boolean).join(' ');
const minutos = (f) => Math.max(0, Math.floor((Date.now() - new Date(f.replace(' ', 'T')).getTime()) / 60000));

function vistaEpisodio(e) {
  const p = paciente(e.id_paciente);
  const t = db.triage[e.id_episodio];
  const esp = db.espacios.find((x) => x.id_episodio === e.id_episodio && x.estado === 'OCUPADO');
  return {
    id_episodio: e.id_episodio, id_paciente: e.id_paciente, fecha_hora_ingreso: e.fecha_hora_ingreso, motivo_ingreso: e.motivo_ingreso,
    estado: e.estado, paciente: nombrePac(p), curp: p.curp, edad: p.edad, sexo: p.sexo, recepcionista: 'Lucía Torres',
    triage_nivel: t?.nivel ?? null, triage_descripcion: t ? NIVELES[t.nivel].descripcion : null,
    id_espacio: esp?.id_espacio ?? null, espacio: esp?.clave ?? null,
  };
}
const episodioActivo = (id) => {
  const e = episodio(id);
  if (!e) throw err('ERR-404', 'El episodio de emergencia no existe.', 404);
  if (e.estado === 'EGRESADO') throw err('ERR-409', 'El episodio ya fue egresado; no se pueden registrar más datos.', 409);
  return e;
};
const requiere = (u, ...roles) => {
  if (!roles.includes(u.rol)) throw err('ERR-23', 'No tiene autorización para acceder a esta función del sistema.', 403);
};
const ok = (data = null, mensaje = null, advertencias = []) => ({ ok: true, data, mensaje, ...(advertencias.length ? { advertencias } : {}) });
const obligatorio = (valor) => valor === undefined || valor === null || String(valor).trim() === '';

function estadoCapacidad() {
  const pacientes = db.episodios.filter((e) => e.estado !== 'EGRESADO').length;
  const medicos = 2, enfermeros = 2, por = 5, max = 200;
  const parejas = Math.ceil(pacientes / por);
  return {
    ocupacion: { pacientes, capacidad_maxima: max, porcentaje: Math.round((pacientes / max) * 100), limite_alcanzado: pacientes >= max },
    personal: {
      medicos, enfermeros, sin_informacion: medicos + enfermeros === 0, pacientes_por_personal: por, cobertura: Math.min(medicos, enfermeros) * por,
      cumple_proporcion: pacientes <= Math.min(medicos, enfermeros) * por,
      deficit_medicos: Math.max(0, parejas - medicos), deficit_enfermeros: Math.max(0, parejas - enfermeros),
    },
  };
}
function advertenciasCapacidad() {
  const { ocupacion, personal } = estadoCapacidad();
  const a = [];
  if (ocupacion.limite_alcanzado) a.push({ codigo: 'ERR-12', mensaje: `Se alcanzó el límite de capacidad configurado para el área de emergencias (${ocupacion.pacientes}/${ocupacion.capacidad_maxima}).` });
  if (!personal.cumple_proporcion) a.push({ codigo: 'ERR-11', mensaje: `La cantidad de personal disponible no cumple con la proporción de un médico y un enfermero por cada ${personal.pacientes_por_personal} pacientes. Faltan ${personal.deficit_medicos} médico(s) y ${personal.deficit_enfermeros} enfermero(s).` });
  return a;
}

function listaEspera() {
  const base = (e) => {
    const v = vistaEpisodio(e);
    return { id_episodio: e.id_episodio, id_paciente: e.id_paciente, fecha_hora_ingreso: e.fecha_hora_ingreso, motivo_ingreso: e.motivo_ingreso, estado: e.estado, paciente: v.paciente, edad: v.edad, sexo: v.sexo, minutos_espera: minutos(e.fecha_hora_ingreso), espacio: v.espacio };
  };
  const en_espera = db.episodios.filter((e) => e.estado === 'EN_ESPERA').map((e) => {
    const n = NIVELES[db.triage[e.id_episodio].nivel];
    const fila = { ...base(e), nivel: db.triage[e.id_episodio].nivel, nivel_descripcion: n.descripcion, prioridad: n.prioridad, tiempo_max_min: n.max };
    fila.tiempo_excedido = n.max !== null && fila.minutos_espera > n.max;
    return fila;
  }).sort((a, b) => a.prioridad - b.prioridad || a.fecha_hora_ingreso.localeCompare(b.fecha_hora_ingreso));
  const pendientes_triage = db.episodios.filter((e) => e.estado === 'PENDIENTE_TRIAGE').map(base);
  return { en_espera, pendientes_triage };
}

function calcularCargos(idEp) {
  const lineas = [];
  const roles = new Set();
  db.signos.filter((s) => s.id_episodio === idEp).forEach(() => roles.add('ENFERMERO'));
  if (db.triage[idEp]) roles.add('ENFERMERO');
  db.valoraciones.filter((v) => v.id_episodio === idEp).forEach((v) => roles.add(v.rol_medico));
  db.ordenes.filter((o) => o.id_episodio === idEp).forEach((o) => roles.add(o.medico === 'Elena Vargas' ? 'MEDICO_URGENCIAS' : 'MEDICO_GENERAL'));
  [...db.med, ...db.ins, ...db.proc].filter((r) => r.id_episodio === idEp).forEach((r) => roles.add(r.rol));
  if (db.egresos[idEp]) roles.add('MEDICO_URGENCIAS');
  ['MEDICO_URGENCIAS', 'MEDICO_GENERAL', 'ENFERMERO'].filter((r) => roles.has(r)).forEach((r) =>
    lineas.push({ concepto: 'HONORARIOS', descripcion: DESC_ROL[r], base_calculo: r === 'ENFERMERO' ? 'Cuota fija por episodio' : 'Costo fijo por rol', importe: HONORARIO[r] })
  );
  const eg = db.egresos[idEp];
  if (eg?.honorario_especialista) lineas.push({ concepto: 'HONORARIOS', descripcion: 'Honorario de especialista', base_calculo: 'Capturado por el médico de urgencias', importe: eg.honorario_especialista });
  db.ordenes.filter((o) => o.id_episodio === idEp).forEach((o) => lineas.push({ concepto: 'ESTUDIOS', descripcion: o.estudio, base_calculo: 'Costo del estudio', importe: o.costo_aplicado }));
  db.med.filter((r) => r.id_episodio === idEp).forEach((r) => lineas.push({ concepto: 'MEDICAMENTOS', descripcion: r.nombre, base_calculo: `${r.cantidad} × $${r.precio_aplicado.toFixed(2)}`, importe: r.cantidad * r.precio_aplicado }));
  db.ins.filter((r) => r.id_episodio === idEp).forEach((r) => lineas.push({ concepto: 'INSUMOS', descripcion: r.nombre, base_calculo: `${r.cantidad} × $${r.precio_aplicado.toFixed(2)}`, importe: r.cantidad * r.precio_aplicado }));
  db.proc.filter((r) => r.id_episodio === idEp).forEach((r) => lineas.push({ concepto: 'PROCEDIMIENTOS', descripcion: r.nombre, base_calculo: `${r.cantidad} × $${r.precio_aplicado.toFixed(2)}`, importe: r.cantidad * r.precio_aplicado }));
  if (eg?.tipo === 'HOSPITALIZACION') {
    const periodos = Math.ceil(eg.dias_estancia / 3);
    lineas.push({ concepto: 'HOSPITALIZACION', descripcion: 'Cargo por periodo de hospitalización', base_calculo: `${eg.dias_estancia} día(s) → ${periodos} periodo(s) de 3 días × $1000.00`, importe: periodos * 1000 });
  }
  const subtotales = { HONORARIOS: 0, ESTUDIOS: 0, MEDICAMENTOS: 0, INSUMOS: 0, PROCEDIMIENTOS: 0, HOSPITALIZACION: 0 };
  lineas.forEach((l) => { l.importe = Math.round(l.importe * 100) / 100; subtotales[l.concepto] = Math.round((subtotales[l.concepto] + l.importe) * 100) / 100; });
  const total = Math.round(lineas.reduce((s, l) => s + l.importe, 0) * 100) / 100;
  return { lineas, subtotales, total };
}

function listarRecursos(idEp) {
  const f = (arr) => arr.filter((r) => r.id_episodio === idEp).map((r) => ({ ...r, importe: Math.round(r.cantidad * r.precio_aplicado * 100) / 100 }));
  return { medicamentos: f(db.med), insumos: f(db.ins), procedimientos: f(db.proc) };
}

function reportes(desde, hasta) {
  const dias = [];
  for (let d = new Date(`${desde}T00:00:00`); d <= new Date(`${hasta}T00:00:00`); d.setDate(d.getDate() + 1)) dias.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
  const muestra = [18, 22, 20, 24, 16, 25, 17];
  const por_dia = dias.map((fecha, i) => ({ fecha, pacientes: muestra[i % 7] }));
  const episodios = por_dia.reduce((s, d) => s + d.pacientes, 0);
  const factor = episodios / 142;
  const niv = [['ROJO', 'Crítico', 1, 4], ['NARANJA', 'Muy urgente', 2, 18], ['AMARILLO', 'Urgente', 3, 54], ['VERDE', 'Menor urgencia', 4, 48], ['AZUL', 'No urgente', 5, 18]].map(([nivel, descripcion, prioridad, n]) => ({ nivel, descripcion, prioridad, pacientes: Math.round(n * factor) }));
  const totalNiv = niv.reduce((s, n) => s + n.pacientes, 0);
  niv.forEach((n) => (n.porcentaje = totalNiv ? Math.round((n.pacientes / totalNiv) * 1000) / 10 : 0));
  const espacios = db.espacios.map((e) => ({ clave: e.clave, tipo: e.tipo, estado_actual: e.estado, asignaciones: 3 + (e.id_espacio % 4), minutos_ocupado: 300 + e.id_espacio * 37, horas_ocupado: Math.round(((300 + e.id_espacio * 37) / 60) * 10) / 10 }));
  const estado_actual = { DISPONIBLE: 0, OCUPADO: 0, EN_LIMPIEZA: 0, FUERA_DE_SERVICIO: 0 };
  espacios.forEach((e) => (estado_actual[e.estado_actual] += 1));
  return {
    pacientes: { episodios, pacientes_distintos: Math.round(episodios * 0.9), por_dia, por_estado: [{ estado: 'EGRESADO', pacientes: episodios }], por_tipo_egreso: [{ tipo_egreso: 'ALTA_MEDICA', pacientes: Math.round(episodios * 0.7) }, { tipo_egreso: 'HOSPITALIZACION', pacientes: Math.round(episodios * 0.2) }] },
    triage: { total_clasificados: totalNiv, sin_clasificar: 0, niveles: niv },
    tiempos: { episodios_valorados: episodios, espera_promedio_min: 18, espera_minima_min: 2, espera_maxima_min: 55, ingreso_a_triage_promedio_min: 4, por_nivel: niv.map((n) => ({ nivel: n.nivel, tiempo_max_min: NIVELES[n.nivel].max, episodios: n.pacientes, espera_promedio_min: 8 + n.pacientes % 20, dentro_del_tiempo: Math.round(n.pacientes * 0.8) })) },
    ocupacion: { total_espacios: espacios.length, total_asignaciones: espacios.reduce((s, e) => s + e.asignaciones, 0), estado_actual, espacios },
    medicamentos: { total_unidades: Math.round(164 * factor), importe_total: Math.round(164 * factor * 20), medicamentos: [{ nombre: 'Paracetamol', presentacion: 'Tableta 500 mg', veces_administrado: Math.round(60 * factor), cantidad_total: Math.round(90 * factor), importe_total: Math.round(180 * factor) }, { nombre: 'Ketorolaco', presentacion: 'Ampolleta 30 mg/mL', veces_administrado: Math.round(40 * factor), cantidad_total: Math.round(74 * factor), importe_total: Math.round(1206 * factor) }] },
    estudios: { total_solicitados: Math.round(86 * factor), importe_total: Math.round(86 * factor * 400), por_estado: [{ estado: 'SOLICITADO', ordenes: 10 }, { estado: 'EN_PROCESO', ordenes: 12 }, { estado: 'CAPTURADO', ordenes: 9 }, { estado: 'VALIDADO', ordenes: Math.round(86 * factor) - 31 }], estudios: [{ categoria: 'LABORATORIO', nombre: 'Biometría hemática', solicitados: Math.round(40 * factor), validados: Math.round(30 * factor), importe_total: Math.round(40 * factor * 166) }, { categoria: 'ELECTROCARDIOGRAMA', nombre: 'Electrocardiograma', solicitados: Math.round(46 * factor), validados: Math.round(35 * factor), importe_total: Math.round(46 * factor * 563) }] },
  };
}

// ---------------------------------------------------------------- rutas
const RUTAS = [
  ['POST', /^\/auth\/login$/, ({ body }) => {
    if (obligatorio(body?.usuario) || obligatorio(body?.contrasena)) throw err('ERR-01', 'Verifique que todos los campos obligatorios estén completos.', 400);
    const u = USUARIOS.find((x) => x.usuario === body.usuario || x.correo === body.usuario);
    if (!u || body.contrasena !== CONTRASENA_DEMO) throw err('ERR-401', 'Usuario o contraseña incorrectos.', 401);
    return ok({ token: `mock-${u.id}`, usuario: u }, 'Inicio de sesión correcto');
  }],
  ['GET', /^\/auth\/me$/, ({ usuario }) => ok(usuario)],

  ['GET', /^\/pacientes$/, ({ query }) => {
    let lista = [...db.pacientes];
    if (query?.id) lista = lista.filter((p) => p.id_paciente === Number(query.id));
    else if (query?.curp) lista = lista.filter((p) => p.curp === query.curp.toUpperCase());
    else if (query?.nombre) lista = lista.filter((p) => nombrePac(p).toLowerCase().includes(query.nombre.toLowerCase()));
    else lista.sort((a, b) => b.fecha_actualizacion.localeCompare(a.fecha_actualizacion));
    return ok(lista.slice(0, 50), lista.length ? null : 'MSG-03');
  }],
  ['GET', /^\/pacientes\/(\d+)$/, ({ m }) => {
    const p = paciente(m[1]);
    if (!p) throw err('ERR-03', 'El paciente no existe en el sistema.', 404);
    return ok(p);
  }],
  ['POST', /^\/pacientes$/, ({ body, usuario }) => {
    requiere(usuario, 'RECEPCIONISTA');
    const faltan = ['nombre', 'apellido_paterno', 'edad', 'sexo', 'curp', 'telefono_contacto', 'familiar_responsable'].filter((c) => obligatorio(body[c]));
    if (faltan.length) throw err('ERR-01', 'Verifique que todos los campos obligatorios estén completos.', 400, faltan.map((campo) => ({ campo, problema: 'Campo obligatorio' })));
    if (!/^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/.test(body.curp)) throw err('ERR-02', 'Los datos ingresados no son válidos. Verifique la información.', 400, [{ campo: 'curp', problema: 'La CURP no tiene un formato válido (18 caracteres)' }]);
    const dup = db.pacientes.find((p) => p.curp === body.curp);
    if (dup) throw err('ERR-02', 'Ya existe un paciente registrado con esa CURP.', 409, { id_paciente_existente: dup.id_paciente });
    const id = Math.max(...db.pacientes.map((p) => p.id_paciente)) + 1;
    nuevoPaciente(id, body.nombre, body.apellido_paterno, body.apellido_materno ?? null, body.edad, body.sexo, body.curp, body.telefono_contacto, body.familiar_responsable, ahora());
    return ok(paciente(id), 'MSG-01');
  }, 201],
  ['PUT', /^\/pacientes\/(\d+)$/, ({ m, body, usuario }) => {
    requiere(usuario, 'RECEPCIONISTA');
    const p = paciente(m[1]);
    if (!p) throw err('ERR-03', 'No se pudo actualizar la información porque el paciente no existe en el sistema.', 404);
    if (body.curp && db.pacientes.some((x) => x.curp === body.curp && x.id_paciente !== p.id_paciente)) throw err('ERR-02', 'Ya existe un paciente registrado con esa CURP.', 409, { id_paciente_existente: 0 });
    Object.assign(p, body, { fecha_actualizacion: ahora() });
    return ok(p, 'MSG-02');
  }],

  ['POST', /^\/episodios$/, ({ body, usuario }) => {
    requiere(usuario, 'RECEPCIONISTA');
    if (!paciente(body.id_paciente)) throw err('ERR-04', 'No se puede registrar el ingreso porque el paciente no se encuentra registrado.', 404);
    if (obligatorio(body.motivo_ingreso)) throw err('ERR-01', 'Verifique que todos los campos obligatorios estén completos.', 400, [{ campo: 'motivo_ingreso', problema: 'Campo obligatorio' }]);
    const abierto = db.episodios.find((e) => e.id_paciente === body.id_paciente && e.estado !== 'EGRESADO');
    if (abierto) throw err('ERR-04', 'El paciente ya tiene un ingreso activo en emergencias.', 409, { id_episodio_activo: abierto.id_episodio });
    const id = Math.max(...db.episodios.map((e) => e.id_episodio)) + 1;
    db.episodios.push({ id_episodio: id, id_paciente: body.id_paciente, fecha_hora_ingreso: ahora(), motivo_ingreso: body.motivo_ingreso.trim(), estado: 'PENDIENTE_TRIAGE' });
    return ok(vistaEpisodio(episodio(id)), 'MSG-20', advertenciasCapacidad());
  }, 201],
  ['GET', /^\/episodios\/(\d+)$/, ({ m }) => {
    const e = episodio(m[1]);
    if (!e) throw err('ERR-404', 'El episodio de emergencia no existe.', 404);
    return ok(vistaEpisodio(e));
  }],
  ['GET', /^\/episodios\/(\d+)\/cargos$/, ({ m, usuario }) => {
    requiere(usuario, 'RECEPCIONISTA', 'MEDICO_URGENCIAS');
    const e = episodio(m[1]);
    if (!e) throw err('ERR-404', 'El episodio de emergencia no existe.', 404);
    return ok({ id_episodio: e.id_episodio, paciente: vistaEpisodio(e).paciente, estado: e.estado === 'EGRESADO' ? 'FINAL' : 'PRELIMINAR', ...calcularCargos(e.id_episodio) }, 'MSG-16');
  }],
  ['POST', /^\/episodios\/(\d+)\/triage$/, ({ m, body, usuario }) => {
    if (usuario.rol !== 'ENFERMERO') throw err('ERR-06', 'No tiene permisos para registrar o modificar la clasificación de triage.', 403);
    const e = episodioActivo(m[1]);
    const nivel = String(body.nivel || '').toUpperCase();
    if (!NIVELES[nivel]) throw err('ERR-02', 'Los datos ingresados no son válidos. Verifique la información.', 400);
    db.triage[e.id_episodio] = { nivel, fecha_hora: ahora(), enfermero: usuario.nombre };
    if (e.estado === 'PENDIENTE_TRIAGE') e.estado = 'EN_ESPERA';
    return ok(vistaEpisodio(e), 'MSG-04');
  }],
  ['GET', /^\/episodios\/(\d+)\/signos$/, ({ m }) => ok(db.signos.filter((s) => s.id_episodio === Number(m[1])).sort((a, b) => b.fecha_hora.localeCompare(a.fecha_hora) || b.id_signos - a.id_signos))],
  ['POST', /^\/episodios\/(\d+)\/signos$/, ({ m, body, usuario }) => {
    requiere(usuario, 'ENFERMERO');
    episodioActivo(m[1]);
    const rangos = { presion_sistolica: [40, 300], presion_diastolica: [20, 200], frecuencia_cardiaca: [20, 250], frecuencia_respiratoria: [4, 70], temperatura: [30, 45], saturacion_oxigeno: [40, 100], glucosa_capilar: [10, 800], escala_dolor: [0, 10] };
    const malos = Object.entries(rangos).filter(([c, [min, max]]) => typeof body[c] !== 'number' || body[c] < min || body[c] > max);
    if (malos.length || body.presion_sistolica <= body.presion_diastolica) throw err('ERR-07', 'No se pudieron guardar los signos vitales. Verifique que los datos estén completos y sean válidos.', 400, malos.map(([campo]) => ({ campo, problema: 'Valor fuera de rango' })));
    const reg = { id_signos: db.signos.length + 1, id_episodio: Number(m[1]), ...body, fecha_hora: ahora(), enfermero: usuario.nombre };
    db.signos.push(reg);
    return ok(reg, 'MSG-06');
  }, 201],
  ['POST', /^\/episodios\/(\d+)\/asignacion$/, ({ m, body, usuario }) => {
    requiere(usuario, 'ENFERMERO');
    const e = episodioActivo(m[1]);
    if (db.espacios.some((x) => x.id_episodio === e.id_episodio && x.estado === 'OCUPADO')) throw err('ERR-409', 'El paciente ya tiene asignado un espacio. Libérelo antes de asignar otro.', 409);
    const esp = db.espacios.find((x) => x.id_espacio === body.id_espacio);
    if (!esp) throw err('ERR-404', 'La camilla o cubículo no existe.', 404);
    if (esp.estado !== 'DISPONIBLE') throw err('ERR-08', `No se puede asignar el espacio seleccionado porque no está disponible (estado actual: ${ETIQUETA_ESPACIO[esp.estado]}).`, 409);
    Object.assign(esp, { estado: 'OCUPADO', id_episodio: e.id_episodio, fecha_hora_asignacion: ahora() });
    return ok(vistaEpisodio(e), 'MSG-07');
  }, 201],
  ['GET', /^\/episodios\/(\d+)\/expediente$/, ({ m, usuario }) => {
    requiere(usuario, 'ENFERMERO', 'MEDICO_GENERAL', 'MEDICO_URGENCIAS');
    const e = episodio(m[1]);
    if (!e) throw err('ERR-404', 'El episodio de emergencia no existe.', 404);
    const t = db.triage[e.id_episodio];
    return ok({
      episodio: vistaEpisodio(e),
      triage: t ? { nivel: t.nivel, descripcion: NIVELES[t.nivel].descripcion, tiempo_max_min: NIVELES[t.nivel].max, fecha_hora: t.fecha_hora, enfermero: t.enfermero } : null,
      signos_vitales: db.signos.filter((s) => s.id_episodio === e.id_episodio).sort((a, b) => b.fecha_hora.localeCompare(a.fecha_hora)),
      valoraciones: db.valoraciones.filter((v) => v.id_episodio === e.id_episodio),
      estudios: db.ordenes.filter((o) => o.id_episodio === e.id_episodio),
      recursos: listarRecursos(e.id_episodio),
      egreso: db.egresos[e.id_episodio] ?? null,
    });
  }],
  ['POST', /^\/episodios\/(\d+)\/valoraciones$/, ({ m, body, usuario }) => {
    requiere(usuario, 'MEDICO_GENERAL', 'MEDICO_URGENCIAS');
    const e = episodioActivo(m[1]);
    if (e.estado === 'PENDIENTE_TRIAGE') throw err('ERR-05', 'El paciente no cuenta con una clasificación de triage registrada. Debe clasificarse antes de la valoración.', 409);
    const faltan = ['motivo_consulta', 'antecedentes', 'diagnostico_preliminar', 'indicaciones', 'evolucion'].filter((c) => obligatorio(body[c]));
    if (faltan.length) throw err('ERR-01', 'Verifique que todos los campos obligatorios estén completos.', 400, faltan.map((campo) => ({ campo, problema: 'Campo obligatorio' })));
    const reg = { id_valoracion: db.valoraciones.length + 1, id_episodio: e.id_episodio, ...body, observaciones: body.observaciones || null, fecha_hora: ahora(), medico: usuario.nombre, rol_medico: usuario.rol };
    db.valoraciones.push(reg);
    if (e.estado === 'EN_ESPERA') e.estado = 'EN_ATENCION';
    return ok(reg, 'Valoración médica registrada correctamente.');
  }, 201],
  ['GET', /^\/episodios\/(\d+)\/ordenes$/, ({ m }) => ok(db.ordenes.filter((o) => o.id_episodio === Number(m[1])).sort((a, b) => b.id_orden - a.id_orden))],
  ['POST', /^\/episodios\/(\d+)\/ordenes$/, ({ m, body, usuario }) => {
    const msg = 'No se puede generar la orden de estudio. Verifique que tenga autorización y que los datos estén completos.';
    if (!['MEDICO_GENERAL', 'MEDICO_URGENCIAS'].includes(usuario.rol)) throw err('ERR-13', msg, 403);
    episodioActivo(m[1]);
    const tipo = CATALOGOS['tipos-estudio'].find((t) => t.id_tipo_estudio === body.id_tipo_estudio);
    if (!tipo || obligatorio(body.indicacion_clinica)) throw err('ERR-13', msg, 400);
    const o = { id_orden: ++db.sig.orden, id_episodio: Number(m[1]), categoria: tipo.categoria, estudio: tipo.nombre, indicacion_clinica: body.indicacion_clinica.trim(), costo_aplicado: tipo.costo, estado: 'SOLICITADO', fecha_solicitud: ahora(), medico: usuario.nombre };
    db.ordenes.push(o);
    return ok(o, tipo.categoria === 'LABORATORIO' ? 'MSG-09' : tipo.categoria === 'ELECTROCARDIOGRAMA' ? 'MSG-11' : 'MSG-10');
  }, 201],
  ['PATCH', /^\/ordenes\/(\d+)\/estado$/, ({ m, body, usuario }) => {
    requiere(usuario, 'MEDICO_GENERAL', 'MEDICO_URGENCIAS');
    const o = db.ordenes.find((x) => x.id_orden === Number(m[1]));
    if (!o) throw err('ERR-404', 'La orden de estudio no existe.', 404);
    if (ORDEN_ESTADOS.indexOf(body.estado) !== ORDEN_ESTADOS.indexOf(o.estado) + 1) throw err('ERR-14', 'El estado seleccionado para la orden de estudio no es válido.', 409);
    o.estado = body.estado;
    return ok(o, 'MSG-12');
  }],
  ['GET', /^\/episodios\/(\d+)\/recursos$/, ({ m }) => ok(listarRecursos(Number(m[1])))],
  ['POST', /^\/episodios\/(\d+)\/(medicamentos|insumos|procedimientos)$/, ({ m, body, usuario }) => {
    requiere(usuario, 'ENFERMERO', 'MEDICO_GENERAL', 'MEDICO_URGENCIAS');
    episodioActivo(m[1]);
    const cfg = {
      medicamentos: { cat: 'medicamentos', id: 'id_medicamento', precio: 'precio_unitario', lista: db.med, codigo: 'ERR-15', msg: 'MSG-13', texto: 'No se pudo registrar el medicamento administrado. Verifique los datos del paciente y del medicamento.' },
      insumos: { cat: 'insumos', id: 'id_insumo', precio: 'precio_unitario', lista: db.ins, codigo: 'ERR-16', msg: 'MSG-14', texto: 'No se pudo registrar el insumo utilizado. Verifique la información proporcionada.' },
      procedimientos: { cat: 'procedimientos', id: 'id_procedimiento', precio: 'costo', lista: db.proc, codigo: 'ERR-17', msg: 'MSG-15', texto: 'No se pudo registrar el procedimiento realizado. Verifique la información del paciente.' },
    }[m[2]];
    const item = CATALOGOS[cfg.cat].find((c) => c[cfg.id] === body[cfg.id]);
    const cantidad = body.cantidad ?? 1;
    if (!item || !Number.isInteger(cantidad) || cantidad < 1) throw err(cfg.codigo, cfg.texto, 400);
    const reg = { id: cfg.lista.length + 1, id_episodio: Number(m[1]), nombre: item.nombre, presentacion: item.presentacion, unidad: item.unidad, dosis: body.dosis ?? null, via: body.via ?? null, cantidad, precio_aplicado: item[cfg.precio], fecha_hora: ahora(), registrado_por: usuario.nombre, rol: usuario.rol };
    cfg.lista.push(reg);
    return ok({ id_registro: reg.id, precio_aplicado: reg.precio_aplicado }, cfg.msg);
  }, 201],
  ['POST', /^\/episodios\/(\d+)\/egreso$/, ({ m, body, usuario }) => {
    if (usuario.rol !== 'MEDICO_URGENCIAS') throw err('ERR-20', 'No tiene permisos para registrar el egreso del paciente.', 403);
    const e = episodioActivo(m[1]);
    const tipos = ['ALTA_MEDICA', 'OBSERVACION', 'REFERENCIA', 'HOSPITALIZACION', 'ALTA_VOLUNTARIA'];
    if (!tipos.includes(body.tipo)) throw err('ERR-21', 'El tipo de egreso seleccionado no es válido.', 400);
    if (obligatorio(body.resumen_clinico)) throw err('ERR-01', 'Verifique que todos los campos obligatorios estén completos.', 400, [{ campo: 'resumen_clinico', problema: 'Campo obligatorio' }]);
    if (body.tipo === 'HOSPITALIZACION' && !body.dias_estancia) throw err('ERR-19', 'No se pudo calcular el cargo de hospitalización. Verifique el periodo de estancia registrado.', 400);
    if (body.receta && !['ALTA_MEDICA', 'ALTA_VOLUNTARIA', 'REFERENCIA'].includes(body.tipo)) throw err('ERR-22', 'No se puede generar la receta médica porque faltan datos obligatorios.', 400);
    if (body.receta?.some((d) => ['dosis', 'frecuencia', 'duracion', 'indicaciones'].some((c) => obligatorio(d[c])) || !d.id_medicamento)) throw err('ERR-22', 'No se puede generar la receta médica porque faltan datos obligatorios.', 400);
    const previo = db.egresos[e.id_episodio];
    if (previo && previo.tipo !== 'OBSERVACION') throw err('ERR-409', 'El episodio ya tiene un egreso registrado.', 409);
    if (previo && body.tipo === 'OBSERVACION') throw err('ERR-409', 'El paciente ya está en observación. Registre el resultado final de la atención.', 409);
    const receta = body.receta ? { id_receta: 1, fecha_emision: ahora(), medico: usuario.nombre, medicamentos: body.receta.map((d) => { const med = CATALOGOS.medicamentos.find((x) => x.id_medicamento === d.id_medicamento); return { nombre: med.nombre, presentacion: med.presentacion, ...d }; }) } : null;
    db.egresos[e.id_episodio] = { tipo: body.tipo, resumen_clinico: body.resumen_clinico, dias_estancia: body.dias_estancia ?? null, honorario_especialista: body.honorario_especialista ?? null, fecha_hora: ahora(), medico: usuario.nombre, receta };
    if (body.tipo === 'OBSERVACION') e.estado = 'EN_OBSERVACION';
    else {
      e.estado = 'EGRESADO';
      const esp = db.espacios.find((x) => x.id_episodio === e.id_episodio && x.estado === 'OCUPADO');
      if (esp) Object.assign(esp, { estado: 'EN_LIMPIEZA', id_episodio: null });
    }
    const avisos = [];
    if (receta) avisos.push('MSG-19');
    if (body.tipo === 'HOSPITALIZACION') avisos.push('MSG-17');
    return ok({ episodio: vistaEpisodio(e), egreso: db.egresos[e.id_episodio], cuenta: body.tipo === 'OBSERVACION' ? null : { estado: 'FINAL', ...calcularCargos(e.id_episodio) }, avisos }, 'MSG-18');
  }, 201],

  ['GET', /^\/lista-espera$/, () => {
    const l = listaEspera();
    return ok(l, l.en_espera.length + l.pendientes_triage.length === 0 ? 'MSG-05' : null);
  }],
  ['GET', /^\/espacios$/, () => {
    const espacios = db.espacios.map((x) => {
      const e = x.id_episodio ? episodio(x.id_episodio) : null;
      return { id_espacio: x.id_espacio, clave: x.clave, tipo: x.tipo, estado: x.estado, observaciones: x.observaciones, id_episodio: x.id_episodio, paciente: e ? vistaEpisodio(e).paciente : null, fecha_hora_asignacion: x.fecha_hora_asignacion };
    });
    const resumen = { DISPONIBLE: 0, OCUPADO: 0, EN_LIMPIEZA: 0, FUERA_DE_SERVICIO: 0 };
    espacios.forEach((x) => (resumen[x.estado] += 1));
    return ok({ resumen, espacios });
  }],
  ['PATCH', /^\/espacios\/(\d+)\/estado$/, ({ m, body, usuario }) => {
    requiere(usuario, 'ENFERMERO');
    const esp = db.espacios.find((x) => x.id_espacio === Number(m[1]));
    const nuevo = String(body.estado || '').toUpperCase();
    if (!esp) throw err('ERR-404', 'La camilla o cubículo no existe.', 404);
    if (!ETIQUETA_ESPACIO[nuevo] || nuevo === 'OCUPADO' || nuevo === esp.estado) throw err('ERR-09', 'El estado ingresado para la camilla o cubículo no es válido.', 400);
    if (esp.estado === 'OCUPADO' && nuevo === 'DISPONIBLE') throw err('ERR-10', 'No se puede marcar el espacio como disponible sin completar primero el proceso de limpieza.', 409);
    const anterior = esp.estado;
    Object.assign(esp, { estado: nuevo, id_episodio: null, observaciones: nuevo === 'DISPONIBLE' ? null : body.observaciones ?? null });
    return ok({ id_espacio: esp.id_espacio, clave: esp.clave, estado_anterior: anterior, estado: nuevo, etiqueta: ETIQUETA_ESPACIO[nuevo] }, 'MSG-08');
  }],
  ['GET', /^\/capacidad$/, () => {
    const adv = advertenciasCapacidad();
    return ok({ ...estadoCapacidad(), alertas: adv.map((a, i) => ({ id_alerta: i + 1, tipo: a.codigo === 'ERR-12' ? 'CAPACIDAD' : 'PERSONAL_INSUFICIENTE', mensaje: a.mensaje, fecha_hora: ahora() })) }, null, adv);
  }],
  ['GET', /^\/catalogos\/([\w-]+)$/, ({ m }) => {
    if (!CATALOGOS[m[1]]) throw err('ERR-404', `No existe el catálogo "${m[1]}".`, 404);
    return ok(CATALOGOS[m[1]]);
  }],
  ['GET', /^\/reportes$/, ({ query, usuario }) => {
    requiere(usuario, 'MEDICO_URGENCIAS');
    const valida = (t) => /^\d{4}-\d{2}-\d{2}$/.test(t || '') && !Number.isNaN(new Date(`${t}T00:00:00`).getTime());
    if (!valida(query?.desde) || !valida(query?.hasta) || query.desde > query.hasta) throw err('ERR-24', 'No se puede generar el reporte porque el periodo de consulta no es válido.', 400);
    return ok({ periodo: { desde: query.desde, hasta: query.hasta }, ...reportes(query.desde, query.hasta) });
  }],
  ['GET', /^\/reportes\/(\w+)$/, ({ m, query }) => ({ __blob: new Blob([`reporte;${m[1]};${query?.desde};${query?.hasta}\nDatos ficticios de demostración\n`], { type: 'text/csv' }) })],
];

// ---------------------------------------------------------------- punto de entrada
export async function mockRequest(metodo, ruta, { body, query, blob, token }) {
  await new Promise((r) => setTimeout(r, 150)); // simula la espera de la red
  const usuario = token && token.startsWith('mock-') ? USUARIOS.find((u) => u.id === Number(token.slice(5))) : null;
  if (ruta !== '/auth/login' && !usuario) throw new ApiError('ERR-401', 'Debe iniciar sesión para usar el sistema.', 401);
  for (const [met, patron, manejador] of RUTAS) {
    const m = ruta.match(patron);
    if (met === metodo && m) {
      const resultado = manejador({ m, body: body || {}, query: query || {}, usuario });
      if (resultado.__blob) return blob ? resultado.__blob : ok(null);
      return resultado;
    }
  }
  throw new ApiError('ERR-404', `No existe la ruta ${metodo} ${ruta}`, 404);
}
