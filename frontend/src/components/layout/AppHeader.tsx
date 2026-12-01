import Link from "next/link";
import { logoutAction } from "@/app/session-actions";
import { ROLE_LABELS } from "@/lib/format";
import type { CurrentUser } from "@/lib/types";
import { Icon } from "../ui/Icon";
import styles from "./AppShell.module.css";
import { NavLink } from "./NavLink";

export function AppHeader({ user }: { user: CurrentUser }) {
  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Link href="/products" className={styles.brand} aria-label="Catálogo UPC, inicio">
          <span className={styles.brandMark}>
            <Icon name="box" size={18} />
          </span>
          <span className={styles.brandText}>
            <span className={styles.brandName}>Catálogo UPC</span>
            <span className={styles.brandSub}>Gestión de productos</span>
          </span>
        </Link>

        <nav aria-label="Principal" className={styles.nav}>
          <NavLink href="/products">Productos</NavLink>
        </nav>

        <div className={styles.user}>
          <div className={styles.userInfo}>
            <span className={styles.userName}>{user.username}</span>
            <span className={styles.userRole}>Rol: {ROLE_LABELS[user.role]}</span>
          </div>
          <form action={logoutAction}>
            <button type="submit" className={styles.logout} aria-label="Cerrar sesión">
              <Icon name="logout" size={15} />
              <span className={styles.logoutLabel}>Salir</span>
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
