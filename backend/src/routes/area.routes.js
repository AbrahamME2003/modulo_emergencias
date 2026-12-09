const { Router } = require('express');
const controlador = require('../controllers/area.controller');
const { autenticar, permitir } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const esquemas = require('../validaciones/enfermeria.validacion');
const { ROLES, TODOS } = require('../utils/roles');

const router = Router();

// Aquí "autenticar" va en cada ruta y NO con router.use(autenticar): este
// router se monta en "/", y con router.use cualquier ruta inexistente
// respondería "Debe iniciar sesión" en lugar de 404.

// CU-07: lista de espera. La ven enfermería y médicos (son quienes llaman al
// siguiente paciente); recepción no la necesita.
router.get(
  '/lista-espera',
  autenticar,
  permitir(ROLES.ENFERMERO, ROLES.MEDICO_GENERAL, ROLES.MEDICO_URGENCIAS),
  controlador.listaEspera
);

// CU-09 / CU-10: espacios. Consultar: todos. Cambiar estado: enfermero (RF-12).
router.get('/espacios', autenticar, permitir(...TODOS), controlador.listarEspacios);
router.patch(
  '/espacios/:id/estado',
  autenticar,
  permitir(ROLES.ENFERMERO),
  validar(esquemas.cambioEstadoEspacio, {
    codigo: 'ERR-09',
    mensaje: 'El estado ingresado para la camilla o cubículo no es válido.',
  }),
  controlador.cambiarEstadoEspacio
);

// CU-20: capacidad y alertas (RF-28 a RF-30).
router.get('/capacidad', autenticar, permitir(...TODOS), controlador.capacidad);
// Alertas: solo personal clínico. Recepción recibe ERR-23 (DEF-CP-TR-01-001);
// los avisos ERR-11 / ERR-12 le llegan dentro de la respuesta del ingreso.
router.get(
  '/alertas',
  autenticar,
  permitir(ROLES.ENFERMERO, ROLES.MEDICO_GENERAL, ROLES.MEDICO_URGENCIAS),
  controlador.alertas
);

// Catálogos para los <select> del frontend.
router.get('/catalogos/:nombre', autenticar, permitir(...TODOS), controlador.catalogo);

module.exports = router;
