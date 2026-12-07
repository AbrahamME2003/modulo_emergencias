import { useCallback, useEffect, useState } from 'react';
import { area } from '../api/services';
import { useAuth } from '../context/AuthContext';

// El backend no tiene un endpoint "listar episodios activos", así que se arma con dos consultas:
//  - /lista-espera  (pendientes de triage + en espera)  → solo enfermería y médicos
//  - /espacios      (pacientes con camilla o cubículo)   → todos los roles
export function useEpisodiosActivos() {
  const { usuario } = useAuth();
  const [estado, setEstado] = useState({ episodios: [], cargando: true, error: null });

  const cargar = useCallback(async () => {
    setEstado((s) => ({ ...s, cargando: true, error: null }));
    try {
      const mapa = new Map();
      if (usuario.rol !== 'RECEPCIONISTA') {
        const l = (await area.listaEspera()).data;
        [...l.pendientes_triage, ...l.en_espera].forEach((e) =>
          mapa.set(e.id_episodio, {
            id_episodio: e.id_episodio, paciente: e.paciente, motivo: e.motivo_ingreso, estado: e.estado,
            nivel: e.nivel ?? null, espacio: e.espacio ?? null,
          })
        );
      }
      const esp = (await area.espacios()).data.espacios;
      esp.filter((x) => x.id_episodio).forEach((x) => {
        const previo = mapa.get(x.id_episodio);
        mapa.set(x.id_episodio, { ...(previo || { id_episodio: x.id_episodio, paciente: x.paciente, motivo: '—', estado: 'EN_ATENCION', nivel: null }), espacio: x.clave });
      });
      setEstado({ episodios: [...mapa.values()].sort((a, b) => a.id_episodio - b.id_episodio), cargando: false, error: null });
    } catch (error) {
      setEstado({ episodios: [], cargando: false, error });
    }
  }, [usuario.rol]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  return { ...estado, recargar: cargar };
}
