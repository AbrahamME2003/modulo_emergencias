// Cada ruta se lee de izquierda a derecha, como una fila de porteros:
//   método + URL → autenticar → permitir(rol) → validar(datos) → controlador
const { Router } = require('express');
const controlador = require('../controllers/pacientes.controller');
const { autenticar, permitir } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const esquemas = require('../validaciones/pacientes.validacion');
const { ROLES, TODOS } = require('../utils/roles');

const router = Router();

// Todas las rutas de pacientes requieren sesión iniciada.
router.use(autenticar);

// Consultar: cualquier rol del área, porque enfermería y médicos también
// necesitan identificar al paciente. Registrar y actualizar: solo recepción
// (CU-01 y CU-03 tienen como actor al Recepcionista).
router.get('/', permitir(...TODOS), controlador.buscar);
router.get('/:id', permitir(...TODOS), controlador.obtener);
router.post('/', permitir(ROLES.RECEPCIONISTA), validar(esquemas.crearPaciente), controlador.registrar);
router.put('/:id', permitir(ROLES.RECEPCIONISTA), validar(esquemas.actualizarPaciente), controlador.actualizar);

module.exports = router;
