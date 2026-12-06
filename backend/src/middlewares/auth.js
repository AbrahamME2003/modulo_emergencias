// Dos "porteros" que se ponen antes de las rutas protegidas:
//
//   autenticar        → ¿quién eres? Revisa que traigas un token válido (RT-04).
//   permitir(...roles) → ¿te toca hacer esto? Revisa tu rol (RT-05, RNF-05).
//
// Ejemplo en una ruta:
//   router.post('/', autenticar, permitir(ROLES.RECEPCIONISTA), controlador.crear);
//
// ¿Cómo funciona el token (JWT)? Al hacer login, el servidor firma un texto con
// el id, nombre y rol del usuario usando JWT_SECRETO. El frontend lo guarda y lo
// manda en cada petición en el encabezado:  Authorization: Bearer <token>
// Si alguien modifica el token (por ejemplo, para cambiarse el rol), la firma
// ya no coincide y jwt.verify lo rechaza. Por eso el secreto nunca se sube a Git.
const jwt = require('jsonwebtoken');
const { jwt: configJwt } = require('../config/env');
const ErrorApp = require('../utils/ErrorApp');

function autenticar(req, res, next) {
  const encabezado = req.headers.authorization || '';
  const [tipo, token] = encabezado.split(' ');

  if (tipo !== 'Bearer' || !token) {
    throw new ErrorApp('ERR-401', 'Debe iniciar sesión para usar el sistema.', 401);
  }

  try {
    const datos = jwt.verify(token, configJwt.secreto);
    // A partir de aquí, cualquier controlador sabe quién hace la petición.
    req.usuario = { id: datos.id, nombre: datos.nombre, rol: datos.rol };
    next();
  } catch {
    throw new ErrorApp('ERR-401', 'La sesión expiró o no es válida. Inicie sesión de nuevo.', 401);
  }
}

function permitir(...rolesPermitidos) {
  return (req, res, next) => {
    if (!rolesPermitidos.includes(req.usuario.rol)) {
      // ERR-23 del documento: acceso a una función sin permisos.
      throw new ErrorApp('ERR-23', 'No tiene autorización para acceder a esta función del sistema.', 403);
    }
    next();
  };
}

module.exports = { autenticar, permitir };
