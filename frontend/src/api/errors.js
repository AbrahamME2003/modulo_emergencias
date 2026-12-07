// Error que lanza el cliente cuando la API responde { ok: false, error: {...} }.
export class ApiError extends Error {
  constructor(codigo, mensaje, status = 0, detalles = null) {
    super(mensaje);
    this.codigo = codigo; // por ejemplo "ERR-01"
    this.status = status;
    this.detalles = detalles; // lista [{campo, problema}] u objeto con datos extra
  }
}
