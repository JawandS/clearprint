import { ReadlineWorkbench } from "@/components/ReadlineWorkbench";
import { getOpenAIConfigStatus } from "@/lib/openai-router";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const initialStatus = getOpenAIConfigStatus();
  return <ReadlineWorkbench initialStatus={initialStatus} />;
}
