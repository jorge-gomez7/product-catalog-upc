import { cookies } from "next/headers";
import { AppFrame } from "@/components/layout/AppFrame";
import { requireUser } from "@/lib/server/dal";
import { SIDEBAR_COOKIE } from "@/lib/ui-preferences";

/**
 * Armazón de las rutas autenticadas. La verificación aquí sirve a la cabecera;
 * cada página y Server Action vuelve a validar la sesión con la API.
 */
export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const collapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "collapsed";

  return (
    <AppFrame user={user} initialCollapsed={collapsed}>
      {children}
    </AppFrame>
  );
}
