import type { Metadata } from "next";
import { MaintenancePage } from "../../../../features/maintenance/page";
import type { ComponentProps } from "react";
export const metadata: Metadata = { title: "Manutenções | Dominar." };
export default function Page({
  searchParams,
}: Pick<ComponentProps<typeof MaintenancePage>, "searchParams">) {
  return <MaintenancePage mode="services" searchParams={searchParams} />;
}
