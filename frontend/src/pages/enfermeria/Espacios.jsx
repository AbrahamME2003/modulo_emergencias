import { useState } from 'react';
import { area, episodios } from '../../api/services';
import { useToast } from '../../context/ToastContext';
import { useCargar } from '../../hooks/useCargar';
import { useEpisodiosActivos } from '../../hooks/useEpisodiosActivos';
import { BotonCargando, Campo, Cargando, ErrorCarga, Etiqueta, Modal, PageHeader, Tarjeta } from '../../components/UI';
import { ESTADOS_ESPACIO, fechaHora, idEpisodio } from '../../utils/format';
import { textoMensaje } from '../../utils/mensajes';

const COLOR_RESUMEN = { DISPONIBLE: 'etiqueta-verde', OCUPADO: 'etiqueta-azul', EN_LIMPIEZA: 'etiqueta-amarillo', FUERA_DE_SERVICIO: 'etiqueta-gris' };
const PLURAL = { DISPONIBLE: 'disponibles', OCUPADO: 'ocupados', EN_LIMPIEZA: 'en limpieza', FUERA_DE_SERVICIO: 'fuera de servicio' };

// RF-10 a RF-12 (camillas y cubículos).
export default function Espacios() {
  const { avisar } = useToast();
  const { datos, cargando, error, recargar } = useCargar(() => area.espacios(), []);
  const activos = useEpisodiosActivos();
  const [modal, setModal] = useState(null); // espacio visto en la ventana
  const [form, setForm] = useState({ episodio: '', espacio: '' });
  const [errorForm, setErrorForm] = useState('');
  const [trabajando, setTrabajando] = useState(false);

  if (cargando && !datos) return <Cargando />;
  if (error && !datos) return <ErrorCarga error={error} onReintentar={recargar} />;

  const { resumen, espacios } = datos;
  const disponibles = espacios.filter((e) => e.estado === 'DISPONIBLE');
  const sinEspacio = activos.episodios.filter((e) => !e.espacio);

  const refrescar = () => { recargar(); activos.recargar(); };

  // Cambia el estado de un espacio (PATCH /espacios/:id/estado).
  async function cambiarEstado(espacio, nuevo) {
    setTrabajando(true);
    try {
      const r = await area.cambiarEstadoEspacio(espacio.id_espacio, nuevo);
      avisar('success', textoMensaje(r.mensaje, { estado: r.data.etiqueta }));
      setModal(null);
      refrescar();
    } catch (e) {
      avisar('danger', `${e.codigo}: ${e.message}`);
    } finally {
      setTrabajando(false);
    }
  }

  async function confirmarAsignacion(ev) {
    ev.preventDefault();
    if (!form.episodio || !form.espacio) return setErrorForm('Selecciona un paciente y un espacio disponible.');
    setErrorForm('');
    setTrabajando(true);
    try {
      const r = await episodios.asignar(Number(form.episodio), Number(form.espacio));
      avisar('success', textoMensaje(r.mensaje));
      setForm({ episodio: '', espacio: '' });
      refrescar();
    } catch (e) {
      setErrorForm(`${e.codigo}: ${e.message}`);
      refrescar();
    } finally {
      setTrabajando(false);
    }
  }

  const accion = (e) => {
    if (e.estado === 'DISPONIBLE') return <button className="enlace-accion" onClick={() => { setForm({ ...form, espacio: String(e.id_espacio) }); document.getElementById('asignar')?.scrollIntoView({ behavior: 'smooth' }); }}>Asignar paciente</button>;
    if (e.estado === 'OCUPADO') return <button className="enlace-accion" onClick={() => setModal(e)}>Ver asignación</button>;
    if (e.estado === 'EN_LIMPIEZA') return <button className="enlace-accion" onClick={() => cambiarEstado(e, 'DISPONIBLE')} disabled={trabajando}>Registrar limpieza</button>;
    return <button className="enlace-accion" onClick={() => setModal(e)}>Ver estado</button>;
  };
  const detalle = (e) => {
    if (e.estado === 'OCUPADO') return e.paciente;
    if (e.estado === 'DISPONIBLE') return 'Sin paciente';
    if (e.estado === 'EN_LIMPIEZA') return 'Sanitización pendiente';
    return e.observaciones || 'Sin observaciones';
  };

  return (
    <>
      <PageHeader titulo="Camillas y cubículos" subtitulo="Consulta la disponibilidad y gestiona cada espacio de atención." acciones={<Etiqueta clase="teal">{espacios.length} espacios</Etiqueta>} />

      <div className="row g-3 mb-3 resumen-espacios">
        {Object.keys(PLURAL).map((k) => (
          <div className="col-6 col-lg-3" key={k}><span className={COLOR_RESUMEN[k]}>{resumen[k]} {PLURAL[k]}</span></div>
        ))}
      </div>

      <div className="row g-3 mb-4">
        {espacios.map((e) => (
          <div className="col-sm-6 col-xl-3" key={e.id_espacio}>
            <div className="espacio">
              <h3>{e.clave}</h3>
              <Etiqueta clase={ESTADOS_ESPACIO[e.estado].clase}>{ESTADOS_ESPACIO[e.estado].etiqueta}</Etiqueta>
              <div className="text-muted my-2">{detalle(e)}</div>
              {accion(e)}
            </div>
          </div>
        ))}
      </div>

      <form id="asignar" onSubmit={confirmarAsignacion} noValidate>
        <Tarjeta titulo="Asignar espacio">
          <div className="row g-3 align-items-end">
            <Campo etiqueta="Paciente con episodio activo" className="col-lg-5 mb-0">
              <select className="form-select" value={form.episodio} onChange={(e) => setForm({ ...form, episodio: e.target.value })}>
                <option value="">Seleccionar paciente</option>
                {sinEspacio.map((e) => <option key={e.id_episodio} value={e.id_episodio}>{e.paciente} · {idEpisodio(e.id_episodio)}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Espacio disponible" className="col-lg-4 mb-0">
              <select className="form-select" value={form.espacio} onChange={(e) => setForm({ ...form, espacio: e.target.value })}>
                <option value="">Seleccionar espacio</option>
                {disponibles.map((e) => <option key={e.id_espacio} value={e.id_espacio}>{e.clave}</option>)}
              </select>
            </Campo>
            <div className="col-lg-3"><BotonCargando cargando={trabajando} className="btn btn-teal w-100">Confirmar asignación</BotonCargando></div>
          </div>
          {errorForm && <div className="campo-error mt-2">{errorForm}</div>}
        </Tarjeta>
      </form>
      <small className="text-muted d-block mt-3">Al liberar un espacio: Ocupado → En limpieza → Disponible. Solo se permite asignar espacios disponibles.</small>

      {modal && (
        <Modal titulo={modal.clave} onCerrar={() => setModal(null)}
          pie={<>
            <button className="btn btn-blanco" onClick={() => setModal(null)}>Cerrar</button>
            {modal.estado === 'OCUPADO' && <BotonCargando cargando={trabajando} className="btn btn-teal" onClick={() => cambiarEstado(modal, 'EN_LIMPIEZA')}>Liberar (pasar a En limpieza)</BotonCargando>}
            {modal.estado === 'FUERA_DE_SERVICIO' && <BotonCargando cargando={trabajando} className="btn btn-teal" onClick={() => cambiarEstado(modal, 'DISPONIBLE')}>Marcar como disponible</BotonCargando>}
          </>}>
          <Etiqueta clase={ESTADOS_ESPACIO[modal.estado].clase}>{ESTADOS_ESPACIO[modal.estado].etiqueta}</Etiqueta>
          {modal.estado === 'OCUPADO' ? (
            <dl className="mt-3 mb-0">
              <dt>Paciente</dt><dd>{modal.paciente}</dd>
              <dt>Episodio</dt><dd>{idEpisodio(modal.id_episodio)}</dd>
              <dt>Asignado desde</dt><dd>{fechaHora(modal.fecha_hora_asignacion)}</dd>
            </dl>
          ) : (
            <p className="mt-3 mb-0">Motivo: {modal.observaciones || 'Sin observaciones registradas.'}</p>
          )}
        </Modal>
      )}
    </>
  );
}
