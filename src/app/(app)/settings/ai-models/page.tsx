import Link from "next/link";
import { ShellPage } from "@/components/ShellPage";
import { AiModelSettingsForm } from "@/components/settings/AiModelSettingsForm";
import {
  OPENROUTER_DEEPSEEK_CHAT,
  OPENROUTER_DEEPSEEK_VISION,
} from "@/lib/ai/models";
import { describeConfiguredAiModels } from "@/lib/ai/modelConfig";
import { requireSettingsContext } from "@/lib/auth/require";
import { openRouterKeyConfigured } from "@/lib/trading/settingsAiModels";

export default async function SettingsAiModelsPage() {
  await requireSettingsContext();

  const aiModels = await describeConfiguredAiModels();
  const keyConfigured = openRouterKeyConfigured();

  return (
    <ShellPage
      title="AI 模型"
      description="仅 SYS_ADMIN：OpenRouter 文字／Vision 模型槽。API Key 只放伺服器环境变数。"
    >
      <Link href="/settings" className="party-back">
        ← 返回设定
      </Link>

      <AiModelSettingsForm
        text={aiModels.text}
        vision={aiModels.vision}
        keyConfigured={keyConfigured}
        defaults={{
          text: OPENROUTER_DEEPSEEK_CHAT,
          vision: OPENROUTER_DEEPSEEK_VISION,
        }}
      />
    </ShellPage>
  );
}
