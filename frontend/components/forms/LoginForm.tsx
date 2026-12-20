"use client";
import { useState } from "react";
import Link from "next/link";
import { login } from "@/api/login";
import { useRouter } from "next/navigation";
import {
  authButton,
  authCard,
  authError,
  authInput,
  authLabel,
  authLink,
} from "./authStyles";

export default function LoginForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!username.trim() || !password) {
      setError("Please enter your username and password.");
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      await login(username.trim(), password);
      router.push("/tournaments");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Sign in failed. Please try again.",
      );
      setSubmitting(false);
    }
  };

  return (
    <div className={authCard}>
      <div className="h-1 bg-blood" />
      <div className="p-8">
        <h1 className="text-3xl font-semibold tracking-wide text-stone-100">
          Sign In
        </h1>
        <p className="mt-1 text-stone-500">Welcome back.</p>

        <form className="mt-8 flex flex-col gap-5" onSubmit={handleSubmit}>
          <div className="flex flex-col gap-1">
            <label htmlFor="username" className={authLabel}>
              Username
            </label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              type="text"
              id="username"
              autoComplete="username"
              className={authInput}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="password" className={authLabel}>
              Password
            </label>
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              id="password"
              autoComplete="current-password"
              className={authInput}
            />
          </div>

          {error && (
            <p role="alert" className={authError}>
              {error}
            </p>
          )}

          <button type="submit" disabled={submitting} className={authButton}>
            {submitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="mt-8 border-t border-stone-800 pt-6 text-center text-stone-500">
          Don&apos;t have an account?{" "}
          <Link href="/signup" className={authLink}>
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
