import { translateOr, useTranslate } from "@/shared";
import { Badge } from "@/ui";

export function UnregisteredStatusBadge({ status }: { readonly status: string }) {
  const { t } = useTranslate();

  if (status === "COMPLETED") {
    return <Badge variant="success">{translateOr(t, "EU_IVR_STATUS_COMPLETED", "Completed")}</Badge>;
  }
  if (status === "FAILED") {
    return <Badge variant="destructive">{translateOr(t, "EU_IVR_STATUS_FAILED", "Failed")}</Badge>;
  }
  if (status === "PROCESSING") {
    return <Badge variant="secondary">{translateOr(t, "EU_IVR_STATUS_PROCESSING", "Processing")}</Badge>;
  }
  return <Badge variant="outline">{status || "-"}</Badge>;
}
