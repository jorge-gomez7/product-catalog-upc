import { Button, LinkButton } from "../ui/Button";
import { controlClass } from "../ui/Field";
import { Icon } from "../ui/Icon";
import styles from "./products.module.css";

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
        <div className={styles.searchInputWrap}>
          <Icon name="search" />
          <input
            id="upc-search"
            name="upc"
            type="search"
            inputMode="numeric"
            autoComplete="off"
            maxLength={12}
            placeholder="Buscar por código UPC (12 dígitos)"
            defaultValue={value}
            className={controlClass}
            aria-invalid={error ? true : undefined}
            aria-describedby="upc-search-help"
          />
        </div>
        <Button type="submit" variant="secondary">
          Buscar
        </Button>
        {value && (
          <LinkButton href="/products" variant="ghost">
            Limpiar
          </LinkButton>
        )}
      </div>
      {error ? (
        <p id="upc-search-help" className={styles.searchError} role="alert">
          {error}
        </p>
      ) : (
        <p id="upc-search-help" className={styles.searchHint}>
          Ingrese el código completo; por ejemplo, 010433218194.
        </p>
      )}
    </form>
  );
}
