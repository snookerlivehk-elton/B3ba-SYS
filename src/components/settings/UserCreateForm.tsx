"use client";

import { useActionState } from "react";
import {
  createUserAction,
  type SettingsActionState,
} from "@/app/actions/settings";
import { UserFormFields } from "./UserFormFields";

const initial: SettingsActionState = {};

export function UserCreateForm() {
  const [state, formAction, pending] = useActionState(createUserAction, initial);

  return (
    <form action={formAction} className="form-with-fixed-cta">
      <UserFormFields passwordMode="create" />
      {state.error ? <p className="form-msg--error">{state.error}</p> : null}
      <div className="party-sticky-actions">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "建立中…" : "建立使用者"}
        </button>
      </div>
    </form>
  );
}
