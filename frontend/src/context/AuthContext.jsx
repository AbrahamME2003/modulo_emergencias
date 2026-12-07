import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { auth } from '../api/services';
import { borrarToken, guardarToken, leerToken, registrarAlExpirar } from '../api/client';
import { useToast } from './ToastContext';

// Guarda quién inició sesión. El token JWT vive en localStorage para sobrevivir a una recarga.
const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const { avisar } = useToast();
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(Boolean(leerToken())); // ¿hay sesión por restaurar?

  const cerrarSesion = useCallback(() => {
    borrarToken();
    setUsuario(null);
  }, []);

  // Al abrir la página: si hay token, pregunta al backend quién es (GET /auth/me).
  useEffect(() => {
    if (!leerToken()) return;
    auth
      .me()
      .then((r) => setUsuario(r.data))
      .catch(() => borrarToken())
      .finally(() => setCargando(false));
  }, []);

  // Si el backend responde 401 en cualquier petición, se cierra la sesión.
  useEffect(() => {
    registrarAlExpirar(() => {
      cerrarSesion();
      avisar('warning', 'La sesión expiró. Inicie sesión de nuevo.');
    });
  }, [cerrarSesion, avisar]);

  const iniciarSesion = async (usuarioOCorreo, contrasena) => {
    const r = await auth.login(usuarioOCorreo, contrasena);
    guardarToken(r.data.token);
    setUsuario(r.data.usuario);
    return r.data.usuario;
  };

  return <AuthContext.Provider value={{ usuario, cargando, iniciarSesion, cerrarSesion }}>{children}</AuthContext.Provider>;
}
