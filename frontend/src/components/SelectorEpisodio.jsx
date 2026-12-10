import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { pacientes } from '../api/services';
import { filtroDe } from '../pages/recepcion/PacientesList';
import { useEpisodiosActivos } from '../hooks/useEpisodiosActivos';
import { idEpisodio, idPaciente, nombreCompleto, ESTADOS_EPISODIO } from '../utils/format';
import { Campo, Cargando, ErrorCarga, NivelTriage, PageHeader, Tarjeta } from './UI';

// Pantalla previa a las que trabajan sobre un episodio: elegir el paciente.
// "destino(id)" devuelve la ruta a abrir, por ejemplo (id) => `/episodios/${id}/triage`.
export default function SelectorEpisodio({ titulo, subtitulo, destino, textoAccion = 'Abrir', soloManual = false, porPaciente = false }) {
  const navegar = useNavigate();
  const { episodios, cargando, error, recargar } = useEpisodiosActivos();
  const [numero, setNumero] = useState('');
  const [errorNumero, setErrorNumero] = useState('');
  const [texto, setTexto] = useState('');
  const [errorTexto, setErrorTexto] = useState('');
  const [encontrados, setEncontrados] = useState(null); // null = aún no se busca
  const [buscando, setBuscando] = useState(false);
  const [episodiosPaciente, setEpisodiosPaciente] = useState({}); // id_paciente → sus episodios

  const abrirManual = (e) => {
    e.preventDefault();
    const n = Number(numero.replace(/\D/g, ''));
    if (!n) return setErrorNumero('Escribe el número del episodio (por ejemplo 248).');
    navegar(destino(n));
  };

  // Busca pacientes y, para cada uno, todos sus episodios.
  const buscarPaciente = async (e) => {
    e.preventDefault();
    if (!texto.trim()) return setErrorTexto('Ingrese al menos un criterio de búsqueda (nombre, CURP o ID).');
    setErrorTexto('');
    setBuscando(true);
    try {
      const r = await pacientes.buscar(filtroDe(texto));
      const mapa = {};
      await Promise.all(r.data.map(async (p) => {
        mapa[p.id_paciente] = (await pacientes.episodios(p.id_paciente)).data;
      }));
      setEpisodiosPaciente(mapa);
      setEncontrados(r.data);
    } catch (err) {
      setErrorTexto(err.message);
    } finally {
      setBuscando(false);
    }
  };
  const episodiosDe = (p) => episodiosPaciente[p.id_paciente] || [];
  return (
    <>
      <PageHeader titulo={titulo} subtitulo={subtitulo} />

      {porPaciente && (
        <Tarjeta titulo="Buscar por paciente" className="mb-4">
          <form onSubmit={buscarPaciente} noValidate className="d-flex gap-2 flex-wrap">
            <input className={`form-control ${errorTexto ? 'is-invalid' : ''}`} style={{ flex: 1, minWidth: 220 }} placeholder="Nombre, CURP o ID del paciente"
              value={texto} onChange={(e) => { setTexto(e.target.value); setErrorTexto(''); }} />
            <button className="btn btn-teal px-4" disabled={buscando}>Buscar</button>
          </form>
          {errorTexto && <div className="campo-error mt-2" role="alert">{errorTexto}</div>}
          {encontrados && encontrados.length === 0 && <p className="text-muted mt-3 mb-0">No se encontraron pacientes con esos datos.</p>}
          {encontrados && encontrados.length > 0 && (
            <div className="table-responsive mt-3">
              <table className="table tabla align-middle mb-0">
                <thead><tr><th>Paciente / ID</th><th>Episodios con cuenta</th></tr></thead>
                <tbody>
                  {encontrados.map((p) => (
                    <tr key={p.id_paciente}>
                      <td><div className="fw-medium">{nombreCompleto(p)}</div><div className="sub-id">{idPaciente(p.id_paciente)}</div></td>
                      <td>
                        {episodiosDe(p).length === 0
                          ? <span className="text-muted">El paciente no tiene cargos registrados. Si conoces el número de episodio, úsalo en el cuadro de abajo.</span>
                          : episodiosDe(p).map((x) => <button key={x.id_episodio} className="enlace-accion me-3" onClick={() => navegar(destino(x.id_episodio))}>{textoAccion} {idEpisodio(x.id_episodio)}</button>)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Tarjeta>
      )}

      <Tarjeta titulo="Abrir por número de episodio" className="mb-4">
        <form onSubmit={abrirManual} className="row g-2 align-items-start">
          <Campo className="col-md-6 mb-0" error={errorNumero}>
            <input className={`form-control ${errorNumero ? 'is-invalid' : ''}`} placeholder="Ej. 248 o EP-00248" value={numero}
              onChange={(e) => { setNumero(e.target.value); setErrorNumero(''); }} />
          </Campo>
          <div className="col-auto"><button className="btn btn-teal">{textoAccion}</button></div>
        </form>
      </Tarjeta>

      {!soloManual && (
        <Tarjeta titulo="Pacientes con episodio activo" derecha={<button type="button" className="btn btn-sm btn-outline-secondary" onClick={recargar}>Actualizar</button>}>
          {cargando && <Cargando />}
          {error && <ErrorCarga error={error} onReintentar={recargar} />}
          {!cargando && !error && episodios.length === 0 && <p className="text-muted mb-0">No hay pacientes pendientes de atención.</p>}
          {episodios.length > 0 && (
            <div className="table-responsive">
              <table className="table tabla align-middle mb-0">
                <thead><tr><th>Episodio</th><th>Paciente</th><th>Estado</th><th>Prioridad</th><th>Espacio</th><th /></tr></thead>
                <tbody>
                  {episodios.map((e) => (
                    <tr key={e.id_episodio}>
                      <td>{idEpisodio(e.id_episodio)}</td>
                      <td className="fw-medium">{e.paciente}</td>
                      <td>{ESTADOS_EPISODIO[e.estado]}</td>
                      <td>{e.nivel ? <NivelTriage nivel={e.nivel} corto /> : <span className="text-muted">—</span>}</td>
                      <td>{e.espacio || <span className="text-muted">Sin asignar</span>}</td>
                      <td className="text-end"><button className="enlace-accion" onClick={() => navegar(destino(e.id_episodio))}>{textoAccion}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Tarjeta>
      )}
    </>
  );
}
