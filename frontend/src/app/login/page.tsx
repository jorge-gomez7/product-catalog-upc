import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/Icon";
import { getCurrentUser } from "@/lib/server/dal";
import { LoginForm } from "./LoginForm";
import styles from "./login.module.css";

export const metadata: Metadata = { title: "Iniciar sesión" };

const REASONS = {
  expired: { tone: "warning", text: "Su sesión expiró. Inicie sesión nuevamente para continuar." },
  logout: { tone: "info", text: "Cerró sesión correctamente." },
} as const;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; next?: string }>;
}) {
  const { reason, next } = await searchParams;
  // Una sesión aún válida no necesita volver a autenticarse. Si la API no responde,
  // se muestra igualmente el formulario (el intento de login informará el problema).
  const activeUser = reason === "expired" ? null : await getCurrentUser().catch(() => null);
  if (activeUser) redirect("/products");

  const notice = reason && reason in REASONS ? REASONS[reason as keyof typeof REASONS] : null;

  return (
    <div className={styles.page}>
      <aside className={styles.panel}>
        <div className={styles.brand}>
          <span className={styles.brandMark}>
            <Icon name="box" size={22} />
          </span>
          <span className={styles.brandName}>Catálogo UPC</span>
        </div>
        <div className={styles.panelBody}>
          <h2 className={styles.panelTitle}>Gestión centralizada del catálogo de productos</h2>
          <p className={styles.panelText}>
            Consulte y administre los productos identificados por código UPC, organizados por
            categoría y subcategoría.
          </p>
        </div>
        <p className={styles.panelFoot}>
          <Icon name="lock" size={14} /> Acceso restringido a personal autorizado
        </p>
      </aside>

      <main className={styles.formArea}>
        <div className={styles.card}>
          <h1 className={styles.title}>Iniciar sesión</h1>
          <p className={styles.subtitle}>Ingrese con su cuenta corporativa.</p>
          {notice && (
            <div className={styles.notice}>
              <Alert tone={notice.tone} live>
                {notice.text}
              </Alert>
            </div>
          )}
          <LoginForm next={next} />
        </div>
      </main>
    </div>
  );
}
