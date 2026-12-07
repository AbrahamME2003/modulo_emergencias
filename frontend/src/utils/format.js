// Funciones pequeñas para mostrar datos con el formato de las pantallas.
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const dos = (n) => String(n).padStart(2, '0');

export const idPaciente = (n) => `PAC-${String(n).padStart(5, '0')}`;
export const idEpisodio = (n) => `EP-${String(n).padStart(5, '0')}`;
export const idOrden = (n) => `ORD-${String(n).padStart(4, '0')}`;

// El backend manda fechas como "2026-11-20 09:12:00" (hora local, sin zona).
export function aFecha(valor) {
  if (!valor) return null;
  if (valor instanceof Date) return valor;
  return new Date(String(valor).replace(' ', 'T'));
}
export function hora(v) {
  const f = aFecha(v);
  return f ? `${dos(f.getHours())}:${dos(f.getMinutes())}` : '—';
}
export function fechaLarga(v) {
  const f = aFecha(v);
  return f ? `${f.getDate()} ${MESES[f.getMonth()]} ${f.getFullYear()}` : '—';
}
export const fechaHora = (v) => `${fechaLarga(v)} · ${hora(v)} h`;
export function fechaCorta(v) {
  const f = aFecha(v);
  if (!f) return '—';
  if (f.toDateString() === new Date().toDateString()) return `Hoy, ${hora(f)}`;
  return fechaLarga(f);
}
// "2026-11-20" (para <input type="date"> y para la API)
export const aISO = (f) => `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;
export function fechaISOCorta(iso) {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MESES[m - 1]}`;
}

export const moneda = (n) => Number(n || 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });

export const enmascararCurp = (curp = '') =>
  curp.length >= 4 ? `${curp.slice(0, 2)}${'•'.repeat(curp.length - 4)}${curp.slice(-2)}` : curp;

export const nombreCompleto = (p) => [p.nombre, p.apellido_paterno, p.apellido_materno].filter(Boolean).join(' ');

export const ROLES = {
  RECEPCIONISTA: 'Recepcionista',
  ENFERMERO: 'Enfermero',
  MEDICO_GENERAL: 'Médico General',
  MEDICO_URGENCIAS: 'Médico de Urgencias',
};

// Niveles de triage: color de la API → etiqueta y clase CSS (RNF-11: se distinguen claramente).
export const NIVELES = {
  ROJO: { etiqueta: 'Rojo · Crítico', corto: 'Rojo', referencia: 'Inmediato', clase: 'rojo', color: '#b3123a' },
  NARANJA: { etiqueta: 'Naranja · Muy urgente', corto: 'Naranja', referencia: '0–15 min', clase: 'naranja', color: '#c2570c' },
  AMARILLO: { etiqueta: 'Amarillo · Urgente', corto: 'Amarillo', referencia: '15–30 min', clase: 'amarillo', color: '#b59f00' },
  VERDE: { etiqueta: 'Verde · Menor urgencia', corto: 'Verde', referencia: '30–60 min', clase: 'verde', color: '#2e9e5b' },
  AZUL: { etiqueta: 'Azul · No urgente', corto: 'Azul', referencia: 'Diferido', clase: 'azul', color: '#5558c8' },
};
export const ORDEN_NIVELES = ['ROJO', 'NARANJA', 'AMARILLO', 'VERDE', 'AZUL'];

export const ESTADOS_ESPACIO = {
  DISPONIBLE: { etiqueta: 'Disponible', clase: 'verde' },
  OCUPADO: { etiqueta: 'Ocupado', clase: 'azul' },
  EN_LIMPIEZA: { etiqueta: 'En limpieza', clase: 'amarillo' },
  FUERA_DE_SERVICIO: { etiqueta: 'Fuera de servicio', clase: 'gris' },
};

export const ESTADOS_ORDEN = {
  SOLICITADO: { etiqueta: 'Solicitado', clase: 'gris' },
  EN_PROCESO: { etiqueta: 'En proceso', clase: 'azul' },
  CAPTURADO: { etiqueta: 'Capturado', clase: 'amarillo' },
  VALIDADO: { etiqueta: 'Validado', clase: 'verde' },
};
export const SIGUIENTE_ESTADO_ORDEN = { SOLICITADO: 'EN_PROCESO', EN_PROCESO: 'CAPTURADO', CAPTURADO: 'VALIDADO' };

export const TIPOS_EGRESO = {
  ALTA_MEDICA: 'Alta médica',
  OBSERVACION: 'Observación',
  REFERENCIA: 'Referencia',
  HOSPITALIZACION: 'Hospitalización',
  ALTA_VOLUNTARIA: 'Alta voluntaria',
};

export const ESTADOS_EPISODIO = {
  PENDIENTE_TRIAGE: 'Pendiente de triage',
  EN_ESPERA: 'En espera',
  EN_ATENCION: 'En atención',
  EN_OBSERVACION: 'En observación',
  EGRESADO: 'Egresado',
};
