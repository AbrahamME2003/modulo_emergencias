// Textos de la TABLA DE MENSAJES del documento. El backend responde con el código (MSG-01...)
// y aquí lo convertimos al texto que ve el usuario.
const MENSAJES = {
  'MSG-01': 'Paciente registrado correctamente.',
  'MSG-02': 'Datos del paciente actualizados con éxito.',
  'MSG-03': 'No se encontraron pacientes con esos datos.',
  'MSG-04': 'Clasificación de triage registrada correctamente.',
  'MSG-05': 'No hay pacientes pendientes de atención.',
  'MSG-06': 'Signos vitales guardados con éxito.',
  'MSG-07': 'Camilla o cubículo asignado correctamente.',
  'MSG-08': 'Estado del espacio actualizado a {estado}.',
  'MSG-09': 'Orden de laboratorio generada con éxito.',
  'MSG-10': 'Orden de imagenología generada con éxito.',
  'MSG-11': 'Orden de electrocardiograma generada con éxito.',
  'MSG-12': 'Estado actual de la orden: {estado}.',
  'MSG-13': 'Medicamento administrado registrado correctamente.',
  'MSG-14': 'Insumo médico registrado correctamente.',
  'MSG-15': 'Procedimiento médico registrado correctamente.',
  'MSG-16': 'Resumen de cargos del paciente: total {monto} MXN.',
  'MSG-17': 'El egreso por hospitalización generará cargos por periodo de estancia.',
  'MSG-18': 'Egreso del paciente registrado con éxito.',
  'MSG-19': 'Receta médica generada correctamente.',
  'MSG-20': 'Ingreso a emergencias registrado correctamente.',
};

export function textoMensaje(mensaje, params = {}) {
  if (!mensaje) return '';
  const base = MENSAJES[mensaje] || mensaje; // si no es un código, ya es texto
  return base.replace(/\{(\w+)\}/g, (_, k) => params[k] ?? '');
}
