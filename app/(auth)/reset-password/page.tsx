import { Suspense } from "react";
import { PasswordForm } from "@/features/auth/auth-form";
import { Brand } from "@/components/brand";
export default function Page() {
  return (
    <main id="main" className="auth-wrap">
      <Brand />
      <h1>Choose a new password.</h1>
      <div className="card">
        <Suspense>
          <PasswordForm reset />
        </Suspense>
      </div>
    </main>
  );
}
