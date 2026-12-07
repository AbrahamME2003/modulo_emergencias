import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { INICIO } from '../navigation';
import { USE_MOCKS } from '../config';
import { BotonCargando, Campo, Caja } from '../components/UI';

export default function Login() {
  const { usuario, iniciarSesion } = useAuth();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [form, setForm] = useState({ usuario: '', contrasena: '' });
  const [errores, setErrores] = useState({});
  const [errorApi, setErrorApi] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to={INICIO[usuario.rol]} replace />;

  const cambiar = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrores({ ...errores, [e.target.name]: '' });
    setErrorApi('');
  };

  const enviar = async (e) => {
    e.preventDefault();
    const nuevos = {};
    if (!form.usuario.trim()) nuevos.usuario = 'Este campo es obligatorio.';
    if (!form.contrasena) nuevos.contrasena = 'Este campo es obligatorio.';
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return;

    setEnviando(true);
    try {
      const u = await iniciarSesion(form.usuario.trim(), form.contrasena);
      navegar(ubicacion.state?.desde || INICIO[u.rol], { replace: true });
    } catch (err) {
      setErrorApi(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="login">
      <section className="login-izq">
        <div className="d-flex align-items-center gap-2">
        <img
        src="/logoUrgencias.png"
        alt="Logo Urgencias"
        style={{ width: '36px', height: '36px', objectFit: 'contain' }}/>
        <div>
          <div className="fs-2 fw-bold">URGENCIAS</div>
            <small style={{ letterSpacing: '0.08em', color: '#8da2b5' }}>GESTIÓN HOSPITALARIA</small>
          </div>
        </div>
        <div>
          <h2>Cada atención,<br />en el lugar correcto.</h2>
          <p className="mt-4" style={{ color: '#aebdca', maxWidth: 380 }}>
            Un solo espacio para coordinar el ingreso, la atención y el egreso en emergencias.
          </p>
          <div className="login-linea" />
          <div className="d-grid gap-2">
            <span><span style={{ color: '#8da2b5' }}>01</span> &nbsp; Identifica y registra</span>
            <span><span style={{ color: '#8da2b5' }}>02</span> &nbsp; Prioriza y atiende</span>
            <span><span style={{ color: '#8da2b5' }}>03</span> &nbsp; Documenta y da seguimiento</span>
          </div>
        </div>
        <small style={{ color: '#8da2b5' }}>Solo personal autorizado · Información confidencial</small>
      </section>

      <section className="login-der">
        <form className="login-form" onSubmit={enviar} noValidate>
          <div className="login-etq mb-3">BIENVENIDO AL ÁREA DE EMERGENCIAS</div>
          <h1 className="fw-bold mb-1" style={{ fontSize: '2rem' }}>Iniciar sesión</h1>
          <p className="text-muted mb-4">Ingresa con tu cuenta institucional.</p>

          <Campo etiqueta="Usuario o correo institucional" error={errores.usuario}>
            <input name="usuario" className={`form-control ${errores.usuario ? 'is-invalid' : ''}`} placeholder="nombre@hospital.mx"
              value={form.usuario} onChange={cambiar} autoComplete="username" autoFocus />
          </Campo>
          <Campo etiqueta="Contraseña" error={errores.contrasena}>
            <input name="contrasena" type="password" className={`form-control ${errores.contrasena ? 'is-invalid' : ''}`}
              placeholder="Ingresa tu contraseña" value={form.contrasena} onChange={cambiar} autoComplete="current-password" />
          </Campo>

          {errorApi && <div className="mb-3"><Caja tipo="roja">{errorApi}</Caja></div>}

          <BotonCargando cargando={enviando} className="btn btn-teal w-100 py-2 mb-4">Ingresar al sistema</BotonCargando>

          <Caja tipo="info" titulo="Tu acceso está definido por tu rol.">
            Recepción, enfermería, medicina general o medicina de urgencias.
          </Caja>
          {USE_MOCKS && (
            <div className="mt-3"><Caja tipo="amarilla" titulo="Modo demo · credenciales ficticias">
              Usuarios: ltorres (recepción), drios (enfermería), jsoto (médico general), evargas (médico de urgencias).<br />
              Contraseña de todos: Urgencias2026
            </Caja></div>
          )}
          <p className="text-muted small mt-4">No compartas tus credenciales de acceso.</p>
        </form>
      </section>
    </div>
  );
}
