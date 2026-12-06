const { Router } = require('express');
const controlador = require('../controllers/episodios.controller');
const { autenticar, permitir } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const esquemas = require('../validaciones/episodios.validacion');
const { ROLES, TODOS } = require('../utils/roles');

const router = Router();
router.use(autenticar);

// CU-04: el recepcionista registra el ingreso.
router.post('/', permitir(ROLES.RECEPCIONISTA), validar(esquemas.crearEpisodio), controlador.registrarIngreso);
router.get('/:id', permitir(...TODOS), controlador.obtener);

// En la siguiente etapa se agregan aquí, por ejemplo:
//   router.post('/:id/triage', permitir(ROLES.ENFERMERO), ...)
//   router.post('/:id/signos', permitir(ROLES.ENFERMERO), ...)

module.exports = router;
