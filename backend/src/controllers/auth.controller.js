// Los controladores son la "ventanilla": reciben la petición, llaman al
// servicio y responden. No tienen reglas de negocio ni SQL.
const authService = require('../services/auth.service');
const { enviarOk } = require('../utils/respuesta');

async function login(req, res) {
  const resultado = await authService.iniciarSesion(req.body.usuario, req.body.contrasena);
  enviarOk(res, resultado, 'Inicio de sesión correcto');
}

async function yo(req, res) {
  const usuario = await authService.obtenerUsuarioActual(req.usuario.id);
  enviarOk(res, usuario);
}

module.exports = { login, yo };
