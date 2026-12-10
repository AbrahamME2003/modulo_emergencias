// Cada ruta se lee de izquierda a derecha, como una fila de porteros:
//   método + URL → autenticar → permitir(rol) → validar(datos) → controlador
const { Router } = require('express');
const controlador = require('../controllers/pacientes.controller');
const { autenticar, permitir } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const esquemas = require('../validaciones/pacientes.validacion');
const { ROLES } = require('../utils/roles');

const router = Router();

// Todas las rutas de pacientes requieren sesión iniciada.
router.use(autenticar);

// Consultar: recepción y médicos. El enfermero NO busca en el padrón de
// pacientes (DEF-CP-TR-02-001): ve los datos que necesita para el triage a
// través de la lista de espera y del episodio. Registrar y actualizar: solo
// recepción (CU-01 y CU-03 tienen como actor al Recepcionista).
const CONSULTAN = [ROLES.RECEPCIONISTA, ROLES.MEDICO_GENERAL, ROLES.MEDICO_URGENCIAS];

router.get('/', permitir(...CONSULTAN), controlador.buscar);
router.get('/:id', permitir(...CONSULTAN), controlador.obtener);
router.get('/:id/episodios', permitir(ROLES.RECEPCIONISTA, ROLES.MEDICO_URGENCIAS), controlador.episodios);
router.post('/', permitir(ROLES.RECEPCIONISTA), validar(esquemas.crearPaciente), controlador.registrar);
router.put('/:id', permitir(ROLES.RECEPCIONISTA), validar(esquemas.actualizarPaciente), controlador.actualizar);

module.exports = router;
