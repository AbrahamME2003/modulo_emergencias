// Todas las respuestas exitosas salen con el mismo formato del contrato de API:
//   { "ok": true, "data": ..., "mensaje": "MSG-01" }
// ¿Por qué? El frontend escribe UNA sola función para leer respuestas,
// y los códigos MSG-xx son los mismos del documento del proyecto.
function enviarOk(res, data = null, mensaje = null, status = 200) {
  return res.status(status).json({ ok: true, data, mensaje });
}

module.exports = { enviarOk };
