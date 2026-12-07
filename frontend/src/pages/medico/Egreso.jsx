import { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { area, episodios } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useCargar } from '../../hooks/useCargar';
import { BotonCargando, Campo, Caja, Cargando, ErrorCarga, Etiqueta, Modal, PageHeader, Tarjeta } from '../../components/UI';
import { TIPOS_EGRESO, fechaLarga, fechaHora, idEpisodio, moneda } from '../../utils/format';
import { textoMensaje } from '../../utils/mensajes';

const CON_RECETA = ['ALTA_MEDICA', 'ALTA_VOLUNTARIA', 'REFERENCIA'];
const BORRADOR = { id_medicamento: '', dosis: '', frecuencia: '', duracion: '', indicaciones: '' };

// RF-25 a RF-27: egreso y receta. Solo el médico de urgencias (RN-17).
export default function Egreso() {
  const { id } = useParams();
  const { episodio, recargarEpisodio } = useOutletContext();
  const { usuario } = useAuth();
  const { avisar } = useToast();
  const cat = useCargar(() => area.catalogo('medicamentos'), []);
  const [tipo, setTipo] = useState('ALTA_MEDICA');
  const [resumen, setResumen] = useState('');
  const [dias, setDias] = useState('');
  const [honorario, setHonorario] = useState('');
  const [receta, setReceta] = useState([]);
  const [borrador, setBorrador] = useState(BORRADOR);
  const [errores, setErrores] = useState({});
  const [errorApi, setErrorApi] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [vista, setVista] = useState(false);
  const [resultado, setResultado] = useState(null);

  if (cat.cargando && !cat.datos) return <Cargando />;
  if (cat.error) return <ErrorCarga error={cat.error} onReintentar={cat.recargar} />;
  const medicamentos = cat.datos;
  const nombreMed = (idMed) => { const m = medicamentos.find((x) => x.id_medicamento === Number(idMed)); return m ? `${m.nombre} · ${m.presentacion}` : ''; };

  const admiteReceta = CON_RECETA.includes(tipo);
  const cerrado = episodio.estado === 'EGRESADO';

  const agregar = () => {
    const e = {};
    if (!borrador.id_medicamento) e.id_medicamento = 'Selecciona un medicamento.';
    ['dosis', 'frecuencia', 'duracion', 'indicaciones'].forEach((c) => { if (!borrador[c].trim()) e[c] = 'Obligatorio.'; });
    setErrores((p) => ({ ...p, ...e, receta: '' }));
    if (Object.keys(e).length) return;
    setReceta([...receta, { ...borrador, id_medicamento: Number(borrador.id_medicamento) }]);
    setBorrador(BORRADOR);
  };

  const confirmar = async (ev) => {
    ev.preventDefault();
    setErrorApi(null);
    const e = {};
    if (!resumen.trim()) e.resumen = 'Este campo es obligatorio.';
    if (tipo === 'HOSPITALIZACION') {
      const d = Number(dias);
      if (!Number.isInteger(d) || d < 1 || d > 365) e.dias = 'Indica los días de estancia (1 a 365).';
      if (honorario !== '' && (Number(honorario) < 1200 || Number(honorario) > 2000)) e.honorario = 'Debe estar entre $1,200 y $2,000.';
    }
    if (Object.values(borrador).some((v) => String(v).trim() !== '')) e.receta = 'Tienes un medicamento sin agregar. Usa «Agregar medicamento» o límpialo.';
    setErrores(e);
    if (Object.keys(e).length) return;

    const cuerpo = { tipo, resumen_clinico: resumen.trim() };
    if (tipo === 'HOSPITALIZACION') {
      cuerpo.dias_estancia = Number(dias);
      if (honorario !== '') cuerpo.honorario_especialista = Number(honorario);
    }
    if (admiteReceta && receta.length) cuerpo.receta = receta;

    setEnviando(true);
    try {
      const r = await episodios.egreso(id, cuerpo);
      avisar('success', textoMensaje(r.mensaje));
      (r.data.avisos || []).forEach((m) => avisar(m === 'MSG-17' ? 'info' : 'success', textoMensaje(m)));
      setResultado({ ...r.data, recetaEnviada: cuerpo.receta });
      recargarEpisodio();
    } catch (err) {
      setErrorApi(err);
    } finally {
      setEnviando(false);
    }
  };

  const ahora = new Date();
  const emitida = resultado?.egreso?.receta;

  if (resultado) {
    const rec = resultado.egreso?.receta;
    return (
      <>
        <PageHeader titulo="Egreso y receta médica" subtitulo="Registra el resultado de la atención y prepara la receta cuando corresponda." />
        <Caja tipo="verde" titulo={resultado.episodio.estado === 'EN_OBSERVACION' ? 'Paciente en observación' : 'Egreso registrado'}>
          {resultado.episodio.estado === 'EN_OBSERVACION'
            ? `El episodio ${idEpisodio(resultado.episodio.id_episodio)} sigue activo. Cuando concluya la vigilancia, registre el resultado final.`
            : `Episodio ${idEpisodio(resultado.episodio.id_episodio)} cerrado como ${TIPOS_EGRESO[resultado.egreso.tipo]}.`}
          {resultado.cuenta && <div className="mt-2">Total de la cuenta: <strong>{moneda(resultado.cuenta.total)} MXN</strong> · <Link to={`/cargos/${id}`}>Ver resumen de cargos</Link></div>}
        </Caja>
        {rec && (
          <div className="mt-4"><Tarjeta titulo="Receta médica emitida" derecha={<button className="btn btn-blanco btn-sm no-imprimir" onClick={() => window.print()}>Imprimir receta</button>}>
            <p className="text-muted small">Prescribe: {rec.medico} · Fecha de emisión: {fechaLarga(rec.fecha_emision)}</p>
            {rec.medicamentos.map((m, i) => <div key={i} className="border-top py-2"><strong>{m.nombre} {m.presentacion}</strong><div className="small">Dosis: {m.dosis} · Frecuencia: {m.frecuencia} · Duración: {m.duracion}</div><div className="small text-muted">{m.indicaciones}</div></div>)}
          </Tarjeta></div>
        )}
      </>
    );
  }

  return (
    <form onSubmit={confirmar} noValidate>
      <PageHeader titulo="Egreso y receta médica" subtitulo="Registra el resultado de la atención y prepara la receta cuando corresponda." />
      {cerrado && <div className="mb-3"><Caja tipo="amarilla">Este episodio ya fue egresado; no se pueden registrar más datos.</Caja></div>}
      {episodio.estado === 'EN_OBSERVACION' && <div className="mb-3"><Caja tipo="info">El paciente está en observación. Registre aquí el resultado final de la atención.</Caja></div>}

      <div className="row g-4">
        <div className="col-lg-6">
          <Tarjeta titulo="Resultado de la atención *">
            <div className="row g-2 mb-3">
              {Object.entries(TIPOS_EGRESO).map(([k, etq]) => (
                <div className="col-6" key={k}>
                  <label className={`d-flex align-items-center gap-2 p-2 rounded ${tipo === k ? 'caja-verde border border-success' : 'bg-light'}`} style={{ cursor: 'pointer' }}>
                    <input type="radio" name="tipo" className="form-check-input mt-0" checked={tipo === k} onChange={() => setTipo(k)} /> {etq}
                  </label>
                </div>
              ))}
            </div>
            <Campo etiqueta="Resumen clínico e indicaciones de egreso *" error={errores.resumen}>
              <textarea rows={3} maxLength={1000} className={`form-control ${errores.resumen ? 'is-invalid' : ''}`} value={resumen} onChange={(e) => { setResumen(e.target.value); setErrores({ ...errores, resumen: '' }); }}
                placeholder="Captura el resumen final de la atención y las indicaciones de seguimiento." />
            </Campo>
            {tipo === 'HOSPITALIZACION' && (
              <div className="row">
                <Campo etiqueta="Días de estancia *" error={errores.dias} className="col-md-6"><input type="number" min="1" className={`form-control ${errores.dias ? 'is-invalid' : ''}`} value={dias} onChange={(e) => setDias(e.target.value)} /></Campo>
                <Campo etiqueta="Honorario de especialista · opcional" error={errores.honorario} className="col-md-6"><input type="number" className={`form-control ${errores.honorario ? 'is-invalid' : ''}`} placeholder="1200 a 2000" value={honorario} onChange={(e) => setHonorario(e.target.value)} /></Campo>
              </div>
            )}
            <div className="row">
              <Campo etiqueta="Médico responsable" className="col-md-6"><input className="form-control" readOnly value={usuario.nombre} /></Campo>
              <Campo etiqueta="Fecha y hora · automáticas" className="col-md-6"><input className="form-control" readOnly value={fechaHora(ahora)} /></Campo>
            </div>
            {episodio.espacio && tipo !== 'OBSERVACION' && <p className="text-muted small mb-1">Al retirar al paciente de {episodio.espacio}, el espacio pasará a En limpieza.</p>}
            <small style={{ color: 'var(--teal)' }}>Solo el médico de urgencias registra el egreso.</small>
          </Tarjeta>
        </div>

        <div className="col-lg-6">
          <Tarjeta titulo="Receta médica" derecha={<Etiqueta clase="gris">Borrador</Etiqueta>}>
            {!admiteReceta ? (
              <p className="text-muted mb-0">No corresponde emitir receta en un egreso por {TIPOS_EGRESO[tipo].toLowerCase()}.</p>
            ) : (
              <>
                <p className="text-muted small">Complete los campos antes de emitir la receta. La receta es opcional.</p>
                <Campo etiqueta="Medicamento *" error={errores.id_medicamento}>
                  <select className={`form-select ${errores.id_medicamento ? 'is-invalid' : ''}`} value={borrador.id_medicamento} onChange={(e) => setBorrador({ ...borrador, id_medicamento: e.target.value })}>
                    <option value="">Seleccionar medicamento</option>
                    {medicamentos.map((m) => <option key={m.id_medicamento} value={m.id_medicamento}>{m.nombre} · {m.presentacion}</option>)}
                  </select>
                </Campo>
                <div className="row">
                  {[['dosis', 'Dosis *', 'Indicar dosis'], ['frecuencia', 'Frecuencia *', 'Indicar frecuencia'], ['duracion', 'Duración *', 'Indicar duración']].map(([c, etq, ph]) => (
                    <Campo key={c} etiqueta={etq} error={errores[c]} className="col-md-4"><input maxLength={50} className={`form-control ${errores[c] ? 'is-invalid' : ''}`} placeholder={ph} value={borrador[c]} onChange={(e) => setBorrador({ ...borrador, [c]: e.target.value })} /></Campo>
                  ))}
                </div>
                <Campo etiqueta="Indicaciones *" error={errores.indicaciones}>
                  <textarea rows={2} maxLength={255} className={`form-control ${errores.indicaciones ? 'is-invalid' : ''}`} placeholder="Captura las indicaciones específicas del médico." value={borrador.indicaciones} onChange={(e) => setBorrador({ ...borrador, indicaciones: e.target.value })} />
                </Campo>
                {errores.receta && <div className="campo-error mb-2">{errores.receta}</div>}
                {receta.map((m, i) => (
                  <div key={i} className="d-flex justify-content-between border-top py-2 small">
                    <span><strong>{nombreMed(m.id_medicamento)}</strong> · {m.dosis}, {m.frecuencia}, {m.duracion}</span>
                    <button type="button" className="enlace-accion rojo" onClick={() => setReceta(receta.filter((_, j) => j !== i))}>Quitar</button>
                  </div>
                ))}
                <p className="mt-3 mb-1 small"><strong>Prescribe:</strong> {usuario.nombre}</p>
                <p className="text-muted small">Fecha de emisión: {fechaLarga(ahora)}</p>
                <div className="d-flex gap-2">
                  <button type="button" className="btn btn-blanco flex-fill" onClick={agregar}>Agregar medicamento</button>
                  <button type="button" className="btn btn-blanco flex-fill" onClick={() => setVista(true)} disabled={!receta.length}>Vista previa</button>
                </div>
              </>
            )}
          </Tarjeta>
        </div>
      </div>

      {tipo === 'OBSERVACION' && <div className="mt-4"><Caja tipo="amarilla">La observación se registra como tipo de egreso, pero mantiene al paciente en vigilancia: el episodio continúa activo y no se genera la cuenta final ni la receta.</Caja></div>}
      {errorApi && <div className="mt-3"><Caja tipo="roja" titulo={errorApi.codigo}>{errorApi.message}{Array.isArray(errorApi.detalles) && <ul className="mb-0">{errorApi.detalles.map((d, i) => <li key={i}>{d.problema}</li>)}</ul>}</Caja></div>}
      <div className="d-flex justify-content-end mt-4"><BotonCargando cargando={enviando} disabled={cerrado} className="btn btn-teal px-5 py-2">{receta.length && admiteReceta ? 'Confirmar egreso y emitir receta' : 'Confirmar egreso'}</BotonCargando></div>

      {vista && (
        <Modal titulo="Vista previa de la receta" onCerrar={() => setVista(false)} pie={<button type="button" className="btn btn-blanco" onClick={() => setVista(false)}>Cerrar</button>}>
          <p className="text-muted small">{episodio.paciente} · {idEpisodio(episodio.id_episodio)}</p>
          {receta.map((m, i) => <div key={i} className="border-top py-2"><strong>{nombreMed(m.id_medicamento)}</strong><div className="small">Dosis: {m.dosis} · Frecuencia: {m.frecuencia} · Duración: {m.duracion}</div><div className="small text-muted">{m.indicaciones}</div></div>)}
          <p className="small mt-3 mb-0">Prescribe: {usuario.nombre} · Fecha de emisión: {fechaLarga(ahora)}</p>
        </Modal>
      )}
    </form>
  );
}
