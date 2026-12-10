import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { INICIO } from './navigation';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import EpisodioShell from './components/EpisodioShell';
import SelectorEpisodio from './components/SelectorEpisodio';
import Login from './pages/Login';
import PacientesList from './pages/recepcion/PacientesList';
import PacienteForm from './pages/recepcion/PacienteForm';
import NuevoIngreso from './pages/recepcion/NuevoIngreso';
import Cargos from './pages/recepcion/Cargos';
import Prioridad from './pages/enfermeria/Prioridad';
import Triage from './pages/enfermeria/Triage';
import Espacios from './pages/enfermeria/Espacios';
import Valoracion from './pages/medico/Valoracion';
import Estudios from './pages/medico/Estudios';
import Recursos from './pages/medico/Recursos';
import Egreso from './pages/medico/Egreso';
import Reportes from './pages/medico/Reportes';

const REC = ['RECEPCIONISTA'];
const ENF = ['ENFERMERO'];
const MED = ['MEDICO_GENERAL', 'MEDICO_URGENCIAS'];
const URG = ['MEDICO_URGENCIAS'];

function Inicio() {
  const { usuario } = useAuth();
  return <Navigate to={usuario ? INICIO[usuario.rol] : '/login'} replace />;
}

// Cada <ProtectedRoute roles=[...]> agrupa las pantallas que puede ver ese rol (RN-19).
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<Inicio />} />

          <Route element={<ProtectedRoute roles={REC} />}>
            <Route path="pacientes" element={<PacientesList />} />
            <Route path="pacientes/nuevo" element={<PacienteForm />} />
            <Route path="pacientes/:id/editar" element={<PacienteForm />} />
            <Route path="pacientes/:id/ingreso" element={<NuevoIngreso />} />
          </Route>

          <Route element={<ProtectedRoute roles={[...REC, ...URG]} />}>
            <Route path="cargos" element={<SelectorEpisodio titulo="Resumen de cargos" subtitulo="Elige el episodio para consultar su cuenta." destino={(id) => `/cargos/${id}`} textoAccion="Ver cargos" porPaciente />} />
            <Route path="cargos/:id" element={<Cargos />} />
          </Route>

          <Route element={<ProtectedRoute roles={ENF} />}>
            <Route path="prioridad" element={<Prioridad />} />
            <Route path="espacios" element={<Espacios />} />
            <Route path="triage" element={<SelectorEpisodio titulo="Triage y signos vitales" subtitulo="Elige el paciente a clasificar o medir." destino={(id) => `/episodios/${id}/triage`} textoAccion="Abrir" />} />
          </Route>

          <Route element={<ProtectedRoute roles={[...ENF, ...MED]} />}>
            <Route path="estudios" element={<SelectorEpisodio titulo="Estudios del episodio" subtitulo="Elige el paciente para consultar o solicitar estudios." destino={(id) => `/episodios/${id}/estudios`} />} />
            <Route path="recursos" element={<SelectorEpisodio titulo="Medicamentos e insumos" subtitulo="Elige el paciente para registrar los recursos utilizados." destino={(id) => `/episodios/${id}/recursos`} />} />
          </Route>

          <Route element={<ProtectedRoute roles={MED} />}>
            <Route path="atencion" element={<SelectorEpisodio titulo="Atención médica" subtitulo="Elige el paciente a valorar." destino={(id) => `/episodios/${id}/valoracion`} />} />
          </Route>

          <Route element={<ProtectedRoute roles={URG} />}>
            <Route path="egreso" element={<SelectorEpisodio titulo="Egreso y receta médica" subtitulo="Elige el paciente para registrar su egreso." destino={(id) => `/episodios/${id}/egreso`} />} />
            <Route path="reportes" element={<Reportes />} />
          </Route>

          {/* Pantallas de un episodio: el encabezado del paciente se carga una vez en EpisodioShell. */}
          <Route path="episodios/:id" element={<EpisodioShell />}>
            <Route element={<ProtectedRoute roles={ENF} />}><Route path="triage" element={<Triage />} /></Route>
            <Route element={<ProtectedRoute roles={[...ENF, ...MED]} />}>
              <Route path="valoracion" element={<Valoracion />} />
              <Route path="estudios" element={<Estudios />} />
              <Route path="recursos" element={<Recursos />} />
            </Route>
            <Route element={<ProtectedRoute roles={URG} />}><Route path="egreso" element={<Egreso />} /></Route>
          </Route>

          <Route path="*" element={<Inicio />} />
        </Route>
      </Route>
    </Routes>
  );
}
