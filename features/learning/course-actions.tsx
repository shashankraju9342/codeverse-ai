"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
export function SaveCourse({ courseId, saved }: { courseId: string; saved: boolean }) {
  const { run, pending, error } = useAction();
  const router = useRouter();
  return (
    <>
      <Button
        variant="secondary"
        disabled={pending}
        onClick={() => run("save-course", { courseId, saved: !saved }, () => router.refresh())}
      >
        {saved ? "Remove from saved" : "Save course"}
      </Button>
      {error && <p className="error">{error}</p>}
    </>
  );
}
export function ReviewForm({ courseId }: { courseId: string }) {
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const { run, pending, error, message } = useAction();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run("review", { courseId, rating, text });
      }}
    >
      <h3>Share your experience</h3>
      <p className="tiny">
        Complete at least half the course first. Reviews appear after moderation.
      </p>
      <label>
        Rating
        <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n} / 5
            </option>
          ))}
        </select>
      </label>
      <label>
        Your review
        <textarea
          required
          minLength={20}
          maxLength={2000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <div>
        <Button variant="secondary" disabled={pending}>
          Submit review
        </Button>
      </div>
      {error && <p className="error">{error}</p>}
      {message && <p className="success">Review saved for moderation.</p>}
    </form>
  );
}
