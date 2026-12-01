import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { Forbidden } from "@/components/products/Forbidden";
import { ProductForm } from "@/components/products/ProductForm";
import { getCategories } from "@/lib/server/catalog";
import { isAdmin, requireUser } from "@/lib/server/dal";
import { createProductAction } from "../actions";

export const metadata: Metadata = { title: "Nuevo producto" };

const BREADCRUMBS = [{ label: "Catálogo", href: "/products" }, { label: "Nuevo producto" }];

export default async function NewProductPage() {
  const user = await requireUser();

  if (!isAdmin(user)) {
    return (
      <>
        <PageHeader breadcrumbs={BREADCRUMBS} title="Nuevo producto" />
        <Forbidden />
      </>
    );
  }

  const categories = await getCategories();

  return (
    <>
      <PageHeader
        breadcrumbs={BREADCRUMBS}
        title="Nuevo producto"
        description="Registre un producto con su código UPC y su clasificación."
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
