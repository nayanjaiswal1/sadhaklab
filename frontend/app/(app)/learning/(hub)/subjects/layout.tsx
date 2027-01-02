import { ACCESS } from "@/lib/auth/permission-codes";
import { requireAnyPermission } from "@/lib/server/permissions";

export default async function SubjectsLayout({ children }: { children: React.ReactNode }) {
  await requireAnyPermission([...ACCESS.PRACTICE]);
  return children;
}
