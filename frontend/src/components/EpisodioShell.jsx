import { NavLink, Outlet, useLocation, useParams } from 'react-router-dom';
import { episodios } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useCargar } from '../hooks/useCargar';
import { ESTADOS_EPISODIO, fechaHora, idEpisodio, idPaciente } from '../utils/format';
import { Cargando, ErrorCarga, Etiqueta, NivelTriage } from './UI';

// Encabezado del paciente + pestañas, compartido por Valoración / Estudios / Recursos / Triage / Egreso.
export default function EpisodioShell() {
  const { id } = useParams();
  const { usuario } = useAuth();
  const { pathname } = useLocation();
  const { datos: ep, cargando, error, recargar } = useCargar(() => episodios.obtener(id), [id]);

  if (cargando && !ep) return <Cargando texto="Cargando episodio…" />;
  if (error) return <ErrorCarga error={error} onReintentar={recargar} />;

  const seccion = pathname.split('/')[3];
  const conPestanas = ['valoracion', 'estudios', 'recursos'].includes(seccion);
  const esEnfermero = usuario.rol === 'ENFERMERO';
  const pestanas = [
    { a: 'valoracion', texto: esEnfermero ? 'Valoración (solo lectura)' : 'Valoración' },
    { a: 'estudios', texto: 'Estudios' },
    { a: 'recursos', texto: 'Recursos utilizados' },
  ];

  return (
    <>
      <section className="tarjeta d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
        <div>
          <h2 className="tarjeta-titulo mb-1">{ep.paciente}</h2>
          <div className="text-muted small">
            {ep.edad} años · {idPaciente(ep.id_paciente)} · {idEpisodio(ep.id_episodio)}
            {ep.espacio ? ` · ${ep.espacio}` : ''} · Ingreso: {fechaHora(ep.fecha_hora_ingreso)}
            {seccion === 'triage' ? ` · ${ep.motivo_ingreso}` : ''}
          </div>
        </div>
        {seccion === 'triage' ? (
          <Etiqueta clase="teal">{ESTADOS_EPISODIO[ep.estado]}</Etiqueta>
        ) : (
          <NivelTriage nivel={ep.triage_nivel} />
        )}
      </section>

      {conPestanas && (
        <nav className="pestanas mb-3">
          {pestanas.map((p) => (
            <NavLink key={p.a} to={`/episodios/${id}/${p.a}`} className={({ isActive }) => `pestana ${isActive ? 'activa' : ''}`}>
              {p.texto}
            </NavLink>
          ))}
        </nav>
      )}

      <Outlet context={{ episodio: ep, recargarEpisodio: recargar }} />
    </>
  );
}
