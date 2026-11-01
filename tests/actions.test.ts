import "dotenv/config";
import { describe, it, expect } from "vitest";
import { handleLearningAction } from "../server/actions/learning-actions";
import { handleGateAction } from "../server/actions/gate-actions";
import { handleUserAction } from "../server/actions/user-actions";
import { handleAdminAction } from "../server/actions/admin-actions";

describe("Modular action handlers", () => {
  it("routes unknown actions to null for fallback delegation", async () => {
    expect(await handleLearningAction("user-1", "unknown-action", {})).toBeNull();
    expect(await handleGateAction("user-1", "unknown-action", {})).toBeNull();
    expect(await handleUserAction({ id: "user-1" }, "unknown-action", {})).toBeNull();
  });

  it("validates input schemas and rejects malformed payloads", async () => {
    // Malformed enrollment without courseId
    await expect(handleLearningAction("user-1", "enroll", {})).rejects.toThrow();

    // Malformed gate-answer without requestId
    await expect(
      handleGateAction("user-1", "gate-answer", {
        questionId: "q1",
        answer: [1],
        timeSeconds: 30,
      }),
    ).rejects.toThrow();

    // Malformed profile without experience level
    await expect(
      handleUserAction({ id: "user-1" }, "profile", { name: "Test" }),
    ).rejects.toThrow();
  });

  it("strictly enforces administrative authorization on admin actions", async () => {
    await expect(
      handleAdminAction(
        { id: "student-1", role: "STUDENT" },
        "admin-role",
        { id: "student-2", role: "ADMIN" },
      ),
    ).rejects.toThrow();
  });
});
