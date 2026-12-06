// Reglas de la atención médica: valoración, estudios, recursos y egreso.
const { z, OBLIGATORIO, textoObligatorio, textoOpcional } = require('./comunes');

const idObligatorio = z
  .number({ required_error: OBLIGATORIO, invalid_type_error: 'Debe ser un número' })
  .int()
  .positive('Debe ser un id válido');

// RN-13: la cantidad debe ser mayor que 0 ("un insumo con cantidad 0 se rechaza").
const cantidad = z
  .number({ required_error: OBLIGATORIO, invalid_type_error: 'Debe ser un número' })
  .int('Debe ser un número entero')
  .min(1, 'La cantidad debe ser mayor que 0')
  .max(1000, 'Cantidad demasiado alta');

// Texto en mayúsculas que debe estar en una lista cerrada.
const opcionDe = (opciones) =>
  z
    .string({ required_error: OBLIGATORIO, invalid_type_error: 'Debe ser texto' })
    .trim()
    .toUpperCase()
    .min(1, OBLIGATORIO)
    .refine((valor) => opciones.includes(valor), {
      message: `Valor no válido. Use: ${opciones.join(', ')}`,
    });

// --- Valoración médica (RF-13) -----------------------------------------------
// Los campos con * en el mockup 09 son obligatorios; observaciones es opcional.
const valoracion = z.object({
  motivo_consulta: textoObligatorio(255),
  antecedentes: textoObligatorio(5000),
  diagnostico_preliminar: textoObligatorio(255),
  indicaciones: textoObligatorio(5000),
  evolucion: textoObligatorio(5000),
  observaciones: textoOpcional(5000),
});

// --- Órdenes de estudio (RF-15 a RF-18, RN-11, RN-12) -----------------------
const orden = z.object({
  id_tipo_estudio: idObligatorio,
  indicacion_clinica: textoObligatorio(255),
});

const ESTADOS_ORDEN = ['SOLICITADO', 'EN_PROCESO', 'CAPTURADO', 'VALIDADO'];
const estadoOrden = z.object({ estado: opcionDe(ESTADOS_ORDEN) });

// --- Recursos consumidos (RF-19 a RF-21, RN-13) ------------------------------
const medicamento = z.object({
  id_medicamento: idObligatorio,
  cantidad,
  dosis: textoOpcional(50),
  via: textoOpcional(50),
});

const insumo = z.object({
  id_insumo: idObligatorio,
  cantidad,
});

const procedimiento = z.object({
  id_procedimiento: idObligatorio,
  cantidad: cantidad.optional().default(1),
  observaciones: textoOpcional(255),
});

// --- Egreso y receta (RF-25 a RF-27, RN-15 a RN-18, RN-21) -------------------
const TIPOS_EGRESO = ['ALTA_MEDICA', 'OBSERVACION', 'REFERENCIA', 'HOSPITALIZACION', 'ALTA_VOLUNTARIA'];

// Tipos de egreso con los que SÍ se puede emitir receta (RN-18 ejemplo 3:
// en hospitalización no corresponde; en observación el paciente sigue aquí).
const EGRESOS_CON_RECETA = ['ALTA_MEDICA', 'ALTA_VOLUNTARIA', 'REFERENCIA'];

// RN-18: cada medicamento de la receta lleva dosis, frecuencia, duración e
// indicaciones. El médico y la fecha de emisión los pone el sistema.
const detalleReceta = z.object({
  id_medicamento: idObligatorio,
  dosis: textoObligatorio(50),
  frecuencia: textoObligatorio(50),
  duracion: textoObligatorio(50),
  indicaciones: textoObligatorio(255),
});

const egreso = z
  .object({
    tipo: opcionDe(TIPOS_EGRESO),
    resumen_clinico: textoObligatorio(1000),
    // RN-15: obligatorio solo en hospitalización (se revisa abajo).
    dias_estancia: z
      .number({ invalid_type_error: 'Debe ser un número' })
      .int('Debe ser un número entero')
      .min(1, 'Los días de estancia deben ser al menos 1')
      .max(365, 'Días de estancia demasiado altos')
      .nullish(),
    // RN-21: honorario de especialista entre $1,200 y $2,000 (opcional).
    honorario_especialista: z
      .number({ invalid_type_error: 'Debe ser un número' })
      .min(1200, 'El honorario de especialista debe estar entre $1,200 y $2,000')
      .max(2000, 'El honorario de especialista debe estar entre $1,200 y $2,000')
      .nullish(),
    receta: z.array(detalleReceta).min(1, 'La receta debe tener al menos un medicamento').nullish(),
  })
  // Reglas que dependen de otro campo: zod las revisa con superRefine.
  .superRefine((datos, ctx) => {
    if (datos.tipo === 'HOSPITALIZACION' && !datos.dias_estancia) {
      ctx.addIssue({
        code: 'custom',
        path: ['dias_estancia'],
        message: 'Los días de estancia son obligatorios en un egreso por hospitalización',
      });
    }
    if (datos.receta && !EGRESOS_CON_RECETA.includes(datos.tipo)) {
      ctx.addIssue({
        code: 'custom',
        path: ['receta'],
        message: `No corresponde emitir receta en un egreso por ${datos.tipo}`,
      });
    }
  });

module.exports = {
  valoracion,
  orden,
  estadoOrden,
  ESTADOS_ORDEN,
  medicamento,
  insumo,
  procedimiento,
  egreso,
};
