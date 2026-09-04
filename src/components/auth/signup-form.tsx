"use client";

import Link from "next/link";
import { AuthForm, AuthHeader, Field, Input, PasswordInput } from "./auth-ui";
import { signUpAction } from "@/lib/actions/auth";

export function SignupForm() {
  return (
    <div>
      <AuthHeader
        title="Start preparing"
        subtitle="Create your workspace — it takes about a minute to set up."
      />
      <AuthForm action={signUpAction} submitLabel="Create account">
        {(state) => (
          <>
            <Field label="Full name" htmlFor="name" error={state.fieldErrors?.name}>
              <Input id="name" name="name" autoComplete="name" placeholder="Aarav Sharma" required />
            </Field>
            <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
              <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
            </Field>
            <Field
              label="Password"
              htmlFor="password"
              error={state.fieldErrors?.password}
              hint="At least 8 characters with a letter and a number."
            >
              <PasswordInput id="password" name="password" autoComplete="new-password" placeholder="••••••••" required />
            </Field>
          </>
        )}
      </AuthForm>
      <p className="mt-6 text-center text-xs text-fg-subtle">
        By creating an account you agree to keep your study data in this workspace. You can export or delete it any
        time from Settings.
      </p>
      <p className="mt-6 text-center text-sm text-fg-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
