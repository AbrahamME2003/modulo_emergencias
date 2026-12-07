# Frontend · Módulo de Emergencias

React 18 + Vite + React Router 6 + Bootstrap 5 + Fetch API. Vive en la carpeta `frontend/` del repositorio.

## 1. Requisitos (instalar una sola vez)
- **Node.js 20 LTS** (incluye npm): https://nodejs.org
- **Git**: https://git-scm.com
- **Visual Studio Code**
- Para usar el backend real: **MySQL 8** con la base `emergencias_bd` (script `bd/emergencias_bd.sql`) y el backend encendido (ver `backend/README.md`).

Verifica en PowerShell o en la terminal de VS Code (Ctrl+Ñ):
```
node -v     (debe decir v20.x)
npm -v
git --version
```

## 2. Colocar el proyecto
1. En tu repositorio local, abre una terminal en la raíz (`modulo_emergencias`).
2. Cámbiate a tu rama: `git checkout feature/frontend`  (si no existe: `git checkout -b feature/frontend`).
3. Copia el contenido de esta carpeta dentro de `frontend/` (reemplaza el `.gitkeep`). La carpeta `node_modules` NO se copia ni se sube.
4. Abre la **raíz del repo** en VS Code: `code .`

## 3. Instalar y configurar (terminal de VS Code)
```
cd frontend
npm install
copy .env.example .env
```
(En PowerShell `copy` funciona; en Mac/Linux usa `cp .env.example .env`.)

`.env` tiene dos variables:
- `VITE_API_URL=http://localhost:3000/api` → dirección del backend.
- `VITE_USE_MOCKS=false` → `true` activa el **MODO DEMO** (datos ficticios en memoria, sin backend ni MySQL; se ve una franja amarilla “MODO DEMO”).
Después de cambiar `.env` hay que detener y volver a iniciar `npm run dev`.

## 4. Ejecutar
- **Backend real** (otra terminal): `cd backend` → `npm run dev` → debe mostrar “API escuchando en http://localhost:3000/api”. Comprueba http://localhost:3000/api/salud (`"ok": true`).
- **Frontend**: `cd frontend` → `npm run dev` → abre **http://localhost:5173**.
- **Detener**: en la terminal, `Ctrl + C`.
- **Volver a iniciar** (tras cerrar VS Code): abre la terminal, `cd frontend`, `npm run dev` (no repitas `npm install`). Si usas backend real, enciende también MySQL y `npm run dev` del backend.
- Compilar para revisar errores: `npm run build`.

## 5. Usuarios de prueba (ficticios; vienen del script SQL del equipo)
Contraseña de todos: `Urgencias2026`
| Usuario | Rol | Entra a |
|---|---|---|
| ltorres | Recepcionista | Pacientes, ingreso, resumen de cargos |
| drios | Enfermero | Prioridad, triage/signos, camillas, recursos, estudios (consulta) |
| jsoto | Médico General | Valoración, estudios, recursos |
| evargas | Médico de Urgencias | Lo anterior + egreso/receta + reportes |

## 6. Cómo probar (flujo completo, backend real)
1. **ltorres** → Pacientes → “+ Registrar paciente”. Ejemplo ficticio: Nombre `María Fernanda López`, edad 38, Femenino, CURP `LOFM880312MDFPRR04`, tel `55 5555 0101`, familiar `Carlos López`. Guardar (MSG-01). Repite con la misma CURP → error de duplicado.
2. Selecciona el paciente → **Registrar ingreso** → motivo → Confirmar (MSG-20). Anota el número EP.
3. **drios** → Triage y signos vitales → elige el episodio → nivel + signos (ej. `120 / 80`, 82, 18, 36.8, 98, 96, 4) → Guardar. Ve a Prioridad de atención (aparece en la lista) y a Camillas y cubículos → asigna una camilla.
4. **jsoto** → Atención médica → llena la valoración → Estudios (genera orden) → Recursos.
5. **evargas** → Egreso y receta → Alta médica + receta → Confirmar. Luego Reportes (periodo que incluya hoy).
6. **ltorres** → Resumen de cargos → el número de episodio → total calculado.
Validaciones a probar: campos vacíos, CURP inválida, teléfono de 9 dígitos, entrar con un rol a una URL de otro rol (te regresa a tu inicio).

## 7. Revisar errores
- **Navegador**: F12 → pestaña *Console* (errores de JS) y *Network* (cada petición a `/api/...`: estado 200/201 bien; 400 validación; 401 sesión; 403 rol; 500 backend).
- **Terminal del frontend**: errores de compilación. **Terminal del backend**: errores de SQL/servidor.
- “No se pudo conectar con el servidor” → backend apagado o `VITE_API_URL` mal. Error CORS en consola → el `.env` del backend debe tener `ORIGEN_FRONTEND=http://localhost:5173` y el frontend debe correr en ese puerto. `ERR-401` al entrar → contraseña/usuario incorrectos o la BD sin los usuarios. Pantalla en blanco → revisa la consola; reinicia `npm run dev`.

## 8. Git (tú controlas cada paso)
```
git branch --show-current            # debe decir feature/frontend
git status                           # qué archivos cambiaron
git add frontend
git commit -m "feat(frontend): login, recepción, enfermería, médico y reportes"
git fetch origin
git merge origin/develop             # traer lo nuevo de develop a tu rama (resuelve conflictos si hay)
git push -u origin feature/frontend  # la primera vez; después solo: git push
```
Pull Request: en GitHub aparece “Compare & pull request” → base **develop** ← compare **feature/frontend** → describe → Create. Nunca hagas commits directos en `develop` ni `main`.

## 9. Estructura
```
frontend/
  index.html  vite.config.js  package.json  .env.example
  src/
    main.jsx  App.jsx (rutas)  config.js  navigation.js (menú por rol)
    api/        client.js (fetch+token)  services.js (endpoints)  mock.js (modo demo)  errors.js
    context/    AuthContext.jsx  ToastContext.jsx
    hooks/      useCargar.js  useEpisodiosActivos.js
    components/ Layout  ProtectedRoute  EpisodioShell  SelectorEpisodio  UI
    pages/      Login  recepcion/  enfermeria/  medico/
    utils/      format.js  mensajes.js (tabla MSG)
    styles/     app.css
```
