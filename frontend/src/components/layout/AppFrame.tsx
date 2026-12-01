"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { logoutAction } from "@/app/session-actions";
import { ROLE_LABELS, userInitials } from "@/lib/format";
import { SIDEBAR_COOKIE } from "@/lib/ui-preferences";
import type { CurrentUser } from "@/lib/types";
import { BrandMark } from "../ui/BrandMark";
import { Icon, type IconName } from "../ui/Icon";
import styles from "./AppShell.module.css";

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  isActive: (pathname: string) => boolean;
  adminOnly?: boolean;
}

const NAV: NavItem[] = [
  {
    href: "/products",
    label: "Productos",
    icon: "layers",
    isActive: (p) =>
      p === "/products" ||
      (p.startsWith("/products/") && p !== "/products/new" && p !== "/products/import"),
  },
  {
    href: "/products/new",
    label: "Nuevo producto",
    icon: "plus",
    isActive: (p) => p === "/products/new",
    adminOnly: true,
  },
  {
    href: "/products/import",
    label: "Importar CSV",
    icon: "upload",
    isActive: (p) => p === "/products/import",
    adminOnly: true,
  },
];

/**
 * Armazón interactivo de la aplicación: barra lateral (colapsable en escritorio,
 * cajón en móvil) y cabecera con el menú del usuario. El contenido de cada
 * página llega como `children` renderizado en el servidor.
 */
export function AppFrame({
  user,
  initialCollapsed,
  children,
}: {
  user: CurrentUser;
  initialCollapsed: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const isAdmin = user.role === "admin";
  const roleLabel = ROLE_LABELS[user.role];

  // Al navegar se cierra el cajón móvil (estado derivado de la ruta).
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMobileOpen(false);
  }

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setMobileOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    // Preferencia visual no sensible: se recuerda para el siguiente render del servidor.
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "expanded"}; path=/; max-age=31536000; samesite=lax`;
  };

  return (
    <div className={`${styles.frame} ${collapsed ? styles.collapsed : ""}`}>
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>

      <aside
        id="app-sidebar"
        className={`${styles.sidebar} ${mobileOpen ? styles.sidebarOpen : ""}`}
        aria-label="Navegación principal"
      >
        <div className={styles.sidebarTop}>
          <Link href="/products" className={styles.brand} aria-label="Catálogo UPC, ir al inicio">
            <span className={styles.brandMark}>
              <BrandMark size={26} />
            </span>
            <span className={styles.brandText}>
              <span className={styles.brandName}>Catálogo UPC</span>
              <span className={styles.brandSub}>Gestión de productos</span>
            </span>
          </Link>
          <button
            type="button"
            className={styles.drawerClose}
            onClick={() => setMobileOpen(false)}
            aria-label="Cerrar menú"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        <nav className={styles.nav}>
          <p className={styles.navSection}>Catálogo</p>
          <ul className={styles.navList}>
            {NAV.filter((item) => !item.adminOnly || isAdmin).map((item) => {
              const active = item.isActive(pathname);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`${styles.navLink} ${active ? styles.navLinkActive : ""}`}
                    aria-current={active ? "page" : undefined}
                    data-label={item.label}
                  >
                    <Icon name={item.icon} size={19} />
                    <span className={styles.navLabel}>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className={styles.sidebarFoot}>
          <button
            type="button"
            className={styles.collapseToggle}
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expandir barra lateral" : "Contraer barra lateral"}
            aria-expanded={!collapsed}
            aria-controls="app-sidebar"
          >
            <Icon name={collapsed ? "chevronRight" : "chevronLeft"} size={16} />
            <span className={styles.navLabel}>Contraer</span>
          </button>
          <span className={styles.flagStripe} aria-hidden="true" />
        </div>
      </aside>

      {mobileOpen && (
        <div className={styles.scrim} onClick={() => setMobileOpen(false)} aria-hidden="true" />
      )}

      <div className={styles.body}>
        <header className={styles.header}>
          <button
            type="button"
            className={styles.menuButton}
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menú"
            aria-expanded={mobileOpen}
            aria-controls="app-sidebar"
          >
            <Icon name="menu" size={20} />
          </button>
          <Link href="/products" className={styles.headerBrand} aria-label="Catálogo UPC, ir al inicio">
            <span className={styles.headerBrandMark}>
              <BrandMark size={20} />
            </span>
            Catálogo UPC
          </Link>

          <div className={styles.headerEnd}>
            <button
              type="button"
              className={styles.userButton}
              popoverTarget="user-menu"
              aria-haspopup="menu"
              aria-label={`Menú de usuario: ${user.username}, rol ${roleLabel}`}
            >
              <span className={styles.avatar} aria-hidden="true">
                {userInitials(user.username)}
              </span>
              <span className={styles.userText}>
                <span className={styles.userName}>{user.username}</span>
                <span className={styles.userRole}>{roleLabel}</span>
              </span>
              <Icon name="chevronDown" size={16} className={styles.userChevron} />
            </button>

            <div id="user-menu" popover="auto" className={styles.userMenu}>
              <div className={styles.userMenuHead}>
                <span className={`${styles.avatar} ${styles.avatarLg}`} aria-hidden="true">
                  {userInitials(user.username)}
                </span>
                <span className={styles.userMenuText}>
                  <span className={styles.userMenuName}>{user.username}</span>
                  <span className={styles.userMenuRole}>
                    {isAdmin
                      ? "Administrador · puede crear, editar y eliminar"
                      : "Consulta · acceso de solo lectura"}
                  </span>
                </span>
              </div>
              <form action={logoutAction}>
                <button type="submit" className={styles.menuItem}>
                  <Icon name="logout" size={16} />
                  Cerrar sesión
                </button>
              </form>
            </div>
          </div>
        </header>

        <main id="contenido" className={styles.main} tabIndex={-1}>
          <div className={styles.content}>{children}</div>
        </main>
      </div>
    </div>
  );
}
