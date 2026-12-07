import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { pacientes } from '../../api/services';
import { useToast } from '../../context/ToastContext';
import { BotonCargando, Campo, Caja, Cargando, ErrorCarga, Etiqueta, PageHeader, Tarjeta } from '../../components/UI';
import { idPaciente } from '../../utils/format';
import { textoMensaje } from '../../utils/mensajes';

const REGEX_CURP = /^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/;
const VACIO = { nombre: '', apellido_paterno: '', apellido_materno: '', edad: '', sexo: '', curp: '', telefono: '', familiar: '' };
const OBLIG = 'Este campo es obligatorio.';

// Una sola pantalla para "Registrar paciente" (sin :id) y "Actualizar paciente" (con :id).
export default function PacienteForm() {
  const { id } = useParams();
  const editando = Boolean(id);
  const navegar = useNavigate();
  const { avisar } = useToast();
  const [form, setForm] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState(null); // { titulo, texto, idExistente }
  const [guardado, setGuardado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [carga, setCarga] = useState({ cargando: editando, error: null });

  useEffect(() => {
    if (!editando) return;
    pacientes.obtener(id)
      .then((r) => {
        const p = r.data;
        setForm({ nombre: p.nombre, apellido_paterno: p.apellido_paterno, apellido_materno: p.apellido_materno || '', edad: String(p.edad), sexo: p.sexo, curp: p.curp, telefono: p.telefono_contacto, familiar: p.familiar_responsable });
        setCarga({ cargando: false, error: null });
      })
      .catch((e) => setCarga({ cargando: false, error: e }));
  }, [id, editando]);

  const cambiar = (e) => {
    let { name, value } = e.target;
    if (name === 'curp') value = value.toUpperCase().replace(/\s/g, '');
    setForm({ ...form, [name]: value });
    setErrores({ ...errores, [name]: '' });
    setGuardado(false);
  };

  // Validación en el navegador (comodidad del usuario). El backend vuelve a validar todo.
  function validar() {
    const e = {};
    if (!form.nombre.trim()) e.nombre = OBLIG;
    if (!form.apellido_paterno.trim()) e.apellido_paterno = OBLIG;
    const edad = Number(form.edad);
    if (form.edad === '') e.edad = OBLIG;
    else if (!Number.isInteger(edad) || edad < 0 || edad > 120) e.edad = 'Ingresa una edad entre 0 y 120.';
    if (!form.sexo) e.sexo = OBLIG;
    if (!form.curp) e.curp = OBLIG;
    else if (!REGEX_CURP.test(form.curp)) e.curp = 'La CURP debe tener 18 caracteres con formato válido.';
    const tel = form.telefono.replace(/[\s-]/g, '');
    if (!tel) e.telefono = OBLIG;
    else if (!/^\d{10}$/.test(tel)) e.telefono = 'El teléfono debe tener 10 dígitos.';
    if (!form.familiar.trim()) e.familiar = OBLIG;
    return e;
  }

  const enviar = async (ev) => {
    ev.preventDefault();
    setErrorGeneral(null);
    const e = validar();
    setErrores(e);
    if (Object.keys(e).length) {
      return setErrorGeneral({ titulo: 'Revisa los datos', texto: 'No se pudo registrar al paciente. Verifique que todos los campos obligatorios estén completos.' });
    }
    const payload = {
      nombre: form.nombre.trim(),
      apellido_paterno: form.apellido_paterno.trim(),
      apellido_materno: form.apellido_materno.trim() || null,
      edad: Number(form.edad),
      sexo: form.sexo,
      curp: form.curp,
      telefono_contacto: form.telefono.replace(/[\s-]/g, ''),
      familiar_responsable: form.familiar.trim(),
    };
    setEnviando(true);
    try {
      if (editando) {
        const r = await pacientes.actualizar(id, payload);
        setGuardado(true);
        avisar('success', textoMensaje(r.mensaje));
      } else {
        const r = await pacientes.crear(payload);
        avisar('success', textoMensaje(r.mensaje));
        navegar(`/pacientes?sel=${r.data.id_paciente}`);
      }
    } catch (err) {
      // Pasa los problemas que reporta el backend a cada campo.
      const porCampo = {};
      (Array.isArray(err.detalles) ? err.detalles : []).forEach((d) => {
        const campo = d.campo === 'telefono_contacto' ? 'telefono' : d.campo === 'familiar_responsable' ? 'familiar' : d.campo;
        if (campo) porCampo[campo] = d.problema;
      });
      setErrores(porCampo);
      setErrorGeneral({ titulo: 'Revisa los datos', texto: err.message, idExistente: err.detalles?.id_paciente_existente });
    } finally {
      setEnviando(false);
    }
  };

  if (carga.cargando) return <Cargando />;
  if (carga.error) return <ErrorCarga error={carga.error} />;

  const inv = (c) => (errores[c] ? 'is-invalid' : '');

  return (
    <form onSubmit={enviar} noValidate>
      <PageHeader
        titulo={editando ? 'Actualizar paciente' : 'Registrar paciente'}
        subtitulo={editando ? 'Modifica los datos demográficos y de contacto del paciente seleccionado.' : 'Crea el registro del paciente antes de abrir un episodio.'}
        acciones={<Etiqueta clase="teal">{editando ? idPaciente(id) : 'Paciente nuevo'}</Etiqueta>}
      />
      <div className="row g-4">
        <div className="col-lg-8">
          <Tarjeta titulo="Datos personales">
            <p className="text-muted small">Los campos con * son obligatorios.</p>
            <Campo etiqueta="Nombre(s) *" error={errores.nombre}>
              <input name="nombre" className={`form-control ${inv('nombre')}`} value={form.nombre} onChange={cambiar} maxLength={60} />
            </Campo>
            <div className="row">
              <Campo etiqueta="Apellido paterno *" error={errores.apellido_paterno} className="col-md-6">
                <input name="apellido_paterno" className={`form-control ${inv('apellido_paterno')}`} value={form.apellido_paterno} onChange={cambiar} maxLength={60} />
              </Campo>
              <Campo etiqueta="Apellido materno" error={errores.apellido_materno} className="col-md-6">
                <input name="apellido_materno" className={`form-control ${inv('apellido_materno')}`} value={form.apellido_materno} onChange={cambiar} maxLength={60} />
              </Campo>
            </div>
            <div className="row">
              <Campo etiqueta="Edad *" error={errores.edad} className="col-md-6">
                <input name="edad" type="number" min="0" max="120" className={`form-control ${inv('edad')}`} value={form.edad} onChange={cambiar} />
              </Campo>
              <Campo etiqueta="Sexo *" error={errores.sexo} className="col-md-6">
                <select name="sexo" className={`form-select ${inv('sexo')}`} value={form.sexo} onChange={cambiar}>
                  <option value="">Seleccionar</option>
                  <option value="F">Femenino</option>
                  <option value="M">Masculino</option>
                </select>
              </Campo>
            </div>
            <Campo etiqueta="CURP *" error={errores.curp}>
              <input name="curp" className={`form-control ${inv('curp')}`} placeholder="Ingresa los 18 caracteres" value={form.curp} onChange={cambiar} maxLength={18} />
            </Campo>
            <div className="row">
              <Campo etiqueta="Teléfono de contacto *" error={errores.telefono} className="col-md-6">
                <input name="telefono" inputMode="tel" className={`form-control ${inv('telefono')}`} placeholder="55 5555 0101" value={form.telefono} onChange={cambiar} />
              </Campo>
              <Campo etiqueta="Familiar responsable *" error={errores.familiar} className="col-md-6">
                <input name="familiar" className={`form-control ${inv('familiar')}`} value={form.familiar} onChange={cambiar} maxLength={100} />
              </Campo>
            </div>
          </Tarjeta>
        </div>

        <div className="col-lg-4 d-grid gap-3 align-content-start">
          <Tarjeta titulo={editando ? 'Antes de guardar' : 'Antes de continuar'}>
            {editando ? (
              <ol className="ps-3 mb-0 text-muted"><li>Verifica la identidad del paciente.</li><li>Modifica solo los datos que cambiaron.</li><li>El identificador y los episodios del paciente se conservan sin cambios.</li></ol>
            ) : (
              <ol className="ps-3 mb-0 text-muted"><li>Busca al paciente para evitar registros duplicados.</li><li>Completa sus datos personales.</li><li>Guarda el registro y después crea el ingreso a emergencias.</li></ol>
            )}
          </Tarjeta>
          {errorGeneral && (
            <Caja tipo="roja" titulo={errorGeneral.titulo}>
              {errorGeneral.texto}
              {errorGeneral.idExistente > 0 && <div className="mt-2"><Link to={`/pacientes?sel=${errorGeneral.idExistente}`}>Ver ficha del paciente existente</Link></div>}
            </Caja>
          )}
          {guardado && <Caja tipo="verde" titulo="Cambios guardados">Datos del paciente actualizados con éxito.</Caja>}
        </div>
      </div>

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mt-4">
        <small className="text-muted" style={{ maxWidth: 320 }}>
          {editando ? 'Se registran el usuario, la fecha y la hora de la modificación.' : 'La fecha y hora del ingreso se generan al crear el episodio, no al registrar al paciente.'}
        </small>
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-blanco px-4" onClick={() => navegar('/pacientes')}>{guardado ? 'Volver' : 'Cancelar'}</button>
          <BotonCargando cargando={enviando} className="btn btn-teal px-4">{editando ? 'Guardar cambios' : 'Guardar paciente'}</BotonCargando>
        </div>
      </div>
    </form>
  );
}
