// Configuración leída de las variables de entorno de Vite (archivo .env).
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';
