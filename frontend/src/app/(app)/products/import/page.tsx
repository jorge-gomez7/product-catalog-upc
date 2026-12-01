import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { CsvImportWizard } from "@/components/products/CsvImportWizard";
import { Forbidden } from "@/components/products/Forbidden";
import { isAdmin, requireUser } from "@/lib/server/dal";

export const metadata: Metadata = { title: "Importar CSV" };

const BREADCRUMBS = [{ label: "Catálogo", href: "/products" }, { label: "Importar CSV" }];

export default async function ImportProductsPage() {
  const user = await requireUser();

  if (!isAdmin(user)) {
    return (
      <>
        <PageHeader breadcrumbs={BREADCRUMBS} title="Importar CSV" />
        <Forbidden />
      </>
    );
  }

  return (
    <>
      <PageHeader
        breadcrumbs={BREADCRUMBS}
        title="Importar productos desde CSV"
        description="Analice el archivo antes de importarlo: la previsualización no modifica el catálogo."
      />
      <CsvImportWizard />
    </>
  );
}
