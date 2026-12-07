import { useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { episodios } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useCargar } from '../../hooks/useCargar';
import { BotonCargando, Campo, Caja, Cargando, PageHeader, Tarjeta } from '../../components/UI';
import { NIVELES, ORDEN_NIVELES, fechaHora, hora } from '../../utils/format';
import { textoMensaje } from '../../utils/mensajes';

const CAMPOS = [
  { n: 'pa', etq: 'Presión arterial · mmHg', ph: '120 / 80' },
  { n: 'fc', etq: 'Frec. cardiaca · lpm', ph: '82' },
  { n: 'fr', etq: 'Frec. respiratoria · rpm', ph: '18' },
  { n: 'temp', etq: 'Temperatura · °C', ph: '36.8' },
  { n: 'spo2', etq: 'Saturación O₂ · %', ph: '98' },
  { n: 'glu', etq: 'Glucosa capilar · mg/dL', ph: '96' },
  { n: 'dolor', etq: 'Escala de dolor · 0 a 10', ph: '4' },
];
const VACIO = { pa: '', fc: '', fr: '', temp: '', spo2: '', glu: '', dolor: '' };

// Convierte el formulario (texto) en el cuerpo que espera POST /episodios/:id/signos.
function armarSignos(f) {
  const errores = {};
  const pa = f.pa.match(/^\s*(\d{2,3})\s*[/\-]\s*(\d{2,3})\s*$/);
  if (!pa) errores.pa = 'Usa el formato 120 / 80.';
  const num = (campo, entero = true) => {
    const v = Number(f[campo]);
    if (f[campo].trim() === '' || Number.isNaN(v) || (entero && !Number.isInteger(v))) { errores[campo] = entero ? 'Número entero.' : 'Número válido.'; return null; }
    return v;
  };
  const datos = {
    presion_sistolica: pa ? Number(pa[1]) : null, presion_diastolica: pa ? Number(pa[2]) : null,
    frecuencia_cardiaca: num('fc'), frecuencia_respiratoria: num('fr'), temperatura: num('temp', false),
    saturacion_oxigeno: num('spo2'), glucosa_capilar: num('glu'), escala_dolor: num('dolor'),
  };
  return { datos, errores };
}

export default function Triage() {
  const { id } = useParams();
  const { episodio, recargarEpisodio } = useOutletContext();
  const { usuario } = useAuth();
  const { avisar } = useToast();
  const navegar = useNavigate();
  const historial = useCargar(() => episodios.signos(id), [id]);
  const [nivel, setNivel] = useState(episodio.triage_nivel || '');
  const [form, setForm] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [errorApi, setErrorApi] = useState(null);
  const [enviando, setEnviando] = useState(false);

  const cambiar = (e) => { setForm({ ...form, [e.target.name]: e.target.value }); setErrores({ ...errores, [e.target.name]: '' }); };

  const guardar = async (ev) => {
    ev.preventDefault();
    setErrorApi(null);
    const hayMedicion = Object.values(form).some((v) => v.trim() !== '');
    const e = {};
    if (!nivel) e.nivel = 'Selecciona un nivel de prioridad.';
    const signos = hayMedicion ? armarSignos(form) : null;
    if (signos) Object.assign(e, signos.errores);
    setErrores(e);
    if (Object.keys(e).length) return;

    setEnviando(true);
    try {
      if (nivel !== episodio.triage_nivel) {
        const r = await episodios.triage(id, nivel);
        avisar('success', textoMensaje(r.mensaje));
      }
      if (signos) {
        const r = await episodios.registrarSignos(id, signos.datos);
        avisar('success', textoMensaje(r.mensaje));
      }
      if (!signos && nivel === episodio.triage_nivel) avisar('info', 'No hay cambios que guardar.');
      setForm(VACIO);
      recargarEpisodio();
      historial.recargar();
    } catch (err) {
      setErrorApi(err);
      recargarEpisodio();
    } finally {
      setEnviando(false);
    }
  };

  const filas = historial.datos || [];

  return (
    <form onSubmit={guardar} noValidate>
      <PageHeader titulo="Triage y signos vitales" subtitulo="Registra la valoración inicial y conserva el historial de mediciones." />
      <div className="row g-4">
        <div className="col-lg-4">
          <Tarjeta titulo="Nivel de prioridad *">
            <p className="text-muted small">Selecciona un solo nivel.</p>
            {ORDEN_NIVELES.map((k) => (
              <button type="button" key={k} className={`nivel-opcion ${NIVELES[k].clase} ${nivel === k ? 'elegido' : ''}`}
                onClick={() => { setNivel(k); setErrores({ ...errores, nivel: '' }); }} aria-pressed={nivel === k}>
                <span><strong>{NIVELES[k].etiqueta}</strong><small>Referencia: {NIVELES[k].referencia}</small></span>
                <span className="nivel-radio" />
              </button>
            ))}
            {errores.nivel && <div className="campo-error">{errores.nivel}</div>}
            <small className="text-muted">Clasificación a cargo de enfermería.</small>
          </Tarjeta>
        </div>

        <div className="col-lg-8 d-grid gap-4 align-content-start">
          <Tarjeta titulo="Nueva medición de signos vitales">
            <p className="text-muted small">{fechaHora(new Date())} · {usuario.nombre}</p>
            <div className="row">
              {CAMPOS.map((c) => (
                <Campo key={c.n} etiqueta={c.etq} error={errores[c.n]} className="col-md-4">
                  <input name={c.n} className={`form-control ${errores[c.n] ? 'is-invalid' : ''}`} placeholder={c.ph} value={form[c.n]} onChange={cambiar} inputMode="decimal" />
                </Campo>
              ))}
              <div className="col-md-8 text-muted small align-self-center">
                La clasificación se registra por criterio clínico.<br />El sistema no asigna el nivel automáticamente.
              </div>
            </div>
          </Tarjeta>

          <Tarjeta titulo="Historial del episodio">
            {historial.cargando && !historial.datos ? <Cargando /> : filas.length === 0 ? (
              <p className="text-muted mb-0">Aún no hay mediciones registradas.</p>
            ) : (
              <div className="table-responsive">
                <table className="table tabla mb-0">
                  <thead><tr><th>Hora</th><th>PA</th><th>FC</th><th>FR</th><th>Temp.</th><th>SpO₂</th><th>Gluc.</th><th>Dolor</th><th>Registró</th></tr></thead>
                  <tbody>
                    {filas.map((s) => (
                      <tr key={s.id_signos}>
                        <td>{hora(s.fecha_hora)}</td><td>{s.presion_sistolica}/{s.presion_diastolica}</td><td>{s.frecuencia_cardiaca}</td><td>{s.frecuencia_respiratoria}</td>
                        <td>{s.temperatura}</td><td>{s.saturacion_oxigeno} %</td><td>{s.glucosa_capilar}</td><td>{s.escala_dolor}/10</td><td className="text-muted">{s.enfermero}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Tarjeta>
        </div>
      </div>

      {errorApi && <div className="mt-3"><Caja tipo="roja" titulo={errorApi.codigo}>{errorApi.message}</Caja></div>}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mt-4">
        <small className="text-muted">Autor: {usuario.nombre} · Enfermero<br />Cada medición conserva fecha, hora y responsable.</small>
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-blanco px-4" onClick={() => navegar('/prioridad')}>Cancelar</button>
          <BotonCargando cargando={enviando} className="btn btn-teal px-4">Guardar triage y medición</BotonCargando>
        </div>
      </div>
    </form>
  );
}
