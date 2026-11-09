"use client";

import { login, signup } from "@/app/actions/auth";
import { CURRENCIES } from "@/lib/money";
import { ActionForm, SubmitButton } from "./action-form";
import { Label, inputClass } from "./ui";

export function LoginForm({ next }: { next: string }) {
  return (
    <ActionForm action={login} resetOnSuccess={false} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <div>
        <Label htmlFor="login-email">Email</Label>
        <input id="login-email" name="email" type="email" required autoComplete="email" className={inputClass} />
      </div>
      <div>
        <Label htmlFor="login-password">Password</Label>
        <input id="login-password" name="password" type="password" required autoComplete="current-password" className={inputClass} />
      </div>
      <SubmitButton className="w-full" pendingText="Logging in…">
        Log in
      </SubmitButton>
    </ActionForm>
  );
}

export function SignupForm() {
  return (
    <ActionForm action={signup} resetOnSuccess={false} className="space-y-4">
      <div>
        <Label htmlFor="signup-name">Name</Label>
        <input id="signup-name" name="name" required maxLength={60} autoComplete="given-name" className={inputClass} />
      </div>
      <div>
        <Label htmlFor="signup-email">Email</Label>
        <input id="signup-email" name="email" type="email" required autoComplete="email" className={inputClass} />
      </div>
      <div>
        <Label htmlFor="signup-password">Password</Label>
        <input
          id="signup-password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className={inputClass}
        />
        <p className="mt-1 text-xs text-muted">At least 8 characters.</p>
      </div>
      <div>
        <Label htmlFor="signup-currency">Currency</Label>
        <select id="signup-currency" name="currency" defaultValue="PHP" className={inputClass}>
          {CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <SubmitButton className="w-full" pendingText="Creating your account…">
        Create account
      </SubmitButton>
    </ActionForm>
  );
}
