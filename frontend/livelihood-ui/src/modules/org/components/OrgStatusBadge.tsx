import { translateOr, useTranslate } from "@/shared";
import { Badge } from "@/ui";

export function orgStatusLabel(status: string, t: (key: string) => string) {
  return status === "ACTIVE"
    ? translateOr(t, "ORGANIZATION_STATUS_ACTIVE", "Active")
    : status === "INACTIVE"
      ? translateOr(t, "ORGANIZATION_STATUS_INACTIVE", "Inactive")
      : translateOr(t, `ORGANIZATION_STATUS_${status}`, status);
}

export function OrgStatusBadge({ status }: { status: string }) {
  const { t } = useTranslate();
  const isActive = status === "ACTIVE";

  return (
    <Badge variant={isActive ? "success" : "neutral"}>{orgStatusLabel(status, t)}</Badge>
  );
}
