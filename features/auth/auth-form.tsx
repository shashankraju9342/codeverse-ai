"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/hooks/use-hydrated";
const schema = z.object({
  name: z.string().max(70).optional(),
  email: z.email(),
  password: z.string().min(10, "Use at least 10 characters.").max(128),
});
export function AuthForm({ mode, google }: { mode: "sign-in" | "sign-up"; google: boolean }) {
  const hydrated = useHydrated();
  const router = useRouter();
  const [error, setError] = useState("");
  const [verificationMessage, setVerificationMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  return (
    <>
      <form
        onSubmit={handleSubmit(async (values) => {
          setBusy(true);
          setError("");
          try {
            const result =
              mode === "sign-up"
                ? await authClient.signUp.email({
                    email: values.email,
                    password: values.password,
                    name: values.name?.trim() || "Learner",
                  })
                : await authClient.signIn.email({ email: values.email, password: values.password });
            if (result.error) setError(result.error.message ?? "Unable to sign in.");
            else if (mode === "sign-up" && !result.data?.token) {
              setVerificationMessage(
                "Account created. Check your email and verify your address before signing in.",
              );
            } else {
              router.push(mode === "sign-up" ? "/onboarding" : "/dashboard");
              router.refresh();
            }
          } catch {
            setError("We could not connect. Please try again.");
          } finally {
            setBusy(false);
          }
        })}
      >
        <fieldset
          disabled={!hydrated || busy}
          style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
        >
          {mode === "sign-up" && (
            <label>
              Your name
              <input
                {...register("name")}
                required
                minLength={2}
                autoComplete="name"
                placeholder="Alex Morgan"
              />
            </label>
          )}
          <label>
            Email address
            <input
              {...register("email")}
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
            />
          </label>
          {errors.email && <p className="error">{errors.email.message}</p>}
          <label>
            Password
            <input
              {...register("password")}
              type="password"
              autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
              placeholder="At least 10 characters"
            />
          </label>
          {errors.password && <p className="error">{errors.password.message}</p>}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {verificationMessage && (
            <p className="success" role="status">
              {verificationMessage}
            </p>
          )}
          <Button disabled={busy} style={{ marginTop: 16 }}>
            {busy ? "Please wait…" : mode === "sign-up" ? "Create your account" : "Sign in"}
          </Button>
        </fieldset>
      </form>
      {google && (
        <Button
          variant="secondary"
          style={{ width: "100%", marginTop: 15 }}
          onClick={() =>
            authClient.signIn.social({ provider: "google", callbackURL: "/dashboard" })
          }
        >
          Continue with Google
        </Button>
      )}
      <div className="auth-footer">
        {mode === "sign-in" ? (
          <>
            <Link href="/forgot-password">Forgot your password?</Link>
            <p>
              <Link href="/verify-email">Resend verification email</Link>
            </p>
            <p style={{ marginTop: 18 }}>
              New here? <Link href="/sign-up">Create an account</Link>
            </p>
          </>
        ) : (
          <>
            <p>
              <Link href="/verify-email">Resend verification email</Link>
            </p>
            Already learning with us? <Link href="/sign-in">Sign in</Link>
          </>
        )}
      </div>
    </>
  );
}
export function PasswordForm({
  reset = false,
  localMail = false,
}: {
  reset?: boolean;
  localMail?: boolean;
}) {
  const hydrated = useHydrated();
  const params = useSearchParams();
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(
    reset && (params.has("error") || !params.get("token"))
      ? "This reset link is invalid or expired. Request a new link."
      : "",
  );
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          const result = reset
            ? await authClient.resetPassword({
                newPassword: value,
                token: params.get("token") ?? "",
              })
            : await authClient.requestPasswordReset({
                email: value,
                redirectTo: "/reset-password",
              });
          if (result.error) setError(result.error.message ?? "Request failed");
          else {
            if (reset) window.history.replaceState(null, "", "/reset-password");
            setMessage(
              reset
                ? "Password updated. You can now sign in."
                : localMail
                  ? "If this account exists, a reset link was saved to the local mailbox. No inbox email is sent in local mode."
                  : "If this account exists, a reset link has been sent. Check your inbox.",
            );
          }
        } catch {
          setError("Please try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset
        disabled={!hydrated || busy}
        className="password-fields"
        style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
      >
        {localMail && !reset && (
          <p role="note">
            Local email mode: after requesting a link, run{" "}
            <code>npm run mail:reset -- your@email.com</code> in the project terminal to retrieve
            it. Links expire after 15 minutes.
          </p>
        )}
        <label>
          {reset ? "New password" : "Email address"}
          <input
            type={reset ? "password" : "email"}
            required
            minLength={reset ? 10 : undefined}
            maxLength={reset ? 128 : 254}
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        <Button disabled={busy || (reset && (!params.get("token") || !!message))}>
          {reset ? "Reset password" : "Send reset link"}
        </Button>
        {message && <p className="success">{message}</p>}
        {error && <p className="error">{error}</p>}
        <div className="password-links">
          {reset && (
            <Link href="/forgot-password" className="text-link">
              Request a new reset link
            </Link>
          )}
          <Link href="/sign-in" className="text-link">
            Back to sign in
          </Link>
        </div>
      </fieldset>
    </form>
  );
}

export function VerificationForm() {
  const hydrated = useHydrated();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  return (
    <>
      {params.has("error") ? (
        <p role="alert" className="error">
          This verification link is invalid, expired or already used. Request a new link below.
        </p>
      ) : params.get("verified") === "1" ? (
        <p role="status" className="success">
          Email verified. You can now sign in.
        </p>
      ) : (
        <p>Verify your email before signing in. Verification links expire after 30 minutes.</p>
      )}
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError("");
          setMessage("");
          try {
            const result = await authClient.sendVerificationEmail({
              email,
              callbackURL: "/verify-email?verified=1",
            });
            if (result.error) setError(result.error.message ?? "Please try again.");
            else
              setMessage(
                "If this account needs verification, a link has been sent. Check your inbox.",
              );
          } catch {
            setError("Unable to connect. Please try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Email address
          <input
            disabled={!hydrated || busy}
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <Button disabled={busy}>{busy ? "Sending…" : "Resend verification email"}</Button>
        {message && (
          <p role="status" className="success">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </form>
      <Link href="/sign-in" className="text-link">
        Back to sign in
      </Link>
    </>
  );
}
