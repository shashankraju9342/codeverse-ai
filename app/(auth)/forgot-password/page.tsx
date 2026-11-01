import { Suspense } from "react";
import { PasswordForm } from "@/features/auth/auth-form";
import { Brand } from "@/components/brand";
import { emailTransport } from "@/services/email";
export default function Page() {
  return (
    <main id="main" className="auth-wrap">
      <Brand />
      <h1>Find your way back.</h1>
      <div className="card">
        <Suspense>
          <PasswordForm
            localMail={process.env.NODE_ENV === "development" && emailTransport() === "local"}
          />
        </Suspense>
      </div>
    </main>
  );
}
