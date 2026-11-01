"use client";
import { useRouter } from "next/navigation";
import { Button } from "./ui/button";
import { useAction } from "@/hooks/use-action";
export function ActionButton({
  action,
  body,
  children,
  href,
  variant = "default",
  confirm,
}: {
  action: string;
  body: unknown;
  children: React.ReactNode;
  href?: string;
  variant?: "default" | "secondary" | "ghost" | "danger";
  confirm?: string;
}) {
  const { run, pending, error } = useAction();
  const router = useRouter();
  return (
    <div>
      <Button
        variant={variant}
        disabled={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          run(action, body, () => {
            if (href) router.push(href);
            router.refresh();
          });
        }}
      >
        {pending ? "Saving…" : children}
      </Button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
