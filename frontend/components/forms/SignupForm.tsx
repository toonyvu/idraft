"use client";
import { useState } from "react";
import Link from "next/link";
import { signup } from "@/api/signup";
import { useRouter } from "next/navigation";
import {
  authButton,
  authCard,
  authError,
  authInput,
  authLabel,
  authLink,
} from "./authStyles";

export default function SignupForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordR, setPasswordR] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const passwordsMismatch = passwordR.length > 0 && password !== passwordR;

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!username.trim() || !email.trim() || !password || !passwordR) {
      setError("Please fill in every field.");
      return;
    }

    if (password !== passwordR) {
      setError("Passwords do not match.");
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      await signup(email.trim(), password, username.trim());
      setSuccess(true);

      setTimeout(() => {
        router.push("/login");
      }, 2000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Sign up failed. Please try again.",
      );
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className={authCard}>
        <div className="h-1 bg-blood" />
        <div className="p-8 text-center">
          <h1 className="text-3xl font-semibold tracking-wide text-stone-100">
            Account Created
          </h1>
          <p className="mt-3 text-stone-400">
            Taking you to the sign in page...
          </p>
          <p className="mt-6">
            <Link href="/login" className={authLink}>
              Sign in now
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={authCard}>
      <div className="h-1 bg-blood" />
      <div className="p-8">
        <h1 className="text-3xl font-semibold tracking-wide text-stone-100">
          Sign Up
        </h1>
        <p className="mt-1 text-stone-500">
          Create an account to run your tournaments.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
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
            <label htmlFor="email" className={authLabel}>
              Email
            </label>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              id="email"
              autoComplete="email"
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
              autoComplete="new-password"
              className={authInput}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="passwordR" className={authLabel}>
              Repeat Password
            </label>
            <input
              value={passwordR}
              onChange={(e) => setPasswordR(e.target.value)}
              type="password"
              id="passwordR"
              autoComplete="new-password"
              aria-invalid={passwordsMismatch ? true : undefined}
              className={authInput}
            />
            {passwordsMismatch && (
              <p className="text-sm text-red-500">Passwords do not match.</p>
            )}
          </div>

          {error && (
            <p role="alert" className={authError}>
              {error}
            </p>
          )}

          <button type="submit" disabled={submitting} className={authButton}>
            {submitting ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <p className="mt-8 border-t border-stone-800 pt-6 text-center text-stone-500">
          Already have an account?{" "}
          <Link href="/login" className={authLink}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
