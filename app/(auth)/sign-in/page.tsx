import { AuthForm } from "@/features/auth/auth-form";
import { Brand } from "@/components/brand";
export default function SignIn() {
  return (
    <main id="main" className="auth-wrap">
      <Brand />
      <h1>Welcome back, explorer.</h1>
      <p>Your next breakthrough is waiting.</p>
      <div className="card auth-card">
        <AuthForm mode="sign-in" google={!!process.env.GOOGLE_CLIENT_ID} />
      </div>
      <p className="tiny" style={{ marginTop: 20 }}>
        Local demo accounts: student@example.com and admin@example.com. Use the password generated
        in your local configuration.
      </p>
    </main>
  );
}
