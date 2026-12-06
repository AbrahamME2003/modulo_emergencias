# Backend — Módulo de Emergencias

API REST en Node.js + Express + MySQL 8.

## Cómo correrlo

1. Tener MySQL 8 encendido y la base creada con `bd/emergencias_bd.sql`.
2. En esta carpeta: copiar `.env.example` como `.env` y poner la contraseña de MySQL.
3. Instalar dependencias (solo la primera vez o cuando cambie `package.json`):
   ```
   npm install
   ```
4. Encender en modo desarrollo (se reinicia solo al guardar):
   ```
   npm run dev
   ```
5. Abrir en el navegador: http://localhost:3000/api/salud
   Si aparece `"ok": true`, la API y la base de datos están conectadas.

## Estructura

```
src/
  server.js              enciende el servidor
  app.js                 configura Express (CORS, JSON, rutas, errores)
  config/env.js          lee el .env
  config/db.js           conexión a MySQL (pool, query, transaccion)
  routes/                rutas de cada módulo, bajo /api
  controllers/           reciben la petición y responden        (etapa 2+)
  services/              reglas de negocio y consultas a la BD   (etapa 2+)
  middlewares/           auth, roles y manejo de errores
  utils/                 formato de respuestas y ErrorApp
```

## Formato de respuestas

Éxito: `{ "ok": true, "data": {...}, "mensaje": "MSG-01" }`
Error: `{ "ok": false, "error": { "codigo": "ERR-07", "mensaje": "..." } }`
