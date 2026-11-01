import { z } from "zod";
import { ideRequest, ideResponse } from "@/server/ide-http";
import { language, limits } from "@/lib/ide/languages";
import { executeRemote } from "@/services/execution";

export async function POST(request: Request) {
  return ideRequest(request, async (_user, body) => {
    const b = z
      .object({
        languageId: z.string().refine((id) => Boolean(language(id))),
        source: z.string().max(limits.sourceBytes),
        stdin: z.string().max(limits.inputBytes).default(""),
      })
      .strict()
      .parse(body);

    const result = await executeRemote({
      languageId: b.languageId,
      source: b.source,
      stdin: b.stdin,
    });

    const status = result.status === "UNAVAILABLE" ? 503 : 200;
    return ideResponse(result, status);
  });
}

