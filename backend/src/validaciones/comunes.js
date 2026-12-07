// Piezas de validación que se repiten en varios módulos.
const { z } = require('zod');

// Mensaje único para "campo vacío": validar.js lo busca para decidir si el
// error es ERR-01 (falta un dato) o ERR-02 (dato con formato incorrecto).
const OBLIGATORIO = 'Campo obligatorio';

// Texto obligatorio: quita espacios al inicio y al final, y no acepta vacío.
const textoObligatorio = (maximo) =>
  z
    .string({ required_error: OBLIGATORIO, invalid_type_error: 'Debe ser texto' })
    .trim()
    .min(1, OBLIGATORIO)
    .max(maximo, `Máximo ${maximo} caracteres`);

// Texto opcional: si viene vacío se guarda como NULL.
const textoOpcional = (maximo) =>
  z
    .string({ invalid_type_error: 'Debe ser texto' })
    .trim()
    .max(maximo, `Máximo ${maximo} caracteres`)
    .nullish()
    .transform((valor) => (valor ? valor : null));

// Número entero obligatorio dentro de un rango.
const enteroObligatorio = (minimo, maximo) =>
  z
    .number({ required_error: OBLIGATORIO, invalid_type_error: 'Debe ser un número' })
    .int('Debe ser un número entero')
    .min(minimo, `El valor mínimo es ${minimo}`)
    .max(maximo, `El valor máximo es ${maximo}`);

// Id que llega en la URL, por ejemplo /api/pacientes/15
const idPositivo = z.coerce.number().int().positive();

module.exports = { z, OBLIGATORIO, textoObligatorio, textoOpcional, enteroObligatorio, idPositivo };
