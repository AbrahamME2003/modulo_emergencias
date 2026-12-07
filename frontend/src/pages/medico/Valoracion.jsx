import { useState } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import { episodios } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useCargar } from '../../hooks/useCargar';
import { BotonCargando, Campo, Caja, Cargando, ErrorCarga, Tarjeta } from '../../components/UI';
import { ROLES, fechaHora, hora } from '../../utils/format';

const VACIO = { motivo_consulta: '', antecedentes: '', diagnostico_preliminar: '', indicaciones: '', observaciones: '', evolucion: '' };
const OBLIGATORIOS = ['motivo_consulta', 'antecedentes', 'diagnostico_preliminar', 'indicaciones', 'evolucion'];

// RF-13 (registrar valoración) y RF-14 (consultar información clínica).
export default function Valoracion() {
  const { id } = useParams();
  const { episodio, recargarEpisodio } = useOutletContext();
  const { usuario } = useAuth();
  const { avisar } = useToast();
  const { datos: exp, cargando, error, recargar } = useCargar(() => episodios.expediente(id), [id]);
  const [form, setForm] = useState({ ...VACIO, motivo_consulta: episodio.motivo_ingreso || '' });
  const [errores, setErrores] = useState({});
  const [errorApi, setErrorApi] = useState(null);
  const [enviando, setEnviando] = useState(false);

  const soloLectura = usuario.rol === 'ENFERMERO';
  const sinTriage = episodio.estado === 'PENDIENTE_TRIAGE';
  const cerrado = episodio.estado === 'EGRESADO';

  if (cargando && !exp) return <Cargando />;
  if (error && !exp) return <ErrorCarga error={error} onReintentar={recargar} />;

  const cambiar = (e) => { setForm({ ...form, [e.target.name]: e.target.value }); setErrores({ ...errores, [e.target.name]: '' }); };

  const guardar = async (ev) => {
    ev.preventDefault();
    setErrorApi(null);
    const e = {};
    OBLIGATORIOS.forEach((c) => { if (!form[c].trim()) e[c] = 'Este campo es obligatorio.'; });
    setErrores(e);
    if (Object.keys(e).length) return;
    setEnviando(true);
    try {
      const r = await episodios.valoracion(id, { ...form, observaciones: form.observaciones.trim() || null });
      avisar('success', r.mensaje);
      setForm(VACIO);
      recargar();
      recargarEpisodio();
    } catch (err) {
      setErrorApi(err);
    } finally {
      setEnviando(false);
    }
  };

  const ultimo = exp.signos_vitales[0];
  // Línea de tiempo armada con lo registrado en el expediente.
  const actividad = [
    { f: episodio.fecha_hora_ingreso, t: 'Ingreso registrado', a: `${episodio.recepcionista} · Recepción` },
    exp.triage && { f: exp.triage.fecha_hora, t: 'Triage y signos vitales', a: `${exp.triage.enfermero} · Enfermería` },
    ...exp.valoraciones.map((v) => ({ f: v.fecha_hora, t: 'Valoración médica', a: v.medico })),
    ...exp.estudios.map((o) => ({ f: o.fecha_solicitud, t: `Estudio solicitado: ${o.estudio}`, a: o.medico })),
    exp.egreso && { f: exp.egreso.fecha_hora, t: `Egreso: ${exp.egreso.tipo}`, a: exp.egreso.medico },
  ].filter(Boolean).sort((a, b) => String(a.f).localeCompare(String(b.f)));

  const area = (name, etq, ph, filas = 2, clase = '') => (
    <Campo etiqueta={`${etq}${name === 'observaciones' ? '' : ' *'}`} error={errores[name]} className={clase}>
      <textarea name={name} rows={filas} className={`form-control ${errores[name] ? 'is-invalid' : ''}`} placeholder={ph} value={form[name]} onChange={cambiar} disabled={cerrado || sinTriage} />
    </Campo>
  );

  return (
    <div className="row g-4">
      <div className="col-lg-8">
        {soloLectura ? (
          <Tarjeta titulo="Valoraciones registradas">
            <p className="text-muted small">Vista de solo lectura. La valoración médica la captura el médico.</p>
            <Historial lista={exp.valoraciones} />
          </Tarjeta>
        ) : (
          <>
            {sinTriage && <div className="mb-3"><Caja tipo="amarilla" titulo="ERR-05">El paciente no cuenta con una clasificación de triage registrada. Debe clasificarse antes de la valoración.</Caja></div>}
            <form onSubmit={guardar} noValidate>
              <Tarjeta titulo="Valoración inicial">
                {area('motivo_consulta', 'Motivo de consulta', 'Dolor abdominal de inicio reciente.', 2)}
                <div className="row">
                  {area('antecedentes', 'Antecedentes relevantes', 'Capturar antecedentes confirmados durante la entrevista.', 3, 'col-md-6')}
                  {area('diagnostico_preliminar', 'Diagnóstico preliminar', 'Pendiente de valoración médica.', 3, 'col-md-6')}
                  {area('indicaciones', 'Indicaciones médicas', 'Registrar las indicaciones del médico tratante.', 3, 'col-md-6')}
                  {area('observaciones', 'Observaciones', 'Agregar hallazgos de la exploración.', 3, 'col-md-6')}
                </div>
                {area('evolucion', 'Evolución clínica', 'Describir la evolución y la respuesta a la atención.', 3)}
              </Tarjeta>
              {errorApi && <div className="mt-3"><Caja tipo="roja" titulo={errorApi.codigo}>{errorApi.message}</Caja></div>}
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3">
                <small className="text-muted">Responsable de esta nota: {usuario.nombre} · {ROLES[usuario.rol]}</small>
                <BotonCargando cargando={enviando} disabled={cerrado || sinTriage} className="btn btn-teal px-4">Guardar valoración</BotonCargando>
              </div>
            </form>
            {exp.valoraciones.length > 0 && <Tarjeta titulo="Valoraciones registradas" className="mt-4"><Historial lista={exp.valoraciones} /></Tarjeta>}
          </>
        )}
      </div>

      <div className="col-lg-4 d-grid gap-4 align-content-start">
        <Tarjeta titulo="Última medición">
          {!ultimo ? <p className="text-muted mb-0">Aún no hay signos vitales registrados.</p> : (
            <>
              <p className="text-muted small">{hora(ultimo.fecha_hora)} h · {ultimo.enfermero} · Enfermero</p>
              {[
                ['Presión arterial', `${ultimo.presion_sistolica}/${ultimo.presion_diastolica} mmHg`],
                ['Frec. cardiaca / respiratoria', `${ultimo.frecuencia_cardiaca} lpm / ${ultimo.frecuencia_respiratoria} rpm`],
                ['Temperatura / SpO₂', `${ultimo.temperatura} °C / ${ultimo.saturacion_oxigeno} %`],
                ['Glucosa / dolor', `${ultimo.glucosa_capilar} mg/dL / ${ultimo.escala_dolor} de 10`],
              ].map(([k, v]) => <div key={k} className="d-flex justify-content-between py-2 border-top small"><span className="text-muted">{k}</span><strong>{v}</strong></div>)}
            </>
          )}
        </Tarjeta>
        <Tarjeta titulo="Actividad del episodio">
          {actividad.map((a, i) => (
            <div key={i} className="d-flex gap-3 mb-3"><span className="text-muted">{hora(a.f)}</span><div><div>{a.t}</div><small className="text-muted">{a.a}</small></div></div>
          ))}
        </Tarjeta>
      </div>
    </div>
  );
}

function Historial({ lista }) {
  if (lista.length === 0) return <p className="text-muted mb-0">Aún no hay valoraciones registradas.</p>;
  return [...lista].reverse().map((v) => (
    <div key={v.id_valoracion} className="border-top pt-3 mt-3">
      <div className="small text-muted mb-2">{fechaHora(v.fecha_hora)} · {v.medico}</div>
      <dl className="mb-0 small">
        <dt>Motivo de consulta</dt><dd>{v.motivo_consulta}</dd>
        <dt>Antecedentes</dt><dd>{v.antecedentes}</dd>
        <dt>Diagnóstico preliminar</dt><dd>{v.diagnostico_preliminar}</dd>
        <dt>Indicaciones médicas</dt><dd>{v.indicaciones}</dd>
        {v.observaciones && (<><dt>Observaciones</dt><dd>{v.observaciones}</dd></>)}
        <dt>Evolución clínica</dt><dd className="mb-0">{v.evolucion}</dd>
      </dl>
    </div>
  ));
}
