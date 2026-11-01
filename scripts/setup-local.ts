import { randomBytes } from "node:crypto";
import { writeFile, access, mkdir } from "node:fs/promises";
await mkdir(".local", { recursive: true });
try {
  await access(".env");
  console.log("Existing .env preserved.");
} catch {
  await writeFile(
    ".env",
    `APP_ENV="development"\nDATABASE_URL="postgresql://postgres:${randomBytes(32).toString("base64url")}@127.0.0.1:5433/postgres"\nAUTH_SECRET="${randomBytes(36).toString("base64url")}"\nNEXT_PUBLIC_APP_URL="http://localhost:3000"\nDEMO_PASSWORD="${randomBytes(15).toString("base64url")}"\n`,
  );
  console.log("Local configuration created. Demo password is in the ignored .env file.");
}
