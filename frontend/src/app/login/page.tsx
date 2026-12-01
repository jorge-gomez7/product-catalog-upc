import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/ui/BrandMark";
import { Alert } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/Icon";
import { getCurrentUser } from "@/lib/server/dal";
import { LoginForm } from "./LoginForm";
import styles from "./login.module.css";

export const metadata: Metadata = { title: "Iniciar sesión" };

const REASONS = {
  expired: { tone: "warning", text: "Su sesión expiró. Inicie sesión nuevamente para continuar." },
  logout: { tone: "success", text: "Cerró sesión correctamente." },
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
        {/* Geometría decorativa en los azules de la bandera (recortada por su propio viewBox) */}
        <svg className={styles.geometry} viewBox="0 0 600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <polygon points="0,0 96,0 0,96" fill="#2563eb" opacity="0.6" />
          <polygon points="96,0 144,0 48,96 0,96 0,144" fill="#0047ab" opacity="0.85" />
          <polygon points="144,0 186,0 144,42" fill="#ffffff" opacity="0.85" />
          <path d="M-20 760 C 160 710, 320 780, 480 740 S 640 710, 640 710 L 640 900 L -20 900 Z" fill="#0047ab" opacity="0.5" />
          <path
            d="M-20 800 C 160 750, 330 820, 490 780 S 640 760, 640 760 L 640 830 C 520 840, 340 865, 180 850 S -20 860, -20 860 Z"
            fill="#ffffff"
            opacity="0.9"
          />
          <path d="M-20 865 C 150 840, 330 885, 500 855 S 640 840, 640 840 L 640 900 L -20 900 Z" fill="#2563eb" opacity="0.85" />
        </svg>

        <div className={styles.hero}>
          <span className={styles.heroMark}>
            <BrandMark size={56} />
          </span>
          <p className={styles.heroTitle}>Catálogo UPC</p>
          <span className={styles.accentBar} aria-hidden="true" />
          <p className={styles.heroText}>
            Gestión centralizada de los productos identificados por código UPC.
          </p>
        </div>
      </aside>

      <main className={styles.formArea}>
        <div className={styles.card}>
          <span className={styles.logoTile}>
            <BrandMark size={24} accent="var(--blue-600)" />
          </span>
          <h1 className={styles.title}>Iniciar sesión</h1>
          <p className={styles.subtitle}>Ingrese con su cuenta para acceder al catálogo.</p>
          {notice && (
            <div className={styles.notice}>
              <Alert tone={notice.tone} live>
                {notice.text}
              </Alert>
            </div>
          )}
          <LoginForm next={next} />
          <p className={styles.footnote}>
            <Icon name="lock" size={13} />
            Acceso restringido a personal autorizado.
          </p>
        </div>
      </main>
    </div>
  );
}
