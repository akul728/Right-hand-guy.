"use client";

import Link from "next/link";
import { AuthForm, AuthHeader, Field, FormSuccess, Input } from "./auth-ui";
import { requestPasswordResetAction } from "@/lib/actions/auth";

export function ForgotPasswordForm() {
  return (
    <div>
      <AuthHeader
        title="Reset your password"
        subtitle="Enter your email and we'll send you a link to choose a new password."
      />
      <AuthForm action={requestPasswordResetAction} submitLabel="Send reset link">
        {(state) => (
          <>
            <FormSuccess message={state.message}>
              {state.devResetUrl ? (
                <p className="mt-2 break-all text-xs">
                  No email provider configured, so here is your link:{" "}
                  <Link href={state.devResetUrl} className="font-medium underline">
                    {state.devResetUrl}
                  </Link>
                </p>
              ) : null}
            </FormSuccess>
            <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
              <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
            </Field>
          </>
        )}
      </AuthForm>
      <p className="mt-8 text-center text-sm text-fg-muted">
        Remembered it?{" "}
        <Link href="/login" className="font-medium text-brand hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
