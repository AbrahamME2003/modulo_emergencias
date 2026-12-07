import { NIVELES } from '../utils/format';

// Piezas visuales pequeñas que se reutilizan en todas las pantallas.

export function Cargando({ texto = 'Cargando…' }) {
  return (
    <div className="d-flex align-items-center gap-2 text-muted py-4" role="status">
      <div className="spinner-border spinner-border-sm" aria-hidden="true" />
      <span>{texto}</span>
    </div>
  );
}

export function ErrorCarga({ error, onReintentar }) {
  return (
    <div className="caja caja-roja" role="alert">
      <strong>No se pudo cargar la información</strong>
      <div>{error?.message}</div>
      {onReintentar && (
        <button type="button" className="btn btn-sm btn-outline-secondary mt-2" onClick={onReintentar}>
          Reintentar
        </button>
      )}
    </div>
  );
}

// Etiqueta de color: clase = rojo | naranja | amarillo | verde | azul | gris | teal
export const Etiqueta = ({ clase = 'gris', children }) => <span className={`etiqueta etiqueta-${clase}`}>{children}</span>;

export function NivelTriage({ nivel, corto = false }) {
  const n = NIVELES[nivel];
  if (!n) return <Etiqueta clase="gris">Sin clasificar</Etiqueta>;
  return <Etiqueta clase={n.clase}>{corto ? n.corto : n.etiqueta}</Etiqueta>;
}

export const Caja = ({ tipo = 'info', titulo, children }) => (
  <div className={`caja caja-${tipo}`} role={tipo === 'roja' ? 'alert' : 'status'}>
    {titulo && <strong className="d-block mb-1">{titulo}</strong>}
    {children}
  </div>
);

export const Tarjeta = ({ titulo, derecha, className = '', children }) => (
  <section className={`tarjeta ${className}`}>
    {(titulo || derecha) && (
      <div className="d-flex justify-content-between align-items-center mb-3">
        {titulo && <h2 className="tarjeta-titulo mb-0">{titulo}</h2>}
        {derecha}
      </div>
    )}
    {children}
  </section>
);

export const PageHeader = ({ titulo, subtitulo, acciones }) => (
  <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-4">
    <div>
      <h1 className="pagina-titulo">{titulo}</h1>
      {subtitulo && <p className="text-muted mb-0">{subtitulo}</p>}
    </div>
    {acciones}
  </div>
);

export function Modal({ titulo, onCerrar, children, pie }) {
  return (
    <div className="modal-fondo" onClick={onCerrar} role="presentation">
      <div className="modal-caja" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="tarjeta-titulo mb-0">{titulo}</h2>
          <button type="button" className="btn-close" aria-label="Cerrar" onClick={onCerrar} />
        </div>
        {children}
        {pie && <div className="d-flex justify-content-end gap-2 mt-4">{pie}</div>}
      </div>
    </div>
  );
}

// Campo de formulario con etiqueta y mensaje de error (como en los mockups).
export function Campo({ etiqueta, error, ayuda, children, className = '' }) {
  return (
    <div className={`mb-3 ${className}`}>
      {etiqueta && <label className="form-label campo-etiqueta">{etiqueta}</label>}
      {children}
      {error && <div className="campo-error">{error}</div>}
      {!error && ayuda && <div className="form-text">{ayuda}</div>}
    </div>
  );
}

export const BotonCargando = ({ cargando, children, className = 'btn btn-teal', ...resto }) => (
  <button className={className} disabled={cargando || resto.disabled} {...resto}>
    {cargando && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
    {children}
  </button>
);
