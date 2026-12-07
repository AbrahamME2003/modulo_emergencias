import { createContext, useCallback, useContext, useState } from 'react';

// Avisos temporales (esquina superior derecha): éxito, error, advertencia o información.
const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [avisos, setAvisos] = useState([]);

  const quitar = useCallback((id) => setAvisos((a) => a.filter((x) => x.id !== id)), []);
  // tipo: 'success' | 'danger' | 'warning' | 'info'
  const avisar = useCallback(
    (tipo, texto) => {
      if (!texto) return;
      const id = Date.now() + Math.random();
      setAvisos((a) => [...a, { id, tipo, texto }]);
      setTimeout(() => quitar(id), tipo === 'danger' || tipo === 'warning' ? 8000 : 5000);
    },
    [quitar]
  );

  return (
    <ToastContext.Provider value={{ avisar }}>
      {children}
      <div className="toast-pila" role="status" aria-live="polite">
        {avisos.map((a) => (
          <div key={a.id} className={`toast-aviso toast-${a.tipo}`}>
            <span>{a.texto}</span>
            <button type="button" className="btn-close btn-close-sm" aria-label="Cerrar" onClick={() => quitar(a.id)} />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
