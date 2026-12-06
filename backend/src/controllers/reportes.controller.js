// Reportes (CU-19). El periodo llega en la URL: ?desde=2026-12-01&hasta=2026-12-07
const { z } = require('zod');
const reportesService = require('../services/reportes.service');
const { aCsv, TABLA_EXPORTABLE } = require('../utils/csv');
const ErrorApp = require('../utils/ErrorApp');
const { registrarBitacora } = require('../utils/bitacora');
const { enviarOk } = require('../utils/respuesta');

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const DIAS_MAXIMOS = 366;

// Fecha real del calendario (rechaza 2026-02-30 aunque tenga el formato correcto).
const fechaValida = (texto) => {
  if (!FECHA.test(texto)) return false;
  const fecha = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === texto;
};

const esquemaPeriodo = z
  .object({
    desde: z.string({ required_error: 'Capture la fecha inicial (desde)' }).refine(fechaValida, 'Fecha inicial no válida (use AAAA-MM-DD)'),
    hasta: z.string({ required_error: 'Capture la fecha final (hasta)' }).refine(fechaValida, 'Fecha final no válida (use AAAA-MM-DD)'),
  })
  // CA-CU19-02 / RN-20 ejemplo negativo 3: "Desde" no puede ser posterior a "Hasta".
  .refine((p) => p.desde <= p.hasta, { message: 'La fecha inicial no puede ser posterior a la final', path: ['desde'] })
  // Límite para que nadie pida 50 años de datos y trabe el servidor.
  .refine(
    (p) => (new Date(p.hasta) - new Date(p.desde)) / 86400000 < DIAS_MAXIMOS,
    { message: `El periodo no puede ser mayor a ${DIAS_MAXIMOS} días`, path: ['hasta'] }
  );

// ERR-24: periodo incompleto, inválido o con fechas incorrectas.
// (Aquí se valida a mano porque los datos vienen en req.query, no en req.body.)
function leerPeriodo(req) {
  const resultado = esquemaPeriodo.safeParse({ desde: req.query.desde, hasta: req.query.hasta });
  if (!resultado.success) {
    throw new ErrorApp(
      'ERR-24',
      'No se puede generar el reporte porque el periodo de consulta no es válido.',
      400,
      resultado.error.issues.map((i) => ({ campo: i.path.join('.'), problema: i.message }))
    );
  }
  return resultado.data;
}

// RN-20 ejemplo negativo 2: si no hubo actividad, se dice explícitamente.
const SIN_INFORMACION = 'No hay información registrada en el periodo seleccionado.';

// GET /api/reportes?desde=&hasta= → los seis reportes juntos (mockup 14).
async function todos(req, res) {
  const { desde, hasta } = leerPeriodo(req);
  const reportes = await reportesService.generarTodos(desde, hasta);
  await registrarBitacora(req.usuario.id, 'GENERAR_REPORTE_GENERAL', {});

  const sinActividad = reportes.pacientes.episodios === 0;
  enviarOk(res, { periodo: { desde, hasta }, ...reportes }, sinActividad ? SIN_INFORMACION : null);
}

// GET /api/reportes/:tipo?desde=&hasta=[&formato=csv]
async function uno(req, res) {
  const { tipo } = req.params;
  if (!reportesService.TIPOS.includes(tipo)) {
    throw new ErrorApp('ERR-404', `No existe el reporte "${tipo}". Use: ${reportesService.TIPOS.join(', ')}.`, 404);
  }
  const { desde, hasta } = leerPeriodo(req);
  const reporte = await reportesService.generar(tipo, desde, hasta);
  await registrarBitacora(req.usuario.id, `GENERAR_REPORTE_${tipo.toUpperCase()}`, {});

  // Exportar (CA-CU19-09): el navegador descarga el archivo en lugar de mostrarlo.
  if (req.query.formato === 'csv') {
    const nombre = `reporte_${tipo}_${desde}_a_${hasta}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`);
    return res.send(aCsv(TABLA_EXPORTABLE[tipo](reporte)));
  }

  enviarOk(res, { periodo: { desde, hasta }, tipo, ...reporte });
}

module.exports = { todos, uno };
