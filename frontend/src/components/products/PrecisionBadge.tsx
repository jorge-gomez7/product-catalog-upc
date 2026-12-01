import { Badge } from "../ui/feedback";
import { Icon } from "../ui/Icon";
import styles from "./products.module.css";

export const PRECISION_EXPLANATION =
  "El código proviene de notación científica en el archivo original (p. ej. 4.24E+11): sus últimos dígitos se perdieron y no son verificables.";

/** Indicador de UPC con precisión comprometida (no es un identificador verificado). */
export function PrecisionBadge() {
  return (
    <Badge tone="warning" title={PRECISION_EXPLANATION}>
      <Icon name="warning" size={12} />
      No verificable
    </Badge>
  );
}

/** Variante compacta para tablas: icono con texto accesible y explicación al pasar el cursor. */
export function PrecisionIcon() {
  return (
    <span className={styles.precisionIcon} title={PRECISION_EXPLANATION}>
      <Icon name="warning" size={14} />
      <span className="visually-hidden">UPC no verificable</span>
    </span>
  );
}
