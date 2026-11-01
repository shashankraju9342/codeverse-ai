"use client";
import { useState } from "react";
export async function api<T = unknown>(action: string, body: unknown): Promise<T> {
  const response = await fetch(`/api/actions/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await response.json();
  if (!response.ok) throw new Error(json.error ?? "Something went wrong");
  return json.data;
}
export function useAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function run<T>(action: string, body: unknown, success?: (data: T) => void) {
    setPending(true);
    setError("");
    setMessage("");
    try {
      const data = await api<T>(action, body);
      setMessage("Saved successfully");
      success?.(data);
      return data;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setPending(false);
    }
  }
  return { pending, error, message, run };
}
