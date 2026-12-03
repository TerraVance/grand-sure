"use client";

import { useActionState } from "react";
import { loginAction, type LoginState } from "@/features/admin/actions";
import { adminInput, adminMuted, adminPrimaryBtn } from "@/features/admin/styles";

const initialState: LoginState = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <form action={formAction} className="space-y-5">
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-[#0A0A0A]">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className={adminInput}
          placeholder="you@grandsure.in"
        />
      </div>

      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-[#0A0A0A]">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          minLength={6}
          className={adminInput}
          placeholder="••••••••"
        />
      </div>

      {state.error ? (
        <p className="text-sm text-[#8B1E1E]" role="alert">
          {state.error}
        </p>
      ) : null}

      <button type="submit" className={`${adminPrimaryBtn} w-full`} disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>

      <p className={`${adminMuted} text-xs`}>Staff access only. Contact the owner if you need an account.</p>
    </form>
  );
}
