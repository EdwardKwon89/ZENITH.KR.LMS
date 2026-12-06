// TASK-B-361 (Issue #1367) — S3 청구서 목록 /shipper/statements (화주, 조회 전용).
// TASK-B-423 (Issue #1686) — 첫 진입은 KST 최근 3개월, 조건·페이지는 서버 질의.
import { StatementsList } from '@/components/finance/statements';
import { guardStatementRoute } from '@/components/finance/statements/page-helpers';
import { loadStatementListInitialData } from '@/components/finance/statements/initial-data';

export default async function ShipperStatementsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const { cfg } = await guardStatementRoute('shipper');
  const data = await loadStatementListInitialData();
  return (
    <StatementsList
      statements={data.statements}
      basePath={cfg.basePath}
      canCreate={cfg.canCreate}
      locale={locale}
      loadError={data.loadError}
      initialTotal={data.total}
      initialPage={data.page}
      pageSize={data.pageSize}
      initialRange={data.range}
      targets={data.targets}
      targetsError={data.targetsError}
    />
  );
}
