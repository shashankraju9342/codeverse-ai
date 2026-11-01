"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAction } from "@/hooks/use-action";
import { Button } from "@/components/ui/button";
export function MistakeForm({
  id,
  note,
  understood,
}: {
  id: string;
  note: string;
  understood: boolean;
}) {
  const [text, setText] = useState(note);
  const [done, setDone] = useState(understood);
  const { run, pending, error, message } = useAction();
  const router = useRouter();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run("mistake", { id, note: text, understood: done }, () => router.refresh());
      }}
    >
      <label>
        What did you learn?
        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={3000} />
      </label>
      <label className="checkbox-label">
        <input type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} />I
        understand this now
      </label>
      <div>
        <Button variant="secondary" disabled={pending}>
          Save reflection
        </Button>
      </div>
      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}
    </form>
  );
}
export function BookmarkNote({ questionId, note }: { questionId: string; note: string }) {
  const [text, setText] = useState(note);
  const { run, pending, error, message } = useAction();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run("bookmark", { questionId, note: text, saved: true });
      }}
    >
      <label>
        Private note
        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={3000} />
      </label>
      <div>
        <Button variant="secondary" disabled={pending}>
          Save note
        </Button>
      </div>
      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}
    </form>
  );
}
export function StudyPlanForm() {
  const { run, pending, error } = useAction();
  const router = useRouter();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run("study-plan", Object.fromEntries(f), () => router.refresh());
      }}
    >
      <div className="field-row">
        <label>
          Target exam date
          <input type="date" name="examDate" required />
        </label>
        <label>
          Daily preparation time
          <select name="dailyMinutes">
            {[30, 60, 90, 120, 180].map((n) => (
              <option key={n} value={n}>
                {n} minutes
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Target practice score
        <input name="targetScore" type="number" min={1} max={100} defaultValue={65} />
      </label>
      <div>
        <Button disabled={pending}>Create 30-day plan</Button>
      </div>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
