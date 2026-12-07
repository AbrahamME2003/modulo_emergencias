import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { area, episodios, ordenes } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useCargar } from '../../hooks/useCargar';
import { BotonCargando, Campo, Cargando, ErrorCarga, Etiqueta, Tarjeta } from '../../components/UI';
import { ESTADOS_ORDEN, SIGUIENTE_ESTADO_ORDEN, hora, idOrden, moneda } from '../../utils/format';
import { textoMensaje } from '../../utils/mensajes';

// El diseño agrupa los estudios en tres tipos: Laboratorio / Imagen / ECG.
const GRUPOS = {
  LABORATORIO: { etiqueta: 'Laboratorio', categorias: ['LABORATORIO'] },
  IMAGEN: { etiqueta: 'Imagen', categorias: ['RADIOGRAFIA', 'ULTRASONIDO', 'TOMOGRAFIA'] },
  ECG: { etiqueta: 'ECG', categorias: ['ELECTROCARDIOGRAMA'] },
};
const grupoDe = (categoria) => Object.keys(GRUPOS).find((g) => GRUPOS[g].categorias.includes(categoria));

// RF-15 a RF-18. Solo los médicos generan órdenes y avanzan su estado (RN-11); enfermería solo consulta.
export default function Estudios() {
  const { id } = useParams();
  const { usuario } = useAuth();
  const { avisar } = useToast();
  const esMedico = usuario.rol === 'MEDICO_GENERAL' || usuario.rol === 'MEDICO_URGENCIAS';
  const { datos, cargando, error, recargar } = useCargar(async () => {
    const [o, c] = await Promise.all([episodios.ordenes(id), area.catalogo('tipos-estudio')]);
    return { data: { ordenes: o.data, catalogo: c.data } };
  }, [id]);
  const [form, setForm] = useState({ grupo: '', estudio: '', indicacion: '' });
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [trabajando, setTrabajando] = useState(null);

  if (cargando && !datos) return <Cargando />;
  if (error && !datos) return <ErrorCarga error={error} onReintentar={recargar} />;

  const { ordenes: lista, catalogo } = datos;
  const opciones = form.grupo ? catalogo.filter((c) => GRUPOS[form.grupo].categorias.includes(c.categoria)) : [];
  const total = lista.reduce((s, o) => s + Number(o.costo_aplicado), 0);

  const generar = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (!form.grupo) e.grupo = 'Selecciona el tipo.';
    if (!form.estudio) e.estudio = 'Selecciona el estudio.';
    if (!form.indicacion.trim()) e.indicacion = 'Describe la razón de la solicitud.';
    setErrores(e);
    if (Object.keys(e).length) return;
    setEnviando(true);
    try {
      const r = await episodios.solicitarOrden(id, { id_tipo_estudio: Number(form.estudio), indicacion_clinica: form.indicacion.trim() });
      avisar('success', textoMensaje(r.mensaje));
      setForm({ grupo: '', estudio: '', indicacion: '' });
      recargar();
    } catch (err) {
      avisar('danger', `${err.codigo}: ${err.message}`);
    } finally {
      setEnviando(false);
    }
  };

  const avanzar = async (orden) => {
    setTrabajando(orden.id_orden);
    try {
      const r = await ordenes.cambiarEstado(orden.id_orden, SIGUIENTE_ESTADO_ORDEN[orden.estado]);
      avisar('success', textoMensaje(r.mensaje, { estado: ESTADOS_ORDEN[r.data.estado].etiqueta }));
      recargar();
    } catch (err) {
      avisar('danger', `${err.codigo}: ${err.message}`);
    } finally {
      setTrabajando(null);
    }
  };

  return (
    <>
      <Tarjeta titulo="Órdenes solicitadas" derecha={<small className="text-muted">{lista.length} estudio(s) · {moneda(total)} MXN</small>} className="mb-4">
        {lista.length === 0 ? <p className="text-muted mb-0">Aún no hay órdenes solicitadas para este episodio.</p> : (
          <div className="table-responsive">
            <table className="table tabla align-middle mb-0">
              <thead><tr><th>Orden / Tipo</th><th>Estudio</th><th>Solicitante</th><th>Hora</th><th>Estado</th>{esMedico && <th />}</tr></thead>
              <tbody>
                {lista.map((o) => (
                  <tr key={o.id_orden}>
                    <td className="text-muted">{idOrden(o.id_orden)} · {GRUPOS[grupoDe(o.categoria)]?.etiqueta}</td>
                    <td className="fw-medium">{o.estudio}</td>
                    <td>{o.medico}</td>
                    <td className="text-muted">{hora(o.fecha_solicitud)}</td>
                    <td><Etiqueta clase={ESTADOS_ORDEN[o.estado].clase}>{ESTADOS_ORDEN[o.estado].etiqueta}</Etiqueta></td>
                    {esMedico && (
                      <td className="text-end">
                        {SIGUIENTE_ESTADO_ORDEN[o.estado] && (
                          <button className="enlace-accion" disabled={trabajando === o.id_orden} onClick={() => avanzar(o)}>
                            Pasar a {ESTADOS_ORDEN[SIGUIENTE_ESTADO_ORDEN[o.estado]].etiqueta}
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>

      <div className="row g-4">
        <div className="col-lg-8">
          {esMedico ? (
            <form onSubmit={generar} noValidate>
              <Tarjeta titulo="Nueva orden">
                <div className="row">
                  <Campo etiqueta="Tipo de estudio *" error={errores.grupo} className="col-md-6">
                    <select className={`form-select ${errores.grupo ? 'is-invalid' : ''}`} value={form.grupo} onChange={(e) => setForm({ ...form, grupo: e.target.value, estudio: '' })}>
                      <option value="">Laboratorio / Imagen / ECG</option>
                      {Object.entries(GRUPOS).map(([k, g]) => <option key={k} value={k}>{g.etiqueta}</option>)}
                    </select>
                  </Campo>
                  <Campo etiqueta="Estudio *" error={errores.estudio} className="col-md-6">
                    <select className={`form-select ${errores.estudio ? 'is-invalid' : ''}`} value={form.estudio} onChange={(e) => setForm({ ...form, estudio: e.target.value })} disabled={!form.grupo}>
                      <option value="">Seleccionar estudio</option>
                      {opciones.map((c) => <option key={c.id_tipo_estudio} value={c.id_tipo_estudio}>{c.nombre} · {moneda(c.costo)}</option>)}
                    </select>
                  </Campo>
                </div>
                <div className="row align-items-start">
                  <Campo etiqueta="Indicación clínica *" error={errores.indicacion} className="col-md-8">
                    <input className={`form-control ${errores.indicacion ? 'is-invalid' : ''}`} placeholder="Describe la razón de la solicitud" maxLength={255} value={form.indicacion} onChange={(e) => setForm({ ...form, indicacion: e.target.value })} />
                  </Campo>
                  <div className="col-md-4 d-flex align-items-end" style={{ minHeight: 70 }}><BotonCargando cargando={enviando} className="btn btn-teal w-100">Generar orden</BotonCargando></div>
                </div>
              </Tarjeta>
            </form>
          ) : (
            <Tarjeta titulo="Nueva orden"><p className="text-muted mb-0">Solo un médico puede solicitar estudios. Enfermería puede consultar su estado.</p></Tarjeta>
          )}
        </div>
        <div className="col-lg-4">
          <Tarjeta titulo="Seguimiento de órdenes">
            <div className="text-muted d-grid gap-2">
              <span>Solicitado → En proceso</span><span>Capturado → Validado</span>
              <small className="mt-2">Solo un médico puede solicitar estudios. Enfermería puede consultar su estado. No se administran otras áreas aquí.</small>
            </div>
          </Tarjeta>
        </div>
      </div>
      <small className="text-muted d-block mt-3">Las órdenes se vinculan al paciente, episodio, médico solicitante y fecha de solicitud.</small>
    </>
  );
}
