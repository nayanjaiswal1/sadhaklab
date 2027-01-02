import { getI18n } from "@/lib/server/i18n";
import { getPlatformStaff } from "@/lib/server/change-requests";
import { StaffControl } from "./staff-control";
import { EmailText } from "@/components/shared/email-text";

interface StaffSectionProps {
  ownerId: string;
}

export async function StaffSection({ ownerId }: StaffSectionProps) {
  const { t } = await getI18n();
  const staff = await getPlatformStaff();

  return (
    <section className="mt-6">
      <h2 className="section-title">{t("Platform staff")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("Staff can review change requests, access requests, pricing and features. Only Platform owners manage this list. Search for someone to add them.")}
      </p>
      <ul className="list-stack mt-4">
        {staff.map((member) => (
          <li className="card-base flex items-center justify-between gap-3 p-4" key={member.id}>
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">{member.name}</p>
              <p className="truncate text-sm text-muted-foreground"><EmailText email={member.email} /></p>
            </div>
            <StaffControl isSelf={member.id === ownerId} name={member.name} role={member.platform_role} userId={member.id} />
          </li>
        ))}
      </ul>
    </section>
  );
}
