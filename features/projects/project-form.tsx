"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAction } from "@/hooks/use-action";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/hooks/use-hydrated";
type Submission = {
  milestones: number[];
  githubUrl: string | null;
  liveUrl: string | null;
  description: string;
};
export function ProjectForm({
  projectId,
  milestones,
  initial,
}: {
  projectId: string;
  milestones: string[];
  initial: Submission | null;
}) {
  const [data, setData] = useState({
    milestones: initial?.milestones ?? [],
    githubUrl: initial?.githubUrl ?? "",
    liveUrl: initial?.liveUrl ?? "",
    description: initial?.description ?? "",
  });
  const { run, pending, error, message } = useAction();
  const hydrated = useHydrated();
  const router = useRouter();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run("project", { projectId, ...data, submit: true }, () => router.refresh());
      }}
    >
      <h2>Project milestones</h2>
      {milestones.map((m, i) => (
        <label className="checkbox-label" key={i}>
          <input
            type="checkbox"
            disabled={!hydrated || pending}
            checked={data.milestones.includes(i)}
            onChange={(e) =>
              setData({
                ...data,
                milestones: e.target.checked
                  ? [...data.milestones, i]
                  : data.milestones.filter((x) => x !== i),
              })
            }
          />
          {m}
        </label>
      ))}
      <div className="field-row">
        <label>
          Repository URL
          <input
            type="url"
            disabled={!hydrated || pending}
            value={data.githubUrl ?? ""}
            onChange={(e) => setData({ ...data, githubUrl: e.target.value })}
            placeholder="https://github.com/you/project"
          />
        </label>
        <label>
          Live URL (optional)
          <input
            type="url"
            disabled={!hydrated || pending}
            value={data.liveUrl ?? ""}
            onChange={(e) => setData({ ...data, liveUrl: e.target.value })}
            placeholder="https://your-project.example"
          />
        </label>
      </div>
      <label>
        Describe your approach
        <textarea
          disabled={!hydrated || pending}
          minLength={30}
          maxLength={5000}
          value={data.description}
          onChange={(e) => setData({ ...data, description: e.target.value })}
        />
      </label>
      <div className="row wrap">
        <Button
          type="button"
          variant="secondary"
          disabled={pending}
          onClick={() =>
            run("project", { projectId, ...data, submit: false }, () => router.refresh())
          }
        >
          Save progress
        </Button>
        <Button disabled={pending}>Submit for review</Button>
      </div>
      <p className="tiny muted">
        Project XP is awarded after an administrator reviews and approves your submission.
      </p>
      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}
    </form>
  );
}
