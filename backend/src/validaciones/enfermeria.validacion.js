// Reglas de triage, signos vitales y espacios.
const { z, OBLIGATORIO, textoOpcional } = require('./comunes');

// --- Triage (RF-05, RN-01) ---------------------------------------------------
// Solo los 5 colores del catálogo nivel_triage. "Morado" → ERR-02.
const NIVELES = ['ROJO', 'NARANJA', 'AMARILLO', 'VERDE', 'AZUL'];

const triage = z.object({
  nivel: z
    .string({ required_error: OBLIGATORIO, invalid_type_error: 'Debe ser texto' })
    .trim()
    .toUpperCase()
    .min(1, OBLIGATORIO)
    .refine((valor) => NIVELES.includes(valor), {
      message: `Nivel no válido. Use: ${NIVELES.join(', ')}`,
    }),
});

// --- Signos vitales (RF-07, ERR-07) ------------------------------------------
// Rangos amplios: dejan pasar valores graves (que en urgencias sí ocurren) pero
// frenan errores de captura, como una temperatura de 365 por olvidar el punto.
const medida = (nombre, minimo, maximo, entero = true) => {
  let esquema = z.number({
    required_error: OBLIGATORIO,
    invalid_type_error: `${nombre} debe ser un número`,
  });
  if (entero) esquema = esquema.int(`${nombre} debe ser un número entero`);
  return esquema
    .min(minimo, `${nombre}: el valor mínimo aceptado es ${minimo}`)
    .max(maximo, `${nombre}: el valor máximo aceptado es ${maximo}`);
};

const signos = z
  .object({
    presion_sistolica: medida('Presión sistólica', 40, 300),
    presion_diastolica: medida('Presión diastólica', 20, 200),
    frecuencia_cardiaca: medida('Frecuencia cardiaca', 20, 250),
    frecuencia_respiratoria: medida('Frecuencia respiratoria', 4, 70),
    temperatura: medida('Temperatura', 30, 45, false),
    saturacion_oxigeno: medida('Saturación de oxígeno', 40, 100),
    glucosa_capilar: medida('Glucosa capilar', 10, 800),
    escala_dolor: medida('Escala de dolor', 0, 10),
  })
  // Regla entre dos campos: la sistólica siempre es mayor que la diastólica.
  .refine((s) => s.presion_sistolica > s.presion_diastolica, {
    message: 'La presión sistólica debe ser mayor que la diastólica',
    path: ['presion_sistolica'],
  });

// --- Espacios (RF-11, RF-12, RN-04) ------------------------------------------
const asignacion = z.object({
  id_espacio: z
    .number({ required_error: OBLIGATORIO, invalid_type_error: 'Debe ser un número' })
    .int()
    .positive('Debe ser un id válido'),
});

// Solo los 4 estados de RN-04. Cualquier otro ("Reservada") → ERR-09.
const ESTADOS_ESPACIO = ['DISPONIBLE', 'OCUPADO', 'EN_LIMPIEZA', 'FUERA_DE_SERVICIO'];

const cambioEstadoEspacio = z.object({
  estado: z
    .string({ required_error: OBLIGATORIO, invalid_type_error: 'Debe ser texto' })
    .trim()
    .toUpperCase()
    .refine((valor) => ESTADOS_ESPACIO.includes(valor), {
      message: `Estado no válido. Use: ${ESTADOS_ESPACIO.join(', ')}`,
    }),
  observaciones: textoOpcional(255),
});

module.exports = { triage, signos, asignacion, cambioEstadoEspacio };
