import { useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { fetchAssessmentImageUrl, isInlineImage } from "../../services/assessment-form-files";

/** Signed filestore links expire; read them again after 10 minutes. */
const URL_STALE_MS = 10 * 60 * 1000;

/**
 * A form picture: `image` is a filestore id (or, for older forms, an inline data URL). Shows a grey box while the
 * link loads or when it cannot be read.
 */
export function FormImage({ image, className }: Readonly<{ image: string; className?: string }>) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const inline = isInlineImage(image);
  const { data: url } = useQuery({
    queryKey: ["assessment-image-url", image],
    enabled: !inline && Boolean(accessToken),
    staleTime: URL_STALE_MS,
    queryFn: () => fetchAssessmentImageUrl(image, accessToken!),
  });
  const src = inline ? image : url;
  return src ? <img src={src} alt="" className={className} /> : <span aria-hidden="true" className={`block min-h-16 min-w-24 bg-muted ${className ?? ""}`} />;
}
