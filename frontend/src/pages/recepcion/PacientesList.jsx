import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { pacientes } from '../../api/services';
import { useToast } from '../../context/ToastContext';
import { textoError } from '../../hooks/useCargar';
import { Cargando, ErrorCarga, PageHeader, Tarjeta } from '../../components/UI';
import { enmascararCurp, fechaCorta, idPaciente, nombreCompleto } from '../../utils/format';
import { textoMensaje } from '../../utils/mensajes';

export const telefonoBonito = (t = '') => (t.length === 10 ? `${t.slice(0, 2)} ${t.slice(2, 6)} ${t.slice(6)}` : t);

// Decide por qué campo buscar según lo que se escribió: ID, CURP o nombre.
export function filtroDe(texto) {
  const t = texto.trim();
  if (!t) return {};
  if (/^(PAC-)?0*\d+$/i.test(t)) return { id: t.replace(/\D/g, '') };
  if (/^[A-Za-z]{4}\d{6}[HMhm][A-Za-z]{5}[A-Za-z0-9]\d$/.test(t)) return { curp: t.toUpperCase() };
  return { nombre: t };
}

export default function PacientesList() {
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const { avisar } = useToast();
  const [texto, setTexto] = useState('');
  const [lista, setLista] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [seleccionado, setSeleccionado] = useState(null);
  const [errorBusqueda, setErrorBusqueda] = useState('');

  const buscar = useCallback(
    async (q) => {
      setCargando(true);
      setError(null);
      try {
        const r = await pacientes.buscar(filtroDe(q));
        setLista(r.data);
        if (r.mensaje === 'MSG-03') avisar('info', textoMensaje('MSG-03'));
      } catch (e) {
        setError(e);
      } finally {
        setCargando(false);
      }
    },
    [avisar]
  );

  useEffect(() => {
    buscar('');
    const sel = params.get('sel');
    if (sel) pacientes.obtener(sel).then((r) => setSeleccionado(r.data)).catch((e) => avisar('danger', textoError(e)));
  }, [buscar, params, avisar]);

  const alBuscar = (e) => {
    e.preventDefault();
    if (!texto.trim()) {
      setErrorBusqueda('Ingrese al menos un criterio de búsqueda (nombre, CURP o ID).');
      return;
    }
    setErrorBusqueda('');
    buscar(texto);
  };

  const limpiar = () => {
    setTexto('');
    setErrorBusqueda('');
    buscar('');
  };

  return (
    <>
      <PageHeader
        titulo="Pacientes"
        subtitulo="Busca, consulta y actualiza los datos de identificación."
        acciones={<Link to="/pacientes/nuevo" className="btn btn-teal px-4">+ Registrar paciente</Link>}
      />

      <Tarjeta className="mb-4">
        <label className="campo-etiqueta form-label" htmlFor="busqueda">Buscar por nombre, CURP o ID</label>
        <form className="d-flex gap-2 flex-wrap" onSubmit={alBuscar} noValidate>
          <input id="busqueda" className={`form-control ${errorBusqueda ? 'is-invalid' : ''}`} style={{ flex: 1, minWidth: 220 }} value={texto} onChange={(e) => { setTexto(e.target.value); setErrorBusqueda(''); }} placeholder="Ej. María, PAC-00124 o la CURP completa" />
          <button className="btn btn-teal px-4">Buscar</button>
          <button type="button" className="btn btn-blanco px-4" onClick={limpiar}>Limpiar</button>
        </form>
        {errorBusqueda && <div className="campo-error mt-2" role="alert">{errorBusqueda}</div>}
      </Tarjeta>

      <Tarjeta titulo="Pacientes registrados" derecha={<small className="text-muted">{lista.length} resultado{lista.length === 1 ? '' : 's'}</small>} className="mb-4">
        {cargando && <Cargando />}
        {error && <ErrorCarga error={error} onReintentar={() => buscar(texto)} />}
        {!cargando && !error && lista.length === 0 && <p className="text-muted mb-0">{textoMensaje('MSG-03')}</p>}
        {!cargando && lista.length > 0 && (
          <div className="table-responsive">
            <table className="table tabla align-middle mb-0">
              <thead><tr><th>Paciente / ID</th><th>Edad</th><th>CURP</th><th>Contacto</th><th>Actualización</th><th /></tr></thead>
              <tbody>
                {lista.map((p) => (
                  <tr key={p.id_paciente} className={`clic ${seleccionado?.id_paciente === p.id_paciente ? 'fila-sel' : ''}`} onClick={() => setSeleccionado(p)}>
                    <td><div className="fw-medium">{nombreCompleto(p)}</div><div className="sub-id">{idPaciente(p.id_paciente)}</div></td>
                    <td>{p.edad} años</td>
                    <td className="text-muted">{enmascararCurp(p.curp)}</td>
                    <td>{telefonoBonito(p.telefono_contacto)}</td>
                    <td className="text-muted">{fechaCorta(p.fecha_actualizacion)}</td>
                    <td><button type="button" className="enlace-accion" onClick={() => setSeleccionado(p)}>Ver ficha</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>

      {seleccionado && (
        <Tarjeta>
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
            <div>
              <h2 className="tarjeta-titulo mb-1">{nombreCompleto(seleccionado)} · {idPaciente(seleccionado.id_paciente)}</h2>
              <div className="text-muted">Familiar responsable: {seleccionado.familiar_responsable} · Tel. {telefonoBonito(seleccionado.telefono_contacto)}</div>
            </div>
            <div className="d-flex gap-2">
              <button className="btn btn-blanco px-4" onClick={() => navegar(`/pacientes/${seleccionado.id_paciente}/editar`)}>Actualizar datos</button>
              <button className="btn btn-teal px-4" onClick={() => navegar(`/pacientes/${seleccionado.id_paciente}/ingreso`)}>Registrar ingreso</button>
            </div>
          </div>
        </Tarjeta>
      )}
    </>
  );
}
