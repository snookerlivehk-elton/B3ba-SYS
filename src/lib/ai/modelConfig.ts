import { prisma } from "@/lib/db";
import {
  AI_TEXT_MODEL_KEY,
  AI_VISION_MODEL_KEY,
  describeTextModelSlot,
  describeVisionModelSlot,
  resolveTextModelSlot,
  resolveVisionModelSlot,
  type ResolvedAiModelSlot,
} from "@/lib/trading/settingsAiModels";

export async function getSystemConfigValue(
  key: string,
): Promise<string | null> {
  const row = await prisma.systemConfig.findUnique({
    where: { key },
    select: { value: true },
  });
  const v = row?.value?.trim();
  return v || null;
}

export async function upsertSystemConfigValue(
  key: string,
  value: string | null,
): Promise<void> {
  const trimmed = value?.trim() || "";
  if (!trimmed) {
    await prisma.systemConfig.deleteMany({ where: { key } });
    return;
  }
  await prisma.systemConfig.upsert({
    where: { key },
    create: { key, value: trimmed },
    update: { value: trimmed },
  });
}

export async function loadAiModelSlotOverrides(): Promise<{
  text: string | null;
  vision: string | null;
}> {
  const rows = await prisma.systemConfig.findMany({
    where: {
      key: { in: [AI_TEXT_MODEL_KEY, AI_VISION_MODEL_KEY] },
    },
    select: { key: true, value: true },
  });
  const map = new Map(rows.map((r) => [r.key, r.value.trim() || null]));
  return {
    text: map.get(AI_TEXT_MODEL_KEY) ?? null,
    vision: map.get(AI_VISION_MODEL_KEY) ?? null,
  };
}

export async function describeConfiguredAiModels(): Promise<{
  text: ResolvedAiModelSlot;
  vision: ResolvedAiModelSlot;
}> {
  const overrides = await loadAiModelSlotOverrides();
  return {
    text: describeTextModelSlot(overrides.text),
    vision: describeVisionModelSlot(overrides.vision),
  };
}

/** Text slot for proofread / SPEC structure / intake assist. */
export async function getConfiguredTextModel(): Promise<string> {
  const db = await getSystemConfigValue(AI_TEXT_MODEL_KEY);
  return resolveTextModelSlot(db);
}

/** Vision slot for image OCR. */
export async function getConfiguredVisionModel(): Promise<string> {
  const db = await getSystemConfigValue(AI_VISION_MODEL_KEY);
  return resolveVisionModelSlot(db);
}
