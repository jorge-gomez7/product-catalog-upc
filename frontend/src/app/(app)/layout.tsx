import { AppHeader } from "@/components/layout/AppHeader";
import styles from "@/components/layout/AppShell.module.css";
import { requireUser } from "@/lib/server/dal";

/**
 * Armazón de las rutas autenticadas. La verificación aquí sirve a la cabecera;
 * cada página y Server Action vuelve a validar la sesión con la API.
 */
export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <>
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <AppHeader user={user} />
      <main id="contenido" className={styles.main} tabIndex={-1}>
        {children}
      </main>
    </>
  );
}
