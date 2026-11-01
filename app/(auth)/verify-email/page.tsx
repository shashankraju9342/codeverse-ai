import { Suspense } from "react";
import { VerificationForm } from "@/features/auth/auth-form";
import { Brand } from "@/components/brand";
export default function Page() {
  return (
    <main id="main" className="auth-wrap">
      <Brand />
      <h1>Verify your email.</h1>
      <div className="card">
        <Suspense>
          <VerificationForm />
        </Suspense>
      </div>
    </main>
  );
}
