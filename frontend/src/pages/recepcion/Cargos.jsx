import { useParams } from 'react-router-dom';
import { episodios } from '../../api/services';
import { useCargar } from '../../hooks/useCargar';
import { Caja, Cargando, ErrorCarga, Etiqueta, NivelTriage, PageHeader, Tarjeta } from '../../components/UI';
import { ESTADOS_EPISODIO, fechaHora, idEpisodio, idPaciente, moneda } from '../../utils/format';
import { textoMensaje } from '../../utils/mensajes';

// Suma las unidades que aparecen al inicio de "base_calculo" (ej. "2 paquete × $26.00" → 2).
const unidades = (lineas) => lineas.reduce((s, l) => s + (parseInt(l.base_calculo, 10) || 0), 0);

export default function Cargos() {
  const { id } = useParams();
  const { datos, cargando, error, recargar } = useCargar(async () => {
    const [ep, cargos] = await Promise.all([episodios.obtener(id), episodios.cargos(id)]);
    return { data: { ep: ep.data, cargos: cargos.data } };
  }, [id]);

  if (cargando) return <Cargando />;
  if (error) return <ErrorCarga error={error} onReintentar={recargar} />;
  const { ep, cargos } = datos;
  const por = (c) => cargos.lineas.filter((l) => l.concepto === c);
  const sinCargos = cargos.lineas.length === 0; // CP-CU05-03

  // Filas como en el diseño: honorarios por rol y un renglón por cada categoría.
  const filas = [
    ...por('HONORARIOS').map((l) => ({ concepto: l.descripcion, base: l.base_calculo, importe: l.importe })),
    { concepto: 'Estudios', base: `${por('ESTUDIOS').length} orden(es) registrada(s)`, importe: cargos.subtotales.ESTUDIOS },
    { concepto: 'Medicamentos', base: `${unidades(por('MEDICAMENTOS'))} unidad(es) registrada(s)`, importe: cargos.subtotales.MEDICAMENTOS },
    { concepto: 'Insumos', base: `${unidades(por('INSUMOS'))} unidad(es) registrada(s)`, importe: cargos.subtotales.INSUMOS },
    { concepto: 'Procedimientos', base: `${unidades(por('PROCEDIMIENTOS'))} servicio(s) registrado(s)`, importe: cargos.subtotales.PROCEDIMIENTOS },
    ...por('HOSPITALIZACION').map((l) => ({ concepto: 'Hospitalización', base: l.base_calculo, importe: l.importe })),
  ];

  return (
    <>
      <PageHeader titulo="Resumen de cargos" subtitulo="Consulta los conceptos calculados automáticamente para el episodio." />
      <Tarjeta className="mb-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div>
            <h2 className="tarjeta-titulo mb-1" style={{ fontSize: '1.25rem' }}>{ep.paciente}</h2>
            <div className="text-muted small">{idPaciente(ep.id_paciente)} · {idEpisodio(ep.id_episodio)} · Ingreso: {fechaHora(ep.fecha_hora_ingreso)} · {ESTADOS_EPISODIO[ep.estado]}</div>
          </div>
          <NivelTriage nivel={ep.triage_nivel} />
        </div>
      </Tarjeta>

      <div className="row g-4">
        <div className="col-lg-8">
          <Tarjeta titulo="Desglose de cargos" derecha={<Etiqueta clase="gris">Solo consulta</Etiqueta>}>
            {sinCargos ? <Caja tipo="info">El paciente no tiene cargos registrados en este episodio.</Caja> : (
            <div className="table-responsive">
              <table className="table tabla align-middle mb-2">
                <thead><tr><th>Concepto</th><th>Base de cálculo</th><th className="text-end">Importe MXN</th></tr></thead>
                <tbody>
                  {filas.map((f, i) => (
                    <tr key={i}><td className="fw-medium">{f.concepto}</td><td className="text-muted">{f.base}</td><td className="text-end">{moneda(f.importe)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>)}
            <small className="text-muted">Honorarios acumulados por profesionales que intervinieron · RN-21</small>
          </Tarjeta>
          <p className="text-muted mt-3 mb-0">La recepción consulta la cuenta; no modifica consumos ni honorarios.</p>
        </div>

        <div className="col-lg-4 d-grid gap-3 align-content-start">
          <div className="caja caja-oscura p-4">
            <small style={{ letterSpacing: '0.06em', color: '#9fb1c2' }}>TOTAL DEL EPISODIO</small>
            <div className="fw-bold my-3" style={{ fontSize: '2.4rem' }}>{moneda(cargos.total)}</div>
            <div style={{ color: '#9fb1c2' }}>MXN · Cálculo automático{cargos.estado === 'FINAL' ? ' · Cuenta final' : ' · Cuenta preliminar'}</div>
            <hr style={{ borderColor: 'rgba(255,255,255,0.15)' }} />
            <small style={{ color: '#9fb1c2' }}>{filas.length} conceptos{por('HOSPITALIZACION').length ? '' : ' · Sin cargo de hospitalización'}</small>
          </div>
          <Tarjeta titulo="Reglas aplicables">
            <strong className="d-block">Hospitalización</strong>
            <p className="text-muted small">$1,000 MXN por cada periodo de 3 días, con ajustes por servicios y insumos.</p>
            <strong className="d-block">Especialidad / anestesiología</strong>
            <p className="text-muted small mb-0">$1,200–$2,000 MXN, capturados por el médico de urgencias.</p>
          </Tarjeta>
        </div>
      </div>
      {!sinCargos && <div className="mt-4"><Caja tipo="info">{textoMensaje('MSG-16', { monto: moneda(cargos.total) })}</Caja></div>}
    </>
  );
}
