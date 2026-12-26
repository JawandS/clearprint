import { ClearprintWorkbench } from "@/components/ClearprintWorkbench";
import { isRequestUnlocked } from "@/lib/auth";
import { getOpenAIConfigStatus } from "@/lib/openai-router";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const unlocked = await isRequestUnlocked();
  const initialStatus = getOpenAIConfigStatus(unlocked);
  return <ClearprintWorkbench initialStatus={initialStatus} />;
}
