"use server";

import { requireTradingContext } from "@/lib/auth/require";
import {
  fillIntakeFromText,
  type IntakeFillResult,
  type IntakeKind,
} from "@/lib/ai/intakeFill";
import { loadFieldLexicon } from "@/lib/trading/loadFieldLexicon";

export async function parseIntakeTextAction(args: {
  kind: IntakeKind;
  text: string;
}): Promise<IntakeFillResult> {
  await requireTradingContext();
  const lexicon = await loadFieldLexicon();
  return fillIntakeFromText({
    kind: args.kind,
    rawText: args.text,
    lexicon,
  });
}
