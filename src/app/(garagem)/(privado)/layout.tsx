import type { ReactNode } from "react";
import { GarageShell } from "../../../components/shell/garage-shell";
import { requireSession } from "../../../lib/auth/server";

export default async function PrivateGarageLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireSession();
  return <GarageShell authenticated>{children}</GarageShell>;
}
