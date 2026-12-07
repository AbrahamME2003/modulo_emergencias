// Todo lo que se registra "sobre" un episodio cuelga de /api/episodios/:id/...
// Así la URL misma dice a qué atención pertenece cada dato (RT-07).
//
// Los permisos siguen la RN-19 (acceso según rol):
//   Recepcionista       → ingreso y consulta de la cuenta
//   Enfermero           → triage, signos, espacios e insumos
//   Médico general      → valoración, estudios y recursos
//   Médico de urgencias → atención, egreso y receta
const { Router } = require('express');
const episodios = require('../controllers/episodios.controller');
const medico = require('../controllers/medico.controller');
const { autenticar, permitir, permitirConError } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const esquemasEpisodio = require('../validaciones/episodios.validacion');
const esquemasEnfermeria = require('../validaciones/enfermeria.validacion');
const esquemasMedico = require('../validaciones/medico.validacion');
const { ROLES, TODOS } = require('../utils/roles');

const { RECEPCIONISTA, ENFERMERO, MEDICO_GENERAL, MEDICO_URGENCIAS } = ROLES;
const MEDICOS = [MEDICO_GENERAL, MEDICO_URGENCIAS];
const CLINICOS = [ENFERMERO, ...MEDICOS];

const router = Router();
router.use(autenticar);

// --- Recepción -------------------------------------------------------------
// CU-04: el recepcionista registra el ingreso.
router.post('/', permitir(RECEPCIONISTA), validar(esquemasEpisodio.crearEpisodio), episodios.registrarIngreso);
router.get('/:id', permitir(...TODOS), episodios.obtener);

// CU-05 / RF-22, RF-23: resumen de cargos (recepción lo consulta; urgencias también).
router.get('/:id/cargos', permitir(RECEPCIONISTA, MEDICO_URGENCIAS), medico.resumenCargos);

// --- Enfermería ------------------------------------------------------------
// CU-06 / RN-03: solo el enfermero clasifica. Tiene su propio error (ERR-06).
router.post(
  '/:id/triage',
  permitirConError('ERR-06', 'No tiene permisos para registrar o modificar la clasificación de triage.', [ENFERMERO]),
  validar(esquemasEnfermeria.triage),
  episodios.clasificarTriage
);

// CU-08: el enfermero registra signos; el personal clínico los consulta (RF-08, RF-14).
router.post(
  '/:id/signos',
  permitir(ENFERMERO),
  validar(esquemasEnfermeria.signos, {
    codigo: 'ERR-07',
    mensaje: 'No se pudieron guardar los signos vitales. Verifique que los datos estén completos y sean válidos.',
  }),
  episodios.registrarSignos
);
router.get('/:id/signos', permitir(...CLINICOS), episodios.consultarSignos);

// CU-09: el enfermero asigna camilla o cubículo.
router.post('/:id/asignacion', permitir(ENFERMERO), validar(esquemasEnfermeria.asignacion), episodios.asignarEspacio);

// --- Atención médica -------------------------------------------------------
// CU-11 / RF-13: valoración. RF-14: expediente (recepción no lo ve: RNF-03).
router.post('/:id/valoraciones', permitir(...MEDICOS), validar(esquemasMedico.valoracion), medico.registrarValoracion);
router.get('/:id/expediente', permitir(...CLINICOS), medico.expediente);

// CU-13 a CU-15 / RN-11: solo médicos piden estudios; ERR-13 si no.
router.post(
  '/:id/ordenes',
  permitirConError(
    'ERR-13',
    'No se puede generar la orden de estudio. Verifique que tenga autorización y que los datos estén completos.',
    MEDICOS
  ),
  validar(esquemasMedico.orden, {
    codigo: 'ERR-13',
    mensaje: 'No se puede generar la orden de estudio. Verifique que tenga autorización y que los datos estén completos.',
  }),
  medico.solicitarEstudio
);
router.get('/:id/ordenes', permitir(...CLINICOS), medico.listarEstudios);

// CU-16 / RN-13: recursos consumidos. Los registra enfermería o médicos.
router.post(
  '/:id/medicamentos',
  permitir(...CLINICOS),
  validar(esquemasMedico.medicamento, {
    codigo: 'ERR-15',
    mensaje: 'No se pudo registrar el medicamento administrado. Verifique los datos del paciente y del medicamento.',
  }),
  medico.registrarRecurso('medicamento')
);
router.post(
  '/:id/insumos',
  permitir(...CLINICOS),
  validar(esquemasMedico.insumo, {
    codigo: 'ERR-16',
    mensaje: 'No se pudo registrar el insumo utilizado. Verifique la información proporcionada.',
  }),
  medico.registrarRecurso('insumo')
);
router.post(
  '/:id/procedimientos',
  permitir(...CLINICOS),
  validar(esquemasMedico.procedimiento, {
    codigo: 'ERR-17',
    mensaje: 'No se pudo registrar el procedimiento realizado. Verifique la información del paciente.',
  }),
  medico.registrarRecurso('procedimiento')
);
router.get('/:id/recursos', permitir(...CLINICOS), medico.listarRecursos);

// CU-17 a CU-19 / RN-17: el egreso solo lo registra el médico de urgencias (ERR-20).
router.post(
  '/:id/egreso',
  permitirConError('ERR-20', 'No tiene permisos para registrar el egreso del paciente.', [MEDICO_URGENCIAS]),
  validar(esquemasMedico.egreso, {
    porCampo: {
      tipo: { codigo: 'ERR-21', mensaje: 'El tipo de egreso seleccionado no es válido.' },
      dias_estancia: {
        codigo: 'ERR-19',
        mensaje: 'No se pudo calcular el cargo de hospitalización. Verifique el periodo de estancia registrado.',
      },
      receta: { codigo: 'ERR-22', mensaje: 'No se puede generar la receta médica porque faltan datos obligatorios.' },
    },
  }),
  medico.registrarEgreso
);

module.exports = router;
