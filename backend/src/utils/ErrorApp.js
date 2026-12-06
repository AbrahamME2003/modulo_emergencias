// Error "controlado": uno que nosotros esperamos y queremos mostrar al usuario
// con su código del documento (ERR-01, ERR-07, ...).
//
// Ejemplo de uso en un servicio:
//   throw new ErrorApp('ERR-03', 'El paciente no existe en el sistema', 404);
//
// "detalles" es opcional: por ejemplo, la lista de campos con error, para que el
// frontend marque en rojo cada campo del formulario.
//
// Status HTTP que usamos:
//   400 datos inválidos · 401 no ha iniciado sesión · 403 su rol no tiene permiso
//   404 no existe · 409 choca con algo que ya existe · 500 error inesperado
class ErrorApp extends Error {
  constructor(codigo, mensaje, status = 400, detalles = undefined) {
    super(mensaje);
    this.codigo = codigo;
    this.status = status;
    this.detalles = detalles;
  }
}

module.exports = ErrorApp;
