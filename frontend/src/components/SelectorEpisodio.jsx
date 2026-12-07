import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEpisodiosActivos } from '../hooks/useEpisodiosActivos';
import { idEpisodio, ESTADOS_EPISODIO } from '../utils/format';
import { Campo, Cargando, ErrorCarga, NivelTriage, PageHeader, Tarjeta } from './UI';

// Pantalla previa a las que trabajan sobre un episodio: elegir el paciente.
// "destino(id)" devuelve la ruta a abrir, por ejemplo (id) => `/episodios/${id}/triage`.
export default function SelectorEpisodio({ titulo, subtitulo, destino, textoAccion = 'Abrir', soloManual = false }) {
  const navegar = useNavigate();
  const { episodios, cargando, error, recargar } = useEpisodiosActivos();
  const [numero, setNumero] = useState('');
  const [errorNumero, setErrorNumero] = useState('');

  const abrirManual = (e) => {
    e.preventDefault();
    const n = Number(numero.replace(/\D/g, ''));
    if (!n) return setErrorNumero('Escribe el número del episodio (por ejemplo 248).');
    navegar(destino(n));
  };

  return (
    <>
      <PageHeader titulo={titulo} subtitulo={subtitulo} />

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
