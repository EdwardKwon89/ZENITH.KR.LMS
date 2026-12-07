import { requireAuth, denyShipperTargetRoute } from "@/lib/auth/guards";
import TradeDocumentClient from "./TradeDocumentClient";

export default async function TradeDocumentsPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const { profile } = await requireAuth();
  // TASK-B-422 (Issue #1679): 거부 경로 — 화주 4역할 화면 계층 거부
  if (denyShipperTargetRoute(profile)) return;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <TradeDocumentClient locale={locale} />
    </div>
  );
}
