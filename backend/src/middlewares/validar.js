// Valida el cuerpo de la petición (req.body) con un esquema de zod ANTES de
// llegar al controlador (RNF-14, RT-08).
//
// ¿Por qué validar en el servidor si el frontend ya valida? Porque cualquiera
// puede saltarse el frontend y mandar datos directo a la API (con Postman, por
// ejemplo). El frontend valida para la comodidad del usuario; el backend valida
// para proteger la base de datos.
//
// Por defecto traduce los errores a los códigos generales del documento:
//   ERR-01 → falta un campo obligatorio
//   ERR-02 → el dato tiene un formato o valor incorrecto
//
// Opciones para usar los códigos propios de cada módulo:
//   { codigo, mensaje }   → cualquier error del esquema usa ese código.
//       validar(esquema, { codigo: 'ERR-07', mensaje: 'No se pudieron guardar los signos…' })
//   { porCampo: { campo: { codigo, mensaje } } } → el código depende del campo con error.
//       validar(esquema, { porCampo: { tipo: { codigo: 'ERR-21', mensaje: '…' } } })
//     Se revisan en el orden en que se escriben; el primero que tenga error gana.
const ErrorApp = require('../utils/ErrorApp');
const { OBLIGATORIO } = require('../validaciones/comunes');

function validar(esquema, opciones = {}) {
  return (req, res, next) => {
    const resultado = esquema.safeParse(req.body ?? {});

    if (!resultado.success) {
      const issues = resultado.error.issues;
      const campos = issues.map((issue) => ({
        campo: issue.path.join('.') || null,
        problema: issue.message,
      }));

      if (opciones.porCampo) {
        for (const [campo, error] of Object.entries(opciones.porCampo)) {
          if (issues.some((i) => i.path[0] === campo)) {
            throw new ErrorApp(error.codigo, error.mensaje, 400, campos);
          }
        }
      }

      if (opciones.codigo) {
        throw new ErrorApp(opciones.codigo, opciones.mensaje, 400, campos);
      }

      const faltaObligatorio = issues.some((i) => i.message === OBLIGATORIO);
      if (faltaObligatorio) {
        throw new ErrorApp('ERR-01', 'Verifique que todos los campos obligatorios estén completos.', 400, campos);
      }
      throw new ErrorApp('ERR-02', 'Los datos ingresados no son válidos. Verifique la información.', 400, campos);
    }

    // zod devuelve los datos ya limpios: sin espacios extra, CURP en mayúsculas
    // y SIN campos que no estén en el esquema (si alguien manda "id_paciente"
    // o "fecha_registro" de más, se descartan aquí).
    req.body = resultado.data;
    next();
  };
}

module.exports = { validar };
