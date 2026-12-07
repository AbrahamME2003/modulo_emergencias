// Nombres de los roles tal como están en la tabla "rol" de la base de datos.
// ¿Por qué constantes? Si escribimos 'RECEPCIONSTA' (con un error de dedo) en una
// ruta, nadie se daría cuenta hasta probarla. Con ROLES.RECEPCIONISTA, el editor
// lo autocompleta y un error de nombre truena de inmediato.
const ROLES = Object.freeze({
  RECEPCIONISTA: 'RECEPCIONISTA',
  ENFERMERO: 'ENFERMERO',
  MEDICO_GENERAL: 'MEDICO_GENERAL',
  MEDICO_URGENCIAS: 'MEDICO_URGENCIAS',
});

const TODOS = Object.values(ROLES);

module.exports = { ROLES, TODOS };
