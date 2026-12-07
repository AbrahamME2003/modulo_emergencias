// Reglas de los datos del paciente (RF-01, RF-03, CA-CU01-03).
const { z, OBLIGATORIO, textoObligatorio, textoOpcional, enteroObligatorio } = require('./comunes');

// CURP: 4 letras, 6 dígitos de fecha, H/M, 2 letras de estado, 3 consonantes,
// 1 letra o dígito (homoclave) y 1 dígito verificador. Total: 18 caracteres.
const REGEX_CURP = /^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/;

// Teléfono: 10 dígitos, sin espacios ni guiones.
const REGEX_TELEFONO = /^\d{10}$/;

const camposPaciente = {
  nombre: textoObligatorio(60),
  apellido_paterno: textoObligatorio(60),
  apellido_materno: textoOpcional(60),
  edad: enteroObligatorio(0, 120),
  // zod no deja mezclar required_error con errorMap, así que el errorMap
  // decide el mensaje: vacío → obligatorio; cualquier otro valor → formato.
  sexo: z.enum(['M', 'F'], {
    errorMap: (issue, ctx) => ({
      message: ctx.data === undefined ? OBLIGATORIO : 'Debe ser M (masculino) o F (femenino)',
    }),
  }),
  curp: z
    .string({ required_error: OBLIGATORIO, invalid_type_error: 'Debe ser texto' })
    .trim()
    .toUpperCase()
    .min(1, OBLIGATORIO)
    .regex(REGEX_CURP, 'La CURP no tiene un formato válido (18 caracteres)'),
  telefono_contacto: z
    .string({ required_error: OBLIGATORIO, invalid_type_error: 'Debe ser texto' })
    .trim()
    .min(1, OBLIGATORIO)
    .regex(REGEX_TELEFONO, 'El teléfono debe tener 10 dígitos'),
  familiar_responsable: textoObligatorio(100),
};

// Para registrar: todos los campos (los obligatorios deben venir).
const crearPaciente = z.object(camposPaciente);

// Para actualizar: se manda solo lo que cambia, pero al menos un campo.
const actualizarPaciente = z
  .object(camposPaciente)
  .partial()
  .refine((datos) => Object.keys(datos).length > 0, {
    message: 'Envíe al menos un dato para actualizar',
  });

module.exports = { crearPaciente, actualizarPaciente };
