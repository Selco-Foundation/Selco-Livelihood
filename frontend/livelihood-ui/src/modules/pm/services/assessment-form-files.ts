import { apiClient, fetchFileUrls, tenantId } from "@/shared";

/**
 * Question and option pictures live in filestore (module `Assessment`); the form keeps only the `fileStoreId` in
 * `image` (development/modules/assessment/10-mdms-schemas-lld.md, L5), so MDMS records stay small.
 */

interface FileStoreResponse {
  files?: { fileStoreId?: string }[];
}

export async function uploadAssessmentImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file, file.name);
  formData.append("tenantId", tenantId());
  formData.append("module", "Assessment");
  const { data } = await apiClient.post<FileStoreResponse>("/filestore/v1/files", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  const fileStoreId = data.files?.[0]?.fileStoreId;
  if (!fileStoreId) throw new Error("FILE_UPLOAD_FAILED");
  return fileStoreId;
}

/** A picture's address to show it: a signed filestore link, or the value itself for older inline pictures. */
export function isInlineImage(image: string): boolean {
  return image.startsWith("data:") || image.startsWith("http");
}

export async function fetchAssessmentImageUrl(fileStoreId: string, accessToken: string): Promise<string | null> {
  const { fileStoreIds } = await fetchFileUrls([fileStoreId], tenantId(), accessToken);
  return fileStoreIds?.find((entry) => entry.id === fileStoreId)?.url ?? fileStoreIds?.[0]?.url ?? null;
}
