"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AuthForm, AuthHeader, Field, Input, PasswordInput } from "./auth-ui";
import { Button } from "@/components/ui/button";
import { demoLoginAction, signInAction, type ActionState } from "@/lib/actions/auth";

export function LoginForm({ showDemo }: { showDemo: boolean }) {
  const [demoState, demoAction, demoPending] = useActionState(
    async (): Promise<ActionState> => demoLoginAction(),
    { ok: false } as ActionState,
  );

  return (
    <div>
      <AuthHeader title="Welcome back" subtitle="Pick up your preparation exactly where you left it." />
      <AuthForm action={signInAction} submitLabel="Sign in">
        {(state) => (
          <>
            <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
              <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
            </Field>
            <Field label="Password" htmlFor="password" error={state.fieldErrors?.password}>
              <PasswordInput id="password" name="password" autoComplete="current-password" placeholder="••••••••" required />
            </Field>
            <div className="flex justify-end">
              <Link href="/forgot-password" className="text-sm font-medium text-brand hover:underline">
                Forgot password?
              </Link>
            </div>
          </>
        )}
      </AuthForm>

      {showDemo ? (
        <form action={demoAction} className="mt-4">
          <Button type="submit" variant="outline" fullWidth loading={demoPending}>
            Explore the demo account
          </Button>
          {demoState.error ? <p className="mt-2 text-xs text-danger">{demoState.error}</p> : null}
          <p className="mt-2 text-center text-xs text-fg-subtle">
            Loaded with sample history so you can see analytics working.
          </p>
        </form>
      ) : null}

      <p className="mt-8 text-center text-sm text-fg-muted">
        New here?{" "}
        <Link href="/signup" className="font-medium text-brand hover:underline">
          Create your account
        </Link>
      </p>
    </div>
  );
}
