"use client";

import { useActionState } from "react";
import type { AppRole } from "@prisma/client";
import {
  updateUserAction,
  type SettingsActionState,
} from "@/app/actions/settings";
import { UserFormFields } from "./UserFormFields";

const initial: SettingsActionState = {};

export function UserEditForm({
  user,
}: {
  user: {
    id: string;
    email: string;
    name: string | null;
    role: AppRole;
    canEdit: boolean;
    isActive: boolean;
  };
}) {
  const [state, formAction, pending] = useActionState(updateUserAction, initial);

  return (
    <form action={formAction}>
      <input type="hidden" name="userId" value={user.id} />
      <UserFormFields
        passwordMode="edit"
        defaults={{
          email: user.email,
          name: user.name,
          role: user.role,
          canEdit: user.canEdit,
          isActive: user.isActive,
        }}
      />
      {state.error ? <p className="form-msg--error">{state.error}</p> : null}
      {state.ok && state.message ? (
        <p className="form-msg--ok">{state.message}</p>
      ) : null}
      <div className="party-actions">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "储存中…" : "储存变更"}
        </button>
      </div>
    </form>
  );
}
