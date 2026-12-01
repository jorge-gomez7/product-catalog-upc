import { Button, LinkButton } from "../ui/Button";
import { controlClass, ControlIcon } from "../ui/Field";
import { Icon } from "../ui/Icon";
import styles from "./catalog.module.css";

/**
 * Búsqueda por UPC exacto mediante un formulario GET: funciona sin JavaScript
 * y deja la búsqueda en la URL (compartible y navegable con atrás/adelante).
 */
export function UpcSearch({ value, error }: { value?: string; error?: string }) {
  return (
    <form method="get" action="/products" className={styles.search} role="search">
      <label htmlFor="upc-search" className="visually-hidden">
        Buscar por código UPC
      </label>
      <div className={styles.searchRow}>
        <div className={styles.searchInput}>
          <ControlIcon icon="barcode">
            <input
              id="upc-search"
              name="upc"
              type="search"
              inputMode="numeric"
              autoComplete="off"
              maxLength={12}
              placeholder="Buscar por código UPC (12 dígitos)"
              defaultValue={value}
              className={`${controlClass} mono`}
              aria-invalid={error ? true : undefined}
              aria-describedby="upc-search-help"
            />
          </ControlIcon>
        </div>
        <Button type="submit" variant="primary">
          <Icon name="search" />
          <span className={styles.searchLabel}>Buscar</span>
        </Button>
        {value && (
          <LinkButton href="/products" variant="ghost">
            <Icon name="x" />
            <span className={styles.searchLabel}>Limpiar</span>
          </LinkButton>
        )}
      </div>
      {error ? (
        <p id="upc-search-help" className={styles.searchError} role="alert">
          <Icon name="alertCircle" size={14} />
          {error}
        </p>
      ) : (
        <p id="upc-search-help" className="visually-hidden">
          Ingrese el código completo de 12 dígitos, incluidos los ceros iniciales; por ejemplo, 010433218194.
        </p>
      )}
    </form>
  );
}
