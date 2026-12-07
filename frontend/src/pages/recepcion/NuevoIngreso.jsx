import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { episodios, pacientes } from '../../api/services';
import { useToast } from '../../context/ToastContext';
import { useCargar } from '../../hooks/useCargar';
import { BotonCargando, Campo, Caja, Cargando, ErrorCarga, Etiqueta, PageHeader, Tarjeta } from '../../components/UI';
import { fechaLarga, hora, idEpisodio, idPaciente, nombreCompleto } from '../../utils/format';
import { textoMensaje } from '../../utils/mensajes';
import { telefonoBonito } from './PacientesList';

// RF-04: la fecha y la hora las genera el servidor; aquí solo se muestran como referencia.
export default function NuevoIngreso() {
  const { id } = useParams();
  const navegar = useNavigate();
  const { avisar } = useToast();
  const { datos: p, cargando, error, recargar } = useCargar(() => pacientes.obtener(id), [id]);
  const [motivo, setMotivo] = useState('');
  const [errorMotivo, setErrorMotivo] = useState('');
  const [errorApi, setErrorApi] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [creado, setCreado] = useState(null);
  const ahora = new Date();

  if (cargando) return <Cargando />;
  if (error) return <ErrorCarga error={error} onReintentar={recargar} />;

  const confirmar = async (e) => {
    e.preventDefault();
    setErrorApi(null);
    if (!motivo.trim()) return setErrorMotivo('Este campo es obligatorio.');
    setEnviando(true);
    try {
      const r = await episodios.crear(Number(id), motivo.trim());
      avisar('success', textoMensaje(r.mensaje));
      (r.advertencias || []).forEach((a) => avisar('warning', `${a.codigo}: ${a.mensaje}`)); // ERR-11 / ERR-12
      setCreado(r.data);
    } catch (err) {
      setErrorApi(err);
    } finally {
      setEnviando(false);
    }
  };

  const cabecera = (
    <Tarjeta className="mb-4">
      <div className="d-flex justify-content-between align-items-center">
        <div>
          <h2 className="tarjeta-titulo mb-1" style={{ fontSize: '1.3rem' }}>{nombreCompleto(p)}</h2>
          <div className="text-muted small">{idPaciente(p.id_paciente)} · {p.edad} años · {p.sexo === 'F' ? 'Femenino' : 'Masculino'} · Contacto: {telefonoBonito(p.telefono_contacto)}</div>
        </div>
        <Etiqueta clase="teal">Registrado</Etiqueta>
      </div>
    </Tarjeta>
  );

  if (creado) {
    return (
      <>
        <PageHeader titulo="Nuevo ingreso a emergencias" subtitulo="Asocia un episodio de atención a un paciente registrado." />
        {cabecera}
        <Caja tipo="verde" titulo={`Ingreso registrado · ${idEpisodio(creado.id_episodio)}`}>
          El episodio quedó en estado «Pendiente de triage». Enfermería realizará la clasificación.
          <div className="d-flex gap-2 mt-3">
            <button className="btn btn-teal" onClick={() => navegar(`/cargos/${creado.id_episodio}`)}>Ver resumen de cargos</button>
            <button className="btn btn-blanco" onClick={() => navegar('/pacientes')}>Volver a pacientes</button>
          </div>
        </Caja>
      </>
    );
  }

  return (
    <form onSubmit={confirmar} noValidate>
      <PageHeader titulo="Nuevo ingreso a emergencias" subtitulo="Asocia un episodio de atención a un paciente registrado." />
      {cabecera}
      <div className="row g-4">
        <div className="col-lg-8">
          <Tarjeta titulo="Datos del ingreso">
            <div className="row">
              <Campo etiqueta="Fecha de ingreso · automática" className="col-md-6"><input className="form-control" readOnly value={fechaLarga(ahora)} /></Campo>
              <Campo etiqueta="Hora de llegada · automática" className="col-md-6"><input className="form-control" readOnly value={`${hora(ahora)} h`} /></Campo>
            </div>
            <Campo etiqueta="Motivo principal de ingreso *" error={errorMotivo} ayuda="El episodio se generará al confirmar el ingreso.">
              <textarea className={`form-control ${errorMotivo ? 'is-invalid' : ''}`} rows={4} maxLength={255} value={motivo}
                onChange={(e) => { setMotivo(e.target.value); setErrorMotivo(''); }} placeholder="Ej. Dolor abdominal de inicio reciente." />
            </Campo>
          </Tarjeta>
        </div>
        <div className="col-lg-4">
          <Tarjeta titulo="Continuidad de atención">
            <div className="d-grid gap-2">
              <span style={{ color: 'var(--teal)' }}>01 &nbsp;Registro del paciente</span>
              <strong>02 &nbsp;Ingreso a emergencias</strong>
              <span className="text-muted">03 &nbsp;Triage por enfermería</span>
            </div>
            <small className="text-muted d-block mt-3">La prioridad se define en triage, no por el orden de llegada.</small>
          </Tarjeta>
        </div>
      </div>

      <div className="mt-4 d-grid gap-3">
        <Caja tipo="info" titulo="Pendiente de triage">El paciente aún no forma parte de la lista priorizada hasta registrar su clasificación.</Caja>
        {errorApi && (
          <Caja tipo="roja" titulo={errorApi.codigo}>
            {errorApi.message}
            {errorApi.detalles?.id_episodio_activo && <div className="mt-2"><Link to={`/cargos/${errorApi.detalles.id_episodio_activo}`}>Ver el episodio activo {idEpisodio(errorApi.detalles.id_episodio_activo)}</Link></div>}
          </Caja>
        )}
        <div className="d-flex justify-content-end gap-2">
          <button type="button" className="btn btn-blanco px-4" onClick={() => navegar('/pacientes')}>Cancelar</button>
          <BotonCargando cargando={enviando} className="btn btn-teal px-4">Confirmar ingreso</BotonCargando>
        </div>
      </div>
    </form>
  );
}
