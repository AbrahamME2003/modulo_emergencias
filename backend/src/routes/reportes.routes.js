// CU-19: reportes. Solo el médico de urgencias (RN-19: "el médico general
// intenta generar reportes; el sistema le niega el acceso" → ERR-23).
const { Router } = require('express');
const controlador = require('../controllers/reportes.controller');
const { autenticar, permitir } = require('../middlewares/auth');
const { ROLES } = require('../utils/roles');

const router = Router();
router.use(autenticar, permitir(ROLES.MEDICO_URGENCIAS));

router.get('/', controlador.todos);
router.get('/:tipo', controlador.uno);

module.exports = router;
