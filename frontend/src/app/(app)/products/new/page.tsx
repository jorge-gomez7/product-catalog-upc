import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { Forbidden } from "@/components/products/Forbidden";
import { ProductForm } from "@/components/products/ProductForm";
import { getCategories } from "@/lib/server/catalog";
import { isAdmin, requireUser } from "@/lib/server/dal";
import { createProductAction } from "../actions";

export const metadata: Metadata = { title: "Nuevo producto" };

export default async function NewProductPage() {
  const user = await requireUser();
  const back = { href: "/products", label: "Volver al listado" };

  if (!isAdmin(user)) {
    return (
      <>
        <PageHeader back={back} title="Nuevo producto" />
        <Forbidden />
      </>
    );
  }

  const categories = await getCategories();

  return (
    <>
      <PageHeader
        back={back}
        eyebrow="Catálogo"
        title="Nuevo producto"
        description="Los campos marcados con * son obligatorios."
      />
      <ProductForm
        action={createProductAction}
        categories={categories}
        initialSubcategories={[]}
        currentUsername={user.username}
        cancelHref="/products"
      />
    </>
  );
}
