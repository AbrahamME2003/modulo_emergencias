import { useCallback, useEffect, useRef, useState } from 'react';

// Ejecuta una función async (una petición) al abrir la pantalla y guarda
// { respuesta, cargando, error }. "recargar()" la vuelve a ejecutar.
// "respuesta" es lo que devuelve la API: { data, mensaje, advertencias }.
export function useCargar(funcion, dependencias = []) {
  const [estado, setEstado] = useState({ respuesta: null, cargando: true, error: null });
  const vivo = useRef(true);

  const ejecutar = useCallback(async () => {
    setEstado((s) => ({ ...s, cargando: true, error: null }));
    try {
      const respuesta = await funcion();
      if (vivo.current) setEstado({ respuesta, cargando: false, error: null });
    } catch (error) {
      if (vivo.current) setEstado({ respuesta: null, cargando: false, error });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencias);

  useEffect(() => {
    vivo.current = true;
    ejecutar();
    return () => {
      vivo.current = false;
    };
  }, [ejecutar]);

  return { ...estado, datos: estado.respuesta?.data ?? null, recargar: ejecutar };
}

// Convierte un error de la API en texto legible (incluye los campos con problema, si vienen).
export function textoError(e) {
  if (!e) return '';
  let texto = e.message || 'Ocurrió un problema. Intente nuevamente.';
  if (Array.isArray(e.detalles) && e.detalles.length) {
    texto += ` (${e.detalles.map((d) => d.problema).join('; ')})`;
  }
  return texto;
}
