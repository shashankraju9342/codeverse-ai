import { z } from "zod";
export interface UploadTicket {
  url: string;
  key: string;
  expiresAt: Date;
}
export interface StorageProvider {
  createUpload(input: {
    userId: string;
    fileName: string;
    contentType: string;
    bytes: number;
  }): Promise<UploadTicket>;
  delete(key: string): Promise<void>;
}
export const uploadSchema = z.object({
  fileName: z
    .string()
    .min(1)
    .max(180)
    .regex(/^[a-zA-Z0-9._-]+$/),
  contentType: z.enum(["image/png", "image/jpeg", "image/webp", "application/pdf"]),
  bytes: z
    .number()
    .int()
    .positive()
    .max(10 * 1024 * 1024),
});
// No public upload endpoint is exposed until a provider implements signed uploads,
// server-side content inspection, ownership checks and malware scanning.
export const disabledStorage: StorageProvider = {
  async createUpload() {
    throw new Error("Storage uploads are not configured.");
  },
  async delete() {
    throw new Error("Storage uploads are not configured.");
  },
};
