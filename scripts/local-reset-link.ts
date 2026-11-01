import "dotenv/config";
import { readFile } from "node:fs/promises";
import { emailTransport } from "../services/email";

async function main() {
  if (process.env.APP_ENV === "production" || process.env.NODE_ENV === "production")
    throw new Error("This command is only available for local development mail.");
  if (emailTransport() !== "local")
    throw new Error("Email is sent through the configured provider. Check your inbox.");
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Usage: npm run mail:reset -- your@email.com");
  const mailbox =
    process.env.APP_ENV === "staging" ? ".local/mailbox-staging.ndjson" : ".local/mailbox.ndjson";
  const contents = await readFile(mailbox, "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return "";
    throw error;
  });
  const message = contents
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter(
      (row) => row.to.toLowerCase() === email && row.subject === "Reset your Codeverse password",
    )
    .at(-1);
  if (!message)
    throw new Error(
      "No reset email found for this address. Request a link for an existing account first.",
    );
  if (Date.now() - new Date(message.at).getTime() >= 15 * 60 * 1000)
    throw new Error("The latest reset link has expired. Request a new link first.");
  const link = message.text.match(/https?:\/\/\S+/)?.[0];
  if (!link) throw new Error("The local email does not contain a reset link.");
  console.log(
    `Open this private link to reset your password (single use, expires after 15 minutes):\n${link}`,
  );
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
