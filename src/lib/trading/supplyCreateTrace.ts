import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

const DEFAULT_LOG_FILE = path.join(process.cwd(), "logs", "supply-create.log");
const TEXT_LIMIT = 180;

export type SupplyCreateTrace = {
  requestId: string;
  step: string;
  [key: string]: unknown;
};

export function supplyCreateLogFile(): string {
  const configured = process.env.SUPPLY_CREATE_LOG?.trim();
  return configured || DEFAULT_LOG_FILE;
}

/** One JSON line. `ts` is UTC. */
export function formatSupplyCreateTrace(event: SupplyCreateTrace, now = new Date()): string {
  return JSON.stringify({ ts: now.toISOString(), ...event });
}

export function summarizeSupplyForm(formData: FormData): Record<string, string[]> {
  const fields: Record<string, string[]> = {};
  for (const [key, value] of formData.entries()) {
    const text =
      typeof value === "string"
        ? value
        : `[file ${value.name} ${value.size}b ${value.type}]`;
    const clipped = text.length > TEXT_LIMIT ? `${text.slice(0, TEXT_LIMIT)}…` : text;
    (fields[key] ??= []).push(clipped);
  }
  return fields;
}

export async function traceSupplyCreate(event: SupplyCreateTrace): Promise<void> {
  const line = formatSupplyCreateTrace(event);
  console.log(`[supply-create] ${line}`);
  const file = supplyCreateLogFile();
  try {
    await mkdir(path.dirname(file), { recursive: true });
    await appendFile(file, `${line}\n`, "utf8");
  } catch (error) {
    console.error("[supply-create] log file write failed", error);
  }
}
