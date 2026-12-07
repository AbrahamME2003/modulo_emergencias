const { z, textoObligatorio } = require('./comunes');

// El mockup 01 permite entrar con "Usuario o correo institucional".
const login = z.object({
  usuario: textoObligatorio(100),
  contrasena: z.string({ required_error: 'Campo obligatorio' }).min(1, 'Campo obligatorio'),
});

module.exports = { login };
