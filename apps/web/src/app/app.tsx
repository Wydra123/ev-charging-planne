import { HealthStatus } from '../features/health/health-status';

export function App() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">EV Charging Planner</h1>
      <HealthStatus />
    </main>
  );
}
