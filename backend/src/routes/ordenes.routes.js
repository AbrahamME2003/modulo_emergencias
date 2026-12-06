// Órdenes de estudio vistas por su propio id (para seguirlas o cambiar su estado).
const { Router } = require('express');
const medico = require('../controllers/medico.controller');
const { autenticar, permitir } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const esquemas = require('../validaciones/medico.validacion');
const { ROLES } = require('../utils/roles');

const router = Router();
router.use(autenticar);

// RN-11 ejemplo negativo 1: el enfermero solo puede CONSULTAR el estado.
router.get('/:id', permitir(ROLES.ENFERMERO, ROLES.MEDICO_GENERAL, ROLES.MEDICO_URGENCIAS), medico.obtenerOrden);

// RF-18 / RN-12: cambiar el estado; ERR-14 si el estado no es válido.
router.patch(
  '/:id/estado',
  permitir(ROLES.MEDICO_GENERAL, ROLES.MEDICO_URGENCIAS),
  validar(esquemas.estadoOrden, {
    codigo: 'ERR-14',
    mensaje: 'El estado seleccionado para la orden de estudio no es válido.',
  }),
  medico.cambiarEstadoOrden
);

module.exports = router;
