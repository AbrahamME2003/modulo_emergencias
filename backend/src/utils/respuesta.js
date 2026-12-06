// Todas las respuestas exitosas salen con el mismo formato del contrato de API:
//   { "ok": true, "data": ..., "mensaje": "MSG-01" }
// ¿Por qué? El frontend escribe UNA sola función para leer respuestas,
// y los códigos MSG-xx son los mismos del documento del proyecto.
//
// "advertencias" (opcional): avisos que NO impiden la operación, como ERR-11 y
// ERR-12 (capacidad y personal). La operación se guarda, pero el frontend debe
// mostrarlos en amarillo. Solo aparece en la respuesta cuando hay alguno.
function enviarOk(res, data = null, mensaje = null, status = 200, advertencias = []) {
  const cuerpo = { ok: true, data, mensaje };
  if (advertencias.length > 0) {
    cuerpo.advertencias = advertencias;
  }
  return res.status(status).json(cuerpo);
}

module.exports = { enviarOk };
