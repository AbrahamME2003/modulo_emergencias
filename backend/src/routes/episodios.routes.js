// Todo lo que se registra "sobre" un episodio cuelga de /api/episodios/:id/...
// Así la URL misma dice a qué atención pertenece cada dato (RT-07).
const { Router } = require('express');
const controlador = require('../controllers/episodios.controller');
const { autenticar, permitir, permitirConError } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const esquemasEpisodio = require('../validaciones/episodios.validacion');
const esquemasEnfermeria = require('../validaciones/enfermeria.validacion');
const { ROLES, TODOS } = require('../utils/roles');

const router = Router();
router.use(autenticar);

// CU-04: el recepcionista registra el ingreso.
router.post('/', permitir(ROLES.RECEPCIONISTA), validar(esquemasEpisodio.crearEpisodio), controlador.registrarIngreso);
router.get('/:id', permitir(...TODOS), controlador.obtener);

// CU-06 / RN-03: solo el enfermero clasifica. Tiene su propio error (ERR-06).
router.post(
  '/:id/triage',
  permitirConError(
    'ERR-06',
    'No tiene permisos para registrar o modificar la clasificación de triage.',
    [ROLES.ENFERMERO]
  ),
  validar(esquemasEnfermeria.triage),
  controlador.clasificarTriage
);

// CU-08: el enfermero registra signos; cualquier rol clínico los consulta (RF-08, RF-14).
router.post(
  '/:id/signos',
  permitir(ROLES.ENFERMERO),
  validar(esquemasEnfermeria.signos, {
    codigo: 'ERR-07',
    mensaje: 'No se pudieron guardar los signos vitales. Verifique que los datos estén completos y sean válidos.',
  }),
  controlador.registrarSignos
);
router.get('/:id/signos', permitir(...TODOS), controlador.consultarSignos);

// CU-09: el enfermero asigna camilla o cubículo.
router.post('/:id/asignacion', permitir(ROLES.ENFERMERO), validar(esquemasEnfermeria.asignacion), controlador.asignarEspacio);

module.exports = router;
