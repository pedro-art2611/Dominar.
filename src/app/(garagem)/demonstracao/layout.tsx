import type { ReactNode } from "react";
import { GarageShell } from "../../../components/shell/garage-shell";

export default function DemoLayout({ children }: { children: ReactNode }) {
  return <GarageShell>{children}</GarageShell>;
}
