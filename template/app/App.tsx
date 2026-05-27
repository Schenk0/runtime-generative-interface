import { KpiCards } from './components/KpiCards';
import { RevenueChart } from './components/RevenueChart';
import { CustomerTable } from './components/CustomerTable';
import { ActivityFeed } from './components/ActivityFeed';
import { SegmentsBreakdown } from './components/SegmentsBreakdown';

export default function App() {
  return (
    <div className="page-grid relative mx-auto max-w-[1140px] px-6 pb-10 pt-7">
      <header className="relative z-1">
        <h1 className="m-0 mb-1 text-[2rem] font-light leading-tight tracking-tight">
          PulseBoard
        </h1>
        <p className="m-0 text-base font-light text-text-muted">
          Customer success &amp; retention analytics
        </p>
      </header>

      <KpiCards />

      <div className="relative z-1 mb-6 grid grid-cols-1 gap-3 md:grid-cols-[2fr_1fr]">
        <RevenueChart />
        <SegmentsBreakdown />
      </div>

      <CustomerTable />
      <ActivityFeed />
    </div>
  );
}
