"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAction } from "@/hooks/use-action";
import { Button } from "@/components/ui/button";
type Preferences = {
  name: string;
  bio: string;
  goals: string[];
  experience: string;
  dailyMinutes: number;
  targetYear: number;
  targetScore: number;
  publicProfile: boolean;
  leaderboardVisible: boolean;
  saveConversations: boolean;
  notificationsEnabled: boolean;
};
export function ProfileForm({
  initial,
  onboarding = false,
}: {
  initial: Preferences;
  onboarding?: boolean;
}) {
  const [data, setData] = useState(initial);
  const { run, pending, error, message } = useAction();
  const router = useRouter();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run("profile", data, () => {
          if (onboarding) router.push("/dashboard");
          router.refresh();
        });
      }}
    >
      <label>
        Your name
        <input
          required
          minLength={2}
          maxLength={70}
          value={data.name}
          onChange={(e) => setData({ ...data, name: e.target.value })}
        />
      </label>
      <div>
        <label style={{ marginBottom: 10 }}>What would you like to learn?</label>
        <div className="row wrap">
          {[
            "Coding",
            "AI",
            "Web Development",
            "Data Science",
            "Cloud",
            "Cybersecurity",
            "GATE",
            "Placements",
          ].map((g) => (
            <label className="pill-choice" key={g}>
              <input
                type="checkbox"
                checked={data.goals.includes(g)}
                onChange={(e) =>
                  setData({
                    ...data,
                    goals: e.target.checked
                      ? [...data.goals, g]
                      : data.goals.filter((x) => x !== g),
                  })
                }
              />
              {g}
            </label>
          ))}
        </div>
      </div>
      <div className="field-row">
        <label>
          Experience
          <select
            value={data.experience}
            onChange={(e) => setData({ ...data, experience: e.target.value })}
          >
            {["Beginner", "Intermediate", "Advanced"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Daily learning goal
          <select
            value={data.dailyMinutes}
            onChange={(e) => setData({ ...data, dailyMinutes: Number(e.target.value) })}
          >
            {[15, 30, 60, 90].map((n) => (
              <option key={n} value={n}>
                {n} minutes
              </option>
            ))}
          </select>
        </label>
      </div>
      {data.goals.includes("GATE") && (
        <div className="field-row">
          <label>
            GATE CS target year
            <input
              type="number"
              min={2026}
              max={2040}
              value={data.targetYear}
              onChange={(e) => setData({ ...data, targetYear: Number(e.target.value) })}
            />
          </label>
          <label>
            Target practice score
            <input
              type="number"
              min={1}
              max={100}
              value={data.targetScore}
              onChange={(e) => setData({ ...data, targetScore: Number(e.target.value) })}
            />
          </label>
        </div>
      )}
      {!onboarding && (
        <>
          <label>
            About you
            <textarea
              maxLength={500}
              value={data.bio}
              onChange={(e) => setData({ ...data, bio: e.target.value })}
            />
          </label>
          <h3>Privacy & preferences</h3>
          {[
            ["publicProfile", "Make my learning profile public"],
            ["leaderboardVisible", "Include me in public leaderboards"],
            ["saveConversations", "Save tutor conversations to my account"],
            ["notificationsEnabled", "Show learning notifications"],
          ].map(([key, label]) => (
            <label className="checkbox-label" key={key}>
              <input
                type="checkbox"
                checked={Boolean(data[key as keyof Preferences])}
                onChange={(e) => setData({ ...data, [key]: e.target.checked })}
              />
              {label}
            </label>
          ))}
        </>
      )}
      <div>
        <Button disabled={pending}>
          {onboarding ? "Build my learning dashboard" : "Save preferences"}
        </Button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {message && !onboarding && (
        <p className="success" role="status">
          {message}
        </p>
      )}
    </form>
  );
}
