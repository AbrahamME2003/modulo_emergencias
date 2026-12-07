import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { MENU, migas } from '../navigation';
import { ROLES } from '../utils/format';
import { USE_MOCKS } from '../config';

// Marco común de todas las pantallas: barra lateral oscura + barra superior.
export default function Layout() {
  const { usuario, cerrarSesion } = useAuth();
  const { pathname } = useLocation();
  const navegar = useNavigate();
  const [enLinea, setEnLinea] = useState(navigator.onLine);

  useEffect(() => {
    const on = () => setEnLinea(true);
    const off = () => setEnLinea(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const salir = () => {
    cerrarSesion();
    navegar('/login', { replace: true });
  };

  const items = MENU[usuario.rol] || [];

  return (
    <div className="app-marco">
      <aside className="lateral">
    <div className="lateral-marca d-flex align-items-center gap-2">
      <img
        src="/logoUrgencias.png"
        alt="Logo Urgencias"
        style={{ width: '36px', height: '36px', objectFit: 'contain', flexShrink: 0 }}
      />
      <div>
        <Link to="/" className="marca-nombre d-block">URGENCIAS</Link>
        <div className="marca-sub">GESTIÓN HOSPITALARIA</div>
      </div>
    </div>
        <div className="lateral-seccion">ÁREA DE EMERGENCIAS</div>
        <nav className="lateral-menu">
          {items.map((item, i) => (
            <NavLink key={item.ruta} to={item.ruta} className={() => `lateral-item ${item.patron.test(pathname) ? 'activo' : ''}`}>
              <span className="lateral-num">{String(i + 1).padStart(2, '0')}</span> {item.texto}
            </NavLink>
          ))}
        </nav>
        <div className="lateral-pie">
          <div className="lateral-seccion mb-1">ACCESO RESTRINGIDO</div>
          <div className="lateral-rol">{ROLES[usuario.rol]}</div>
          <button type="button" className="lateral-salir" onClick={salir}>Cerrar sesión</button>
        </div>
      </aside>

      <div className="contenido">
        <header className="barra-superior">
          <div className="migas">{migas(pathname).join(' / ')}</div>
          <div className="d-flex align-items-center gap-4">
            <span className={enLinea ? 'estado-linea' : 'estado-linea fuera'}>● {enLinea ? 'En línea' : 'Sin conexión'}</span>
            <div className="text-end lh-sm">
              <div className="fw-semibold">{usuario.nombre}</div>
              <small className="text-muted">{ROLES[usuario.rol]}</small>
            </div>
          </div>
        </header>
        {USE_MOCKS && <div className="banner-demo">MODO DEMO · Datos ficticios en memoria; no se está usando el backend ni la base de datos.</div>}
        <main className="pagina">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
