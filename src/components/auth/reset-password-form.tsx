"use client";

import Link from "next/link";
import { AuthForm, AuthHeader, Field, FormSuccess, PasswordInput } from "./auth-ui";
import { resetPasswordAction } from "@/lib/actions/auth";

export function ResetPasswordForm({ token }: { token: string }) {
  return (
    <div>
      <AuthHeader title="Choose a new password" subtitle="Your reset link is valid for one hour." />
      <AuthForm action={resetPasswordAction} submitLabel="Update password">
        {(state) => (
          <>
            <FormSuccess message={state.message}>
              <Link href="/login" className="mt-2 inline-block text-sm font-medium underline">
                Go to sign in
              </Link>
            </FormSuccess>
            <input type="hidden" name="token" value={token} />
            <Field label="New password" htmlFor="password" error={state.fieldErrors?.password}>
              <PasswordInput id="password" name="password" autoComplete="new-password" required />
            </Field>
            <Field label="Confirm password" htmlFor="confirm" error={state.fieldErrors?.confirm}>
              <PasswordInput id="confirm" name="confirm" autoComplete="new-password" required />
            </Field>
          </>
        )}
      </AuthForm>
    </div>
  );
}
