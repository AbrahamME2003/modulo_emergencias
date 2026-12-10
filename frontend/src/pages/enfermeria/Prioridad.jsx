import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { area } from '../../api/services';
import { useCargar } from '../../hooks/useCargar';
import { Caja, Cargando, ErrorCarga, Etiqueta, NivelTriage, PageHeader, Tarjeta } from '../../components/UI';
import { fechaHora } from '../../utils/format';
import { textoMensaje } from '../../utils/mensajes';

const Kpi = ({ titulo, valor, sub, alerta }) => (
  <div className="col-sm-6 col-xl-3">
    <div className="kpi"><div className="kpi-titulo">{titulo}</div><div className={`kpi-valor ${alerta ? 'alerta' : ''}`}>{valor}</div><div className="kpi-sub">{sub}</div></div>
  </div>
);

// RF-06 (lista ordenada por triage) + RF-28 a RF-30 (capacidad y personal).
export default function Prioridad() {
  const navegar = useNavigate();
  const { datos, cargando, error, recargar } = useCargar(async () => {
    const [lista, cap] = await Promise.all([area.listaEspera(), area.capacidad()]);
    return { data: { lista: lista.data, vacia: lista.mensaje === 'MSG-05', cap: cap.data } };
  }, []);

  // La lista se refresca sola cada 30 segundos (RT-16: datos actuales de la base central).
  useEffect(() => {
    const t = setInterval(recargar, 30000);
    return () => clearInterval(t);
  }, [recargar]);

  if (cargando && !datos) return <Cargando />;
  if (error && !datos) return <ErrorCarga error={error} onReintentar={recargar} />;

  const { lista, vacia, cap } = datos;
  const { ocupacion, personal } = cap;
  const enEspera = lista.en_espera.length;
  const pendientes = lista.pendientes_triage.length;
  const enAtencion = Math.max(0, ocupacion.pacientes - enEspera - pendientes);
  const requeridos = Math.ceil(ocupacion.pacientes / personal.pacientes_por_personal);
  const sinInfo = Boolean(personal.sin_informacion); // nadie marcado como disponible
  const alertasVisibles = cap.alertas.filter((a) => !(sinInfo && a.tipo === 'PERSONAL_INSUFICIENTE'));
  const deficit = `Déficit: ${personal.deficit_medicos} médico(s) y ${personal.deficit_enfermeros} enfermero(s)`;

  return (
    <>
      <PageHeader titulo="Prioridad de atención" subtitulo="Pacientes en espera ordenados por nivel de triage."
        acciones={<span className="tarjeta py-2 px-3 small">{fechaHora(new Date())}</span>} />

      <div className="row g-3 mb-3">
        <Kpi titulo="Pacientes en el área" valor={`${ocupacion.pacientes} / ${ocupacion.capacidad_maxima}`} sub="Capacidad configurada" />
        <Kpi titulo="En atención" valor={enAtencion} sub={`${enEspera} paciente(s) en espera`} />
        <Kpi titulo="Personal disponible" valor={`${personal.medicos} + ${personal.enfermeros}`} sub="Médicos + enfermeros" />
        <Kpi titulo="Cobertura de personal" valor={sinInfo ? '—' : `${personal.cobertura} / ${ocupacion.pacientes}`} alerta={!sinInfo && !personal.cumple_proporcion}
          sub={sinInfo ? 'Actualice el personal disponible' : personal.cumple_proporcion ? 'Proporción cumplida' : deficit} />
      </div>

      {sinInfo && (
        <div className="mb-3"><Caja tipo="amarilla" titulo="Sin información de personal">Actualice el personal disponible (médicos y enfermeros) para calcular la cobertura.</Caja></div>
      )}
      {alertasVisibles.length === 0 && !sinInfo && (
        <div className="mb-3"><Caja tipo="info">No hay alertas activas.</Caja></div>
      )}
      {alertasVisibles.map((a) => (
        <div className="mb-3" key={a.id_alerta}>
          <Caja tipo="naranja" titulo={a.tipo === 'CAPACIDAD' ? 'Límite de capacidad alcanzado' : 'Cobertura de personal insuficiente'}>{a.mensaje}</Caja>
        </div>
      ))}

      <Tarjeta titulo="Lista de espera" derecha={<small className="text-muted">Orden: prioridad clínica</small>} className="mb-4">
        {vacia && <p className="text-muted mb-0">{textoMensaje('MSG-05')}</p>}
        {enEspera > 0 && (
          <div className="table-responsive">
            <table className="table tabla align-middle mb-0">
              <thead><tr><th>Prioridad</th><th>Paciente</th><th>Motivo de ingreso</th><th>Espera</th><th>Acción</th></tr></thead>
              <tbody>
                {lista.en_espera.map((e) => (
                  <tr key={e.id_episodio}>
                    <td><NivelTriage nivel={e.nivel} /></td>
                    <td className="fw-medium">{e.paciente}</td>
                    <td className="text-muted">{e.motivo_ingreso}</td>
                    <td className={e.tiempo_excedido ? 'text-danger fw-semibold' : ''}>{e.minutos_espera} min</td>
                    <td>
                      <button className={`enlace-accion ${e.nivel === 'ROJO' ? 'rojo' : ''}`} onClick={() => navegar(`/episodios/${e.id_episodio}/triage`)}>
                        {e.nivel === 'ROJO' ? 'Atender ahora' : 'Ver episodio'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>

      {pendientes > 0 && (
        <Tarjeta titulo="Pendientes de triage" derecha={<Etiqueta clase="gris">Aún sin prioridad</Etiqueta>} className="mb-4">
          <div className="table-responsive">
            <table className="table tabla align-middle mb-0">
              <thead><tr><th>Paciente</th><th>Motivo de ingreso</th><th>Espera</th><th>Acción</th></tr></thead>
              <tbody>
                {lista.pendientes_triage.map((e) => (
                  <tr key={e.id_episodio}>
                    <td className="fw-medium">{e.paciente}</td><td className="text-muted">{e.motivo_ingreso}</td><td>{e.minutos_espera} min</td>
                    <td><button className="enlace-accion" onClick={() => navegar(`/episodios/${e.id_episodio}/triage`)}>Clasificar</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Tarjeta>
      )}

      <small className="text-muted">
        1 médico + 1 enfermero por cada {personal.pacientes_por_personal} pacientes · {sinInfo ? 'Actualice el personal disponible para calcular la cobertura.' : `Requeridos para ${ocupacion.pacientes} pacientes: ${requeridos} médico(s) y ${requeridos} enfermero(s).`}
      </small>
    </>
  );
}
