import { useCallback, useEffect, useState } from 'react';
import { reportes } from '../../api/services';
import { useToast } from '../../context/ToastContext';
import { BotonCargando, Caja, Cargando, PageHeader, Tarjeta } from '../../components/UI';
import { NIVELES, ORDEN_NIVELES, TIPOS_EGRESO, aISO, fechaISOCorta, fechaLarga, moneda } from '../../utils/format';

const TABS = [['pacientes', 'Pacientes'], ['triage', 'Triage'], ['tiempos', 'Tiempos de atención'], ['ocupacion', 'Ocupación'], ['medicamentos', 'Medicamentos'], ['estudios', 'Estudios']];

const Kpi = ({ t, v, s }) => <div className="col-sm-6 col-xl-3"><div className="kpi"><div className="kpi-titulo">{t}</div><div className="kpi-valor">{v}</div><div className="kpi-sub">{s}</div></div></div>;
const Tabla = ({ cols, filas }) => (
  <div className="table-responsive"><table className="table tabla mb-0"><thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
    <tbody>{filas.length ? filas.map((f, i) => <tr key={i}>{f.map((c, j) => <td key={j}>{c}</td>)}</tr>) : <tr><td colSpan={cols.length} className="text-muted">Sin información en el periodo.</td></tr>}</tbody></table></div>
);

