// Menú lateral por rol (RNF-05: cada usuario ve solo las funciones de su rol).
const ITEMS = {
  pacientes: { ruta: '/pacientes', texto: 'Pacientes', patron: /^\/pacientes/ },
  cargos: { ruta: '/cargos', texto: 'Resumen de cargos', patron: /^\/cargos/ },
  prioridad: { ruta: '/prioridad', texto: 'Prioridad de atención', patron: /^\/prioridad/ },
  triage: { ruta: '/triage', texto: 'Triage y signos vitales', patron: /^\/triage|^\/episodios\/\d+\/triage/ },
  espacios: { ruta: '/espacios', texto: 'Camillas y cubículos', patron: /^\/espacios/ },
  atencion: { ruta: '/atencion', texto: 'Atención médica', patron: /^\/atencion|^\/episodios\/\d+\/valoracion/ },
  estudios: { ruta: '/estudios', texto: 'Estudios', patron: /^\/estudios|^\/episodios\/\d+\/estudios/ },
  recursos: { ruta: '/recursos', texto: 'Recursos utilizados', patron: /^\/recursos|^\/episodios\/\d+\/recursos/ },
  egreso: { ruta: '/egreso', texto: 'Egreso y receta', patron: /^\/egreso|^\/episodios\/\d+\/egreso/ },
  reportes: { ruta: '/reportes', texto: 'Reportes', patron: /^\/reportes/ },
};

export const MENU = {
  RECEPCIONISTA: [ITEMS.pacientes, ITEMS.cargos],
  ENFERMERO: [ITEMS.prioridad, ITEMS.triage, ITEMS.espacios, ITEMS.recursos, ITEMS.estudios],
  MEDICO_GENERAL: [ITEMS.atencion, ITEMS.estudios, ITEMS.recursos],
  MEDICO_URGENCIAS: [ITEMS.atencion, ITEMS.estudios, ITEMS.recursos, ITEMS.egreso, ITEMS.reportes],
};

export const INICIO = {
  RECEPCIONISTA: '/pacientes',
  ENFERMERO: '/prioridad',
  MEDICO_GENERAL: '/atencion',
  MEDICO_URGENCIAS: '/atencion',
};

const SEGMENTOS = {
  pacientes: 'Pacientes', cargos: 'Resumen de cargos', prioridad: 'Prioridad de atención', triage: 'Triage y signos vitales',
  espacios: 'Camillas y cubículos', atencion: 'Atención médica', estudios: 'Estudios', recursos: 'Recursos utilizados',
  egreso: 'Egreso y receta', reportes: 'Reportes',
};

// Migas de pan de la barra superior: "Emergencias / Pacientes / Actualizar".
export function migas(pathname) {
  const p = pathname.split('/').filter(Boolean);
  const resultado = ['Emergencias'];
  if (p[0] === 'episodios' && p[2]) resultado.push(SEGMENTOS[p[2] === 'valoracion' ? 'atencion' : p[2]] || '');
  else if (p[0]) resultado.push(SEGMENTOS[p[0]] || '');
  if (p[0] === 'pacientes' && p[2] === 'editar') resultado.push('Actualizar');
  return resultado.filter(Boolean);
}
