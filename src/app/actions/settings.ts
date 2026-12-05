"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { requireSettingsContext } from "@/lib/auth/require";
import {
  createSessionToken,
  setSessionCookie,
} from "@/lib/auth/session";
import { PermissionError, assertCanAccessSettings } from "@/lib/trading/permissions";
import { upsertSystemConfigValue } from "@/lib/ai/modelConfig";
import { currencyValuesFromForm } from "@/lib/trading/settingsCurrency";
import {
  AI_TEXT_MODEL_KEY,
  AI_VISION_MODEL_KEY,
  aiModelValuesFromForm,
} from "@/lib/trading/settingsAiModels";
import {
  normalizeTradeTermLabel,
  tradeTermValuesFromForm,
} from "@/lib/trading/settingsTradeTerms";
import {
  assertSafeUserUpdate,
  userValuesFromForm,
} from "@/lib/trading/settingsUsers";

export type SettingsActionState = {
  error?: string;
  ok?: boolean;
  message?: string;
};

function formError(message: string): SettingsActionState {
  return { error: message };
}

async function requireAdminOrError(): Promise<
  | { ok: true; ctx: Awaited<ReturnType<typeof requireSettingsContext>> }
  | { ok: false; state: SettingsActionState }
> {
  try {
    const ctx = await requireSettingsContext();
    assertCanAccessSettings(ctx);
    return { ok: true, ctx };
  } catch (e) {
    if (e instanceof PermissionError) return { ok: false, state: formError(e.message) };
    throw e;
  }
}

function revalidateSettings(userId?: string) {
  revalidatePath("/settings");
  revalidatePath("/settings/users");
  if (userId) revalidatePath(`/settings/users/${userId}`);
}

function revalidateCurrencySettings() {
  revalidatePath("/settings");
  revalidatePath("/settings/currencies");
}

function revalidateTradeTermSettings() {
  revalidatePath("/settings");
  revalidatePath("/settings/trade-terms");
  revalidatePath("/supplies/new");
  revalidatePath("/customers/new");
}

function revalidateAiModelSettings() {
  revalidatePath("/settings");
  revalidatePath("/settings/ai-models");
}

async function refreshOwnSessionIfNeeded(args: {
  actorUserId: string;
  user: {
    id: string;
    email: string;
    name: string | null;
    role: "SYS_ADMIN" | "USER";
    canEdit: boolean;
  };
}) {
  if (args.actorUserId !== args.user.id) return;
  const token = await createSessionToken({
    userId: args.user.id,
    email: args.user.email,
    role: args.user.role,
    name: args.user.name,
    canEdit: args.user.canEdit,
  });
  await setSessionCookie(token);
}

export async function createUserAction(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const gate = await requireAdminOrError();
  if (!gate.ok) return gate.state;

  const parsed = userValuesFromForm(formData, { passwordRequired: true });
  if (!parsed.ok) return formError(parsed.error);
  const values = parsed.values;
  if (!values.password) return formError("请设定密码");

  const existing = await prisma.user.findUnique({
    where: { email: values.email },
    select: { id: true },
  });
  if (existing) return formError("该邮箱已存在");

  const user = await prisma.user.create({
    data: {
      email: values.email,
      name: values.name,
      role: values.role,
      canEdit: values.canEdit,
      isActive: values.isActive,
      passwordHash: hashPassword(values.password),
    },
  });

  revalidateSettings(user.id);
  redirect(`/settings/users/${user.id}`);
}

export async function updateUserAction(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const gate = await requireAdminOrError();
  if (!gate.ok) return gate.state;
  const { ctx } = gate;

  const userId = String(formData.get("userId") || "").trim();
  if (!userId) return formError("缺少使用者 id");

  const parsed = userValuesFromForm(formData, { passwordRequired: false });
  if (!parsed.ok) return formError(parsed.error);
  const values = parsed.values;

  const existing = await prisma.user.findUnique({ where: { id: userId } });
  if (!existing) return formError("使用者不存在");

  const emailTaken = await prisma.user.findFirst({
    where: { email: values.email, NOT: { id: userId } },
    select: { id: true },
  });
  if (emailTaken) return formError("该邮箱已被其他帐号使用");

  const sysAdminCount = await prisma.user.count({
    where: { role: "SYS_ADMIN", isActive: true },
  });
  const safety = assertSafeUserUpdate({
    actorUserId: ctx.userId,
    targetUserId: userId,
    previousRole: existing.role,
    nextRole: values.role,
    nextIsActive: values.isActive,
    sysAdminCount,
  });
  if (safety) return formError(safety);

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      email: values.email,
      name: values.name,
      role: values.role,
      canEdit: values.canEdit,
      isActive: values.isActive,
      ...(values.password
        ? { passwordHash: hashPassword(values.password) }
        : {}),
    },
  });

  await refreshOwnSessionIfNeeded({ actorUserId: ctx.userId, user: updated });

  revalidateSettings(userId);
  return {
    ok: true,
    message: values.password ? "已储存（含新密码）" : "已储存",
  };
}

