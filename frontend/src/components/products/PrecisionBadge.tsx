import { Tooltip } from "../ui/feedback";
import { Icon } from "../ui/Icon";
import styles from "./catalog.module.css";

export const PRECISION_EXPLANATION =
  "El código proviene de notación científica en el archivo original (p. ej. 4.24E+11): sus últimos dígitos se perdieron y no son verificables.";

/** Variante compacta para tablas: icono enfocable con explicación en tooltip y texto accesible. */
export function PrecisionIcon({ align = "center" }: { align?: "center" | "start" | "end" }) {
  return (
    <Tooltip text={`UPC no verificable. ${PRECISION_EXPLANATION}`} align={align}>
      <span className={styles.precisionIcon} tabIndex={0} role="img" aria-label="UPC no verificable">
        <Icon name="warning" size={13} strokeWidth={2} />
      </span>
    </Tooltip>
  );
}
