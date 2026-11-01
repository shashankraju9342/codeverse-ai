import { AuthForm } from "@/features/auth/auth-form";
import { Brand } from "@/components/brand";
import Link from "next/link";
export default function SignUp() {
  return (
    <main id="main" className="auth-wrap">
      <Brand />
      <h1>A new chapter starts here.</h1>
      <p>Create your free learning account.</p>
      <div className="card auth-card">
        <AuthForm mode="sign-up" google={!!process.env.GOOGLE_CLIENT_ID} />
      </div>
      <p className="tiny" style={{ marginTop: 20 }}>
        By creating an account, you agree to the{" "}
        <Link className="accent" href="/terms">
          terms
        </Link>{" "}
        and acknowledge the{" "}
        <Link className="accent" href="/privacy">
          privacy policy
        </Link>
        .
      </p>
    </main>
  );
}
