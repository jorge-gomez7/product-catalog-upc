import Link from "next/link";
import { EmptyState } from "@/components/products/EmptyState";
import { LinkButton } from "@/components/ui/Button";
import { BrandMark } from "@/components/ui/BrandMark";
import { Icon } from "@/components/ui/Icon";
import styles from "@/components/products/states.module.css";

export default function NotFound() {
  return (
    <main className={styles.fullPage}>
      <div>
        <Link href="/products" className={styles.fullBrand}>
          <span className={styles.fullBrandMark}>
            <BrandMark size={20} />
          </span>
          Catálogo UPC
        </Link>
        <div className={styles.fullCard}>
          <EmptyState
            icon="compass"
            title="Página no encontrada"
            actions={
              <LinkButton href="/products" variant="primary">
                <Icon name="arrowLeft" />
                Ir al catálogo de productos
              </LinkButton>
            }
          >
            <span className={styles.code}>ERROR 404</span>
            La dirección solicitada no existe o fue movida.
          </EmptyState>
        </div>
      </div>
    </main>
  );
}
