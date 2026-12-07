import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { area, episodios } from '../../api/services';
import { useToast } from '../../context/ToastContext';
import { useCargar } from '../../hooks/useCargar';
import { BotonCargando, Campo, Cargando, ErrorCarga, Tarjeta } from '../../components/UI';
import { hora, moneda, fechaHora } from '../../utils/format';
import { textoMensaje } from '../../utils/mensajes';

const TIPOS = {
  medicamento: { etiqueta: 'Medicamento', catalogo: 'medicamentos', id: 'id_medicamento', nombre: (c) => `${c.nombre} · ${c.presentacion}`, unidad: 'unidad' },
  insumo: { etiqueta: 'Insumo', catalogo: 'insumos', id: 'id_insumo', nombre: (c) => `${c.nombre} (${c.unidad})`, unidad: null },
  procedimiento: { etiqueta: 'Procedimiento', catalogo: 'procedimientos', id: 'id_procedimiento', nombre: (c) => c.nombre, unidad: 'servicio' },
};

// RF-19 a RF-21: medicamentos, insumos y procedimientos realmente usados. Enfermería y médicos.
export default function Recursos() {
  const { id } = useParams();
  const { avisar } = useToast();
  const { datos, cargando, error, recargar } = useCargar(async () => {
    const [r, med, ins, proc] = await Promise.all([episodios.recursos(id), area.catalogo('medicamentos'), area.catalogo('insumos'), area.catalogo('procedimientos')]);
    return { data: { recursos: r.data, cat: { medicamento: med.data, insumo: ins.data, procedimiento: proc.data } } };
  }, [id]);
  const [form, setForm] = useState({ tipo: 'medicamento', item: '', cantidad: '1', dosis: '' });
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const ahora = new Date();

  if (cargando && !datos) return <Cargando />;
  if (error && !datos) return <ErrorCarga error={error} onReintentar={recargar} />;

  const { recursos, cat } = datos;
  const cfg = TIPOS[form.tipo];

  // Une los tres tipos en una sola tabla ordenada por hora.
  const filas = [
    ...recursos.medicamentos.map((r) => ({ ...r, tipo: 'Medicamento', cant: `${r.cantidad} ${r.cantidad === 1 ? 'unidad' : 'unidades'}` })),
    ...recursos.insumos.map((r) => ({ ...r, tipo: 'Insumo', cant: `${r.cantidad} ${r.unidad}${r.cantidad > 1 ? 's' : ''}` })),
    ...recursos.procedimientos.map((r) => ({ ...r, tipo: 'Procedimiento', cant: `${r.cantidad} ${r.cantidad === 1 ? 'servicio' : 'servicios'}` })),
  ].sort((a, b) => String(a.fecha_hora).localeCompare(String(b.fecha_hora)));
  const total = filas.reduce((s, r) => s + Number(r.importe), 0);

  const registrar = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (!form.item) e.item = 'Selecciona del catálogo.';
    const cantidad = Number(form.cantidad);
    if (!Number.isInteger(cantidad) || cantidad < 1) e.cantidad = 'Debe ser mayor que 0.';
    setErrores(e);
    if (Object.keys(e).length) return;

    const cuerpo = { [cfg.id]: Number(form.item), cantidad };
    if (form.tipo === 'medicamento' && form.dosis.trim()) cuerpo.dosis = form.dosis.trim();
    setEnviando(true);
    try {
      const r = await episodios.registrarRecurso(id, form.tipo, cuerpo);
      avisar('success', textoMensaje(r.mensaje));
      setForm({ ...form, item: '', cantidad: '1', dosis: '' });
      recargar();
    } catch (err) {
      avisar('danger', `${err.codigo}: ${err.message}`);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <form onSubmit={registrar} noValidate>
        <Tarjeta titulo="Registrar recurso utilizado" className="mb-4">
          <div className="row">
            <Campo etiqueta="Tipo *" className="col-md-3">
              <select className="form-select" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value, item: '', dosis: '' })}>
                {Object.entries(TIPOS).map(([k, t]) => <option key={k} value={k}>{t.etiqueta}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Medicamento, insumo o procedimiento *" error={errores.item} className="col-md-6">
              <select className={`form-select ${errores.item ? 'is-invalid' : ''}`} value={form.item} onChange={(e) => { setForm({ ...form, item: e.target.value }); setErrores({ ...errores, item: '' }); }}>
                <option value="">Seleccionar del catálogo</option>
                {cat[form.tipo].map((c) => <option key={c[cfg.id]} value={c[cfg.id]}>{cfg.nombre(c)}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Cantidad *" error={errores.cantidad} className="col-md-3">
              <input type="number" min="1" className={`form-control ${errores.cantidad ? 'is-invalid' : ''}`} value={form.cantidad} onChange={(e) => setForm({ ...form, cantidad: e.target.value })} />
            </Campo>
          </div>
          <div className="row align-items-end">
            <Campo etiqueta="Dosis administrada / vía · si aplica" className="col-md-6">
              <input className="form-control" maxLength={50} value={form.dosis} disabled={form.tipo !== 'medicamento'}
                placeholder={form.tipo === 'medicamento' ? 'Completar según indicación registrada' : 'No aplica'} onChange={(e) => setForm({ ...form, dosis: e.target.value })} />
            </Campo>
            <Campo etiqueta="Fecha y hora *" className="col-md-3"><input className="form-control" readOnly value={fechaHora(ahora)} title="La fecha y hora las registra el sistema" /></Campo>
            <div className="col-md-3 mb-3"><BotonCargando cargando={enviando} className="btn btn-teal w-100">Registrar consumo</BotonCargando></div>
          </div>
        </Tarjeta>
      </form>

      <Tarjeta titulo="Recursos registrados en el episodio" derecha={<small className="text-muted">Total: {moneda(total)} MXN</small>}>
        {filas.length === 0 ? <p className="text-muted mb-0">Aún no se registran recursos en este episodio.</p> : (
          <div className="table-responsive">
            <table className="table tabla align-middle mb-0">
              <thead><tr><th>Recurso</th><th>Tipo</th><th>Cantidad</th><th>Responsable / Hora</th><th className="text-end">Importe MXN</th></tr></thead>
              <tbody>
                {filas.map((r) => (
                  <tr key={`${r.tipo}-${r.id}`}>
                    <td className="fw-medium">{r.nombre}{r.dosis ? <small className="text-muted"> · {r.dosis}</small> : null}</td>
                    <td className="text-muted">{r.tipo}</td><td>{r.cant}</td>
                    <td>{r.registrado_por} · {hora(r.fecha_hora)}</td><td className="text-end">{moneda(r.importe)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>
    </>
  );
}
