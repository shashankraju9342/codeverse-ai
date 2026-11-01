"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
export function AccountControls() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="stack">
      <h2>Your account data</h2>
      <p>Download your profile, learning records and exam history as JSON.</p>
      <a className="button secondary" href="/api/account/export" download>
        Download my data
      </a>
      <details>
        <summary>Delete my account permanently</summary>
        <p>
          This removes your account, sessions, learning records, notes, exam history, certificates
          and saved conversations. Export your data first if you need a copy. Backups are handled
          under the published retention policy.
        </p>
        <form
          className="stack"
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setMessage("");
            const form = event.currentTarget;
            const data = new FormData(form);
            try {
              const response = await fetch("/api/account/delete", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  password: data.get("password"),
                  confirmation: data.get("confirmation"),
                }),
              });
              const result = await response.json();
              if (!response.ok) throw new Error(result.error);
              form.reset();
              router.replace("/sign-in?deleted=1");
              router.refresh();
            } catch (error) {
              setMessage(error instanceof Error ? error.message : "Deletion failed. Try again.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Current password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              minLength={10}
              maxLength={128}
            />
          </label>
          <label>
            Type DELETE MY ACCOUNT
            <input name="confirmation" autoComplete="off" required pattern="DELETE MY ACCOUNT" />
          </label>
          {message && <p role="alert">{message}</p>}
          <Button variant="danger" disabled={busy}>
            {busy ? "Deleting…" : "Permanently delete my account"}
          </Button>
        </form>
      </details>
    </div>
  );
}
