// Lógica del inicio de sesión. Los "services" contienen las reglas y las
// consultas a la BD; NO saben nada de req/res. ¿Por qué separarlos de los
// controladores? Porque así la misma regla se puede reutilizar y probar sin HTTP.
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const { jwt: configJwt } = require('../config/env');
const ErrorApp = require('../utils/ErrorApp');
const { registrarBitacora } = require('../utils/bitacora');

// Mismo mensaje si el usuario no existe o si la contraseña está mal.
// ¿Por qué? Si dijéramos "ese usuario no existe", un atacante podría ir
// probando nombres hasta descubrir cuáles sí existen.
const CREDENCIALES_INVALIDAS = 'Usuario o contraseña incorrectos.';

async function buscarUsuarioConRol(condicion, parametros) {
  const filas = await query(
    `SELECT u.id_usuario, u.nombre, u.apellido_paterno, u.apellido_materno,
            u.usuario, u.correo, u.contrasena_hash, u.activo, u.disponible,
            r.nombre AS rol
       FROM usuario u
       JOIN rol r ON r.id_rol = u.id_rol
      WHERE ${condicion}
      LIMIT 1`,
    parametros
  );
  return filas[0];
}

// Lo que se le regresa al frontend: nunca el hash de la contraseña.
function datosPublicos(u) {
  return {
    id: u.id_usuario,
    nombre: [u.nombre, u.apellido_paterno, u.apellido_materno].filter(Boolean).join(' '),
    usuario: u.usuario,
    correo: u.correo,
    rol: u.rol,
  };
}

async function iniciarSesion(usuarioOCorreo, contrasena) {
  const u = await buscarUsuarioConRol('u.usuario = ? OR u.correo = ?', [usuarioOCorreo, usuarioOCorreo]);

  // bcrypt.compare cifra la contraseña escrita con la misma "sal" del hash
  // guardado y compara. La contraseña real nunca se guarda ni se descifra (RT-13).
  const contrasenaCorrecta = u ? await bcrypt.compare(contrasena, u.contrasena_hash) : false;

  if (!u || !contrasenaCorrecta) {
    throw new ErrorApp('ERR-401', CREDENCIALES_INVALIDAS, 401);
  }
  if (!u.activo) {
    throw new ErrorApp('ERR-23', 'Su cuenta está desactivada. Contacte al administrador.', 403);
  }

  const usuario = datosPublicos(u);
  const token = jwt.sign(
    { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol },
    configJwt.secreto,
    { expiresIn: configJwt.expira }
  );

  await registrarBitacora(usuario.id, 'LOGIN', { tabla: 'usuario', idRegistro: usuario.id });

  return { token, usuario };
}

// Datos actuales del usuario que tiene la sesión abierta.
async function obtenerUsuarioActual(idUsuario) {
  const u = await buscarUsuarioConRol('u.id_usuario = ?', [idUsuario]);
  if (!u || !u.activo) {
    throw new ErrorApp('ERR-401', 'La sesión ya no es válida. Inicie sesión de nuevo.', 401);
  }
  return datosPublicos(u);
}

module.exports = { iniciarSesion, obtenerUsuarioActual };