// RF-31 a RF-36: reportes del periodo (solo Médico de Urgencias).
export default function Reportes() {
  const { avisar } = useToast();
  const hoy = new Date();
  const hace6 = new Date(); hace6.setDate(hoy.getDate() - 6);
  const [desde, setDesde] = useState(aISO(hace6));
  const [hasta, setHasta] = useState(aISO(hoy));
  const [tab, setTab] = useState('pacientes');
  const [rep, setRep] = useState(null);
  const [mensaje, setMensaje] = useState('');
  const [errorPeriodo, setErrorPeriodo] = useState('');
  const [cargando, setCargando] = useState(false);
  const [exportando, setExportando] = useState(false);

  const generar = useCallback(async () => {
    setErrorPeriodo('');
    if (!desde || !hasta || desde > hasta) {
      setErrorPeriodo('No se puede generar el reporte porque el periodo de consulta no es válido.'); // ERR-24
      return;
    }
    setCargando(true);
    try {
      const r = await reportes.todos(desde, hasta);
      setRep(r.data);
      setMensaje(r.mensaje || '');
    } catch (e) {
      setErrorPeriodo(`${e.codigo}: ${e.message}`);
    } finally {
      setCargando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desde, hasta]);

  useEffect(() => { generar(); /* primera carga */ // eslint-disable-next-line
  }, []);

  const exportar = async () => {
    setExportando(true);
    try {
      const blob = await reportes.csv(tab, desde, hasta);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `reporte_${tab}_${desde}_a_${hasta}.csv`; a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Cualquier falla al exportar (incluida la de conexión) se informa con el mensaje del caso de uso.
      avisar('danger', 'No se pudo generar el archivo.');
    } finally {
      setExportando(false);
    }
  };

  const max = rep ? Math.max(...rep.pacientes.por_dia.map((d) => d.pacientes), 1) : 1;
  const maxNivel = rep ? Math.max(...rep.triage.niveles.map((n) => n.pacientes), 1) : 1;
  const oc = rep?.ocupacion;

  return (
    <>
      <PageHeader titulo="Reportes de emergencias" subtitulo="Consulta indicadores clínicos y operativos por periodo." />
      <Tarjeta className="mb-4">
        <div className="row g-3 align-items-end">
          <div className="col-md-3"><label className="campo-etiqueta form-label">Desde *</label><input type="date" className="form-control" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} /></div>
          <div className="col-md-3"><label className="campo-etiqueta form-label">Hasta *</label><input type="date" className="form-control" value={hasta} onChange={(e) => setHasta(e.target.value)} /></div>
          <div className="col-md-3"><BotonCargando cargando={cargando} type="button" onClick={generar} className="btn btn-teal w-100">Generar reporte</BotonCargando></div>
          <div className="col-md-3"><BotonCargando cargando={exportando} type="button" onClick={exportar} disabled={!rep} className="btn btn-blanco w-100">Exportar reporte</BotonCargando></div>
        </div>
        {errorPeriodo && <div className="campo-error mt-2">{errorPeriodo}</div>}
      </Tarjeta>

      {!rep && cargando && <Cargando />}
      {rep && (
        <>
          {mensaje && <div className="mb-3"><Caja tipo="info">{mensaje}</Caja></div>}
          <nav className="pestanas mb-3 flex-wrap">
            {TABS.map(([k, etq]) => <button key={k} type="button" className={`pestana bg-transparent border-0 border-bottom ${tab === k ? 'activa' : ''}`} onClick={() => setTab(k)}>{etq}</button>)}
          </nav>

          <div className="row g-3 mb-4">
            <Kpi t="Pacientes atendidos" v={rep.pacientes.episodios} s={`${fechaLarga(desde)} – ${fechaLarga(hasta)}`} />
            <Kpi t="Espera promedio" v={rep.tiempos.espera_promedio_min == null ? '—' : `${rep.tiempos.espera_promedio_min} min`} s="Hasta primera valoración" />
            <Kpi t="Ocupación actual" v={`${(oc.total_espacios ? (oc.estado_actual.OCUPADO / oc.total_espacios) * 100 : 0).toFixed(1)} %`} s={`${oc.estado_actual.OCUPADO} de ${oc.total_espacios} espacios ocupados`} />
            <Kpi t="Estudios solicitados" v={rep.estudios.total_solicitados} s="En el periodo seleccionado" />
          </div>

          {tab === 'pacientes' && (
            <>
              <div className="row g-4 mb-4">
                <div className="col-lg-7"><Tarjeta titulo="Pacientes atendidos por día">
                  <small className="text-muted">{rep.pacientes.episodios} episodios en el periodo</small>
                  <div className="barras" style={{ overflowX: 'auto' }}>
                    {rep.pacientes.por_dia.map((d) => (
                      <div className="barras-col" key={d.fecha} style={{ minWidth: 34 }}>
                        <div className="barras-num">{d.pacientes}</div>
                        <div className={`barras-barra ${d.pacientes === max ? 'max' : ''}`} style={{ height: `${(d.pacientes / max) * 100}%` }} />
                        <div className="barras-etq">{fechaISOCorta(d.fecha)}</div>
                      </div>
                    ))}
                  </div>
                </Tarjeta></div>
                <div className="col-lg-5"><Tarjeta titulo="Clasificación de emergencias">
                  {ORDEN_NIVELES.map((k) => { const n = rep.triage.niveles.find((x) => x.nivel === k); const v = n?.pacientes || 0; return (
                    <div className="hbar" key={k}><span className="hbar-etq">{NIVELES[k].corto}</span><div className="hbar-pista"><div className="hbar-relleno" style={{ width: `${(v / maxNivel) * 100}%`, background: NIVELES[k].color }} /></div><span className="hbar-num">{v}</span></div>
                  ); })}
                </Tarjeta></div>
              </div>
              <Tarjeta titulo="Recursos del periodo">
                <div className="row text-muted"><div className="col-md-4">{rep.medicamentos.total_unidades} medicamentos registrados</div><div className="col-md-4">{rep.estudios.total_solicitados} estudios solicitados</div><div className="col-md-4">Datos basados en episodios registrados</div></div>
              </Tarjeta>
            </>
          )}

          {tab === 'triage' && <Tarjeta titulo="Clasificación de triage"><Tabla cols={['Nivel', 'Pacientes', '% del total']} filas={rep.triage.niveles.map((n) => [NIVELES[n.nivel]?.etiqueta, n.pacientes, `${n.porcentaje} %`])} /><small className="text-muted d-block mt-2">Sin clasificar: {rep.triage.sin_clasificar}</small></Tarjeta>}

          {tab === 'tiempos' && (
            <Tarjeta titulo="Tiempos de atención">
              <p className="text-muted small">Mínimo {rep.tiempos.espera_minima_min ?? '—'} min · Máximo {rep.tiempos.espera_maxima_min ?? '—'} min · Ingreso a triage (promedio): {rep.tiempos.ingreso_a_triage_promedio_min ?? '—'} min</p>
              <Tabla cols={['Nivel', 'Tiempo máx. (min)', 'Episodios', 'Espera promedio (min)', 'Dentro del tiempo']} filas={rep.tiempos.por_nivel.map((n) => [NIVELES[n.nivel]?.corto, n.tiempo_max_min ?? 'Diferido', n.episodios, n.espera_promedio_min, n.dentro_del_tiempo])} />
            </Tarjeta>
          )}

          {tab === 'ocupacion' && (
            <Tarjeta titulo="Ocupación de camillas y cubículos">
              <p className="text-muted small">Disponibles {oc.estado_actual.DISPONIBLE} · Ocupados {oc.estado_actual.OCUPADO} · En limpieza {oc.estado_actual.EN_LIMPIEZA} · Fuera de servicio {oc.estado_actual.FUERA_DE_SERVICIO} · Asignaciones en el periodo: {oc.total_asignaciones}</p>
              <Tabla cols={['Espacio', 'Estado actual', 'Asignaciones', 'Horas ocupado']} filas={oc.espacios.map((e) => [e.clave, e.estado_actual, e.asignaciones, e.horas_ocupado])} />
            </Tarjeta>
          )}

          {tab === 'medicamentos' && <Tarjeta titulo="Medicamentos utilizados" derecha={<small className="text-muted">{rep.medicamentos.total_unidades} unidades · {moneda(rep.medicamentos.importe_total)}</small>}><Tabla cols={['Medicamento', 'Veces administrado', 'Cantidad total', 'Importe']} filas={rep.medicamentos.medicamentos.map((m) => [`${m.nombre} ${m.presentacion}`, m.veces_administrado, m.cantidad_total, moneda(m.importe_total)])} /></Tarjeta>}

          {tab === 'estudios' && (
            <Tarjeta titulo="Estudios solicitados" derecha={<small className="text-muted">{rep.estudios.total_solicitados} órdenes · {moneda(rep.estudios.importe_total)}</small>}>
              <p className="text-muted small">{rep.estudios.por_estado.map((e) => `${e.estado.replace('_', ' ').toLowerCase()}: ${e.ordenes}`).join(' · ')}</p>
              <Tabla cols={['Categoría', 'Estudio', 'Solicitados', 'Validados', 'Importe']} filas={rep.estudios.estudios.map((e) => [e.categoria, e.nombre, e.solicitados, e.validados, moneda(e.importe_total)])} />
            </Tarjeta>
          )}

          {tab === 'pacientes' && rep.pacientes.por_tipo_egreso.length > 0 && (
            <small className="text-muted d-block mt-3">Egresos: {rep.pacientes.por_tipo_egreso.map((t) => `${TIPOS_EGRESO[t.tipo_egreso] || t.tipo_egreso} ${t.pacientes}`).join(' · ')}</small>
          )}
        </>
      )}
    </>
  );
}
