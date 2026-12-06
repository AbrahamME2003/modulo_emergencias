// Reglas del ingreso a emergencias (RF-04).
// La fecha y hora NO se piden: las pone la base de datos (RT-06), así nadie
// puede registrar un ingreso con una hora falsa.
const { z, OBLIGATORIO, textoObligatorio } = require('./comunes');

const crearEpisodio = z.object({
  id_paciente: z
    .number({ required_error: OBLIGATORIO, invalid_type_error: 'Debe ser un número' })
    .int()
    .positive('Debe ser un id válido'),
  motivo_ingreso: textoObligatorio(255),
});

module.exports = { crearEpisodio };
