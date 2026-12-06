// Router principal: aquí se "cuelgan" las rutas de cada módulo bajo /api.
const { Router } = require('express');
const { query } = require('../config/db');
const { enviarOk } = require('../utils/respuesta');

const router = Router();

// GET /api/salud → prueba rápida de que la API y la base de datos responden.
// Sirve para INT-1 y para el manual de instalación ("si ves ok: true, ya quedó").
router.get('/salud', async (req, res) => {
  const [fila] = await query('SELECT NOW() AS hora_servidor, DATABASE() AS base_de_datos');
  enviarOk(res, { api: 'funcionando', ...fila });
});

// Módulos
router.use('/auth', require('./auth.routes'));
router.use('/pacientes', require('./pacientes.routes'));
router.use('/episodios', require('./episodios.routes'));
router.use('/ordenes', require('./ordenes.routes'));
router.use('/reportes', require('./reportes.routes'));

// Lista de espera, espacios, capacidad, alertas y catálogos.
// Va al final porque usa rutas sueltas (/lista-espera, /espacios, ...).
router.use('/', require('./area.routes'));

module.exports = router;