export async function addCurrencyAction(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const gate = await requireAdminOrError();
  if (!gate.ok) return gate.state;

  const parsed = currencyValuesFromForm(formData);
  if (!parsed.ok) return formError(parsed.error);
  const values = parsed.values;

  const existing = await prisma.currencyDict.findUnique({
    where: { code: values.code },
  });
  if (existing) {
    if (existing.isActive) return formError(`币种 ${values.code} 已存在`);
    await prisma.currencyDict.update({
      where: { code: values.code },
      data: {
        labelZh: values.labelZh,
        labelEn: values.labelEn,
        isActive: true,
      },
    });
  } else {
    const maxSort = await prisma.currencyDict.aggregate({
      _max: { sortOrder: true },
    });
    await prisma.currencyDict.create({
      data: {
        code: values.code,
        labelZh: values.labelZh,
        labelEn: values.labelEn,
        isActive: true,
        sortOrder: (maxSort._max.sortOrder ?? -1) + 1,
      },
    });
  }

  revalidateCurrencySettings();
  return { ok: true, message: `已加入币种 ${values.code}` };
}

export async function addTradeTermAction(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const gate = await requireAdminOrError();
  if (!gate.ok) return gate.state;

  const parsed = tradeTermValuesFromForm(formData);
  if (!parsed.ok) return formError(parsed.error);
  const values = parsed.values;

  const existing = await prisma.tradeTermDict.findUnique({
    where: { code: values.code },
  });
  if (existing) {
    if (existing.isActive) return formError(`贸易条款 ${values.code} 已存在`);
    await prisma.tradeTermDict.update({
      where: { code: values.code },
      data: {
        labelZh: values.labelZh,
        labelEn: values.labelEn,
        isActive: true,
      },
    });
  } else {
    const maxSort = await prisma.tradeTermDict.aggregate({
      _max: { sortOrder: true },
    });
    await prisma.tradeTermDict.create({
      data: {
        code: values.code,
        labelZh: values.labelZh,
        labelEn: values.labelEn,
        isActive: true,
        sortOrder: (maxSort._max.sortOrder ?? -1) + 1,
      },
    });
  }

  revalidateTradeTermSettings();
  return { ok: true, message: `已加入贸易条款 ${values.code}` };
}

export async function updateTradeTermAction(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const gate = await requireAdminOrError();
  if (!gate.ok) return gate.state;

  const termId = String(formData.get("termId") || "").trim();
  if (!termId) return formError("缺少条款 id");

  const labelZh = normalizeTradeTermLabel(formData.get("labelZh"));
  if (!labelZh) return formError("请填写中文名称");
  const labelEnRaw = normalizeTradeTermLabel(formData.get("labelEn"));

  const existing = await prisma.tradeTermDict.findUnique({
    where: { id: termId },
  });
  if (!existing) return formError("贸易条款不存在");
  if (!existing.isActive) return formError("该条款已停用");

  await prisma.tradeTermDict.update({
    where: { id: termId },
    data: {
      labelZh,
      labelEn: labelEnRaw || null,
    },
  });

  revalidatePath("/settings");
  revalidatePath("/settings/trade-terms");
  return { ok: true, message: `已更新 ${existing.code}` };
}

export async function deactivateTradeTermAction(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const gate = await requireAdminOrError();
  if (!gate.ok) return gate.state;

  const termId = String(formData.get("termId") || "").trim();
  if (!termId) return formError("缺少条款 id");

  const existing = await prisma.tradeTermDict.findUnique({
    where: { id: termId },
  });
  if (!existing) return formError("贸易条款不存在");
  if (!existing.isActive) return formError("该条款已停用");

  await prisma.tradeTermDict.update({
    where: { id: termId },
    data: { isActive: false },
  });

  revalidateTradeTermSettings();
  return { ok: true, message: `已停用 ${existing.code}` };
}

export async function updateAiModelsAction(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const gate = await requireAdminOrError();
  if (!gate.ok) return gate.state;

  const parsed = aiModelValuesFromForm(formData);
  if (!parsed.ok) return formError(parsed.error);
  const { textModel, visionModel } = parsed.values;

  await upsertSystemConfigValue(AI_TEXT_MODEL_KEY, textModel);
  await upsertSystemConfigValue(AI_VISION_MODEL_KEY, visionModel);

  revalidateAiModelSettings();
  return {
    ok: true,
    message:
      !textModel && !visionModel
        ? "已清除资料库覆写；将使用环境变数／内建预设"
        : "已储存 OpenRouter 模型槽",
  };
}
