import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { Forbidden } from "@/components/products/Forbidden";
import { ProductForm } from "@/components/products/ProductForm";
import { productName } from "@/components/products/ProductTable";
import { Badge } from "@/components/ui/feedback";
import { parseProductId } from "@/lib/product-id";
import { getCategories, getProduct, getSubcategories } from "@/lib/server/catalog";
import { isAdmin, requireUser } from "@/lib/server/dal";
import { updateProductAction } from "../../actions";

export const metadata: Metadata = { title: "Editar producto" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const id = parseProductId((await params).id);
  if (!id) notFound();

  const crumbs = (label: string) => [
    { label: "Catálogo", href: "/products" },
    { label: `Producto ${id}`, href: `/products/${id}` },
    { label },
  ];

  if (!isAdmin(user)) {
    return (
      <>
        <PageHeader breadcrumbs={crumbs("Editar")} title="Editar producto" />
        <Forbidden />
      </>
    );
  }

  const product = await getProduct(id);
  if (!product) notFound();

  const [categories, subcategories] = await Promise.all([
    getCategories(),
    getSubcategories(product.categoryCode),
  ]);

  return (
    <>
      <PageHeader
        breadcrumbs={crumbs("Editar")}
        title={`Editar: ${productName(product)}`}
        description="Actualice los datos del producto."
        meta={
          <Badge tone="neutral">
            <span className="mono">UPC {product.upcCode}</span>
          </Badge>
        }
      />
      <ProductForm
        action={updateProductAction.bind(null, product.id)}
        product={product}
        categories={categories}
        initialSubcategories={subcategories}
        currentUsername={user.username}
        cancelHref={`/products/${product.id}`}
      />
    </>
  );
}
