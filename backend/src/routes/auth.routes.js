const { Router } = require('express');
const controlador = require('../controllers/auth.controller');
const { autenticar } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const esquemas = require('../validaciones/auth.validacion');

const router = Router();

// POST /api/auth/login  { "usuario": "ltorres", "contrasena": "..." }
// Es la única ruta (junto con /salud) que NO pide token: aquí es donde se obtiene.
router.post('/login', validar(esquemas.login), controlador.login);

// GET /api/auth/me → quién soy (el frontend lo usa al recargar la página).
router.get('/me', autenticar, controlador.yo);

module.exports = router;
