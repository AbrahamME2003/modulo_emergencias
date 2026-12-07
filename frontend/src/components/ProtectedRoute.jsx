import { Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { INICIO } from '../navigation';
import { Cargando } from './UI';

// Protege las rutas: sin sesión → /login; con sesión pero rol no permitido → su pantalla de inicio.
// (El backend vuelve a validar el rol en cada petición; esto solo evita mostrar pantallas que no le tocan.)
export default function ProtectedRoute({ roles }) {
  const { usuario, cargando } = useAuth();
  const ubicacion = useLocation();
  const contexto = useOutletContext(); // reenvía el contexto del episodio a las rutas hijas

  if (cargando) return <Cargando texto="Restaurando sesión…" />;
  if (!usuario) return <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />;
  if (roles && !roles.includes(usuario.rol)) return <Navigate to={INICIO[usuario.rol]} replace />;
  return <Outlet context={contexto} />;
}
