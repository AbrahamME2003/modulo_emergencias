const ErrorApp = require('../utils/ErrorApp');

// Se ejecuta cuando nadie respondió: la ruta no existe.
function rutaNoEncontrada(req, res, next) {
  next(new ErrorApp('ERR-404', `No existe la ruta ${req.method} ${req.originalUrl}`, 404));
}

// Último filtro de TODAS las peticiones. Express lo reconoce como manejador de
// errores porque recibe 4 parámetros (error, req, res, next).
// ¿Por qué un solo lugar? Así ningún controlador tiene que escribir try/catch
// ni armar la respuesta de error: solo lanza el error y este archivo responde
// con el formato del contrato: { ok: false, error: { codigo, mensaje } }.
function manejoErrores(error, req, res, next) {
  // Error que lanzamos nosotros a propósito: se muestra tal cual.
  if (error instanceof ErrorApp) {
    return res.status(error.status).json({
      ok: false,
      error: { codigo: error.codigo, mensaje: error.message, detalles: error.detalles },
    });
  }

  // JSON mal escrito en el cuerpo de la petición.
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      ok: false,
      error: { codigo: 'ERR-02', mensaje: 'El cuerpo de la petición no es un JSON válido.' },
    });
  }

  // Registro duplicado en MySQL (una columna UNIQUE). Normalmente lo revisamos
  // antes en el servicio; esto es la red de seguridad por si dos personas
  // guardan lo mismo al mismo tiempo.
  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      ok: false,
      error: { codigo: 'ERR-02', mensaje: 'Ya existe un registro con esos datos.' },
    });
  }

  // Cualquier otra cosa es un error inesperado (ERR-25 del documento): se
  // registra completo en la consola, pero al usuario NO se le muestran detalles
  // internos (RNF-03, confidencialidad).
  console.error(error);
  return res.status(500).json({
    ok: false,
    error: { codigo: 'ERR-25', mensaje: 'Ocurrió un problema al guardar la información. Intente nuevamente.' },
  });
}

module.exports = { rutaNoEncontrada, manejoErrores };
