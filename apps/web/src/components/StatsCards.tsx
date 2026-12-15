import type { Stats } from '../types';

interface StatsCardsProps {
  stats: Stats | null;
}

export function StatsCards({ stats }: StatsCardsProps) {
  const cards = [
    { label: 'Open', value: stats?.open ?? 0, hint: `${stats?.byStatus.in_progress ?? 0} in progress` },
    { label: 'Due today', value: stats?.dueToday ?? 0, hint: 'Finish before midnight' },
    { label: 'Overdue', value: stats?.overdue ?? 0, hint: 'Past the due date', tone: 'alert' },
    {
      label: 'Completed',
      value: stats?.completed ?? 0,
      hint: `${stats?.completionRate ?? 0}% of all tasks`,
    },
  ];

  return (
    <section className="stats" aria-label="Overview">
      {cards.map((card) => (
        <article key={card.label} className={`stat-card${card.tone === 'alert' ? ' stat-alert' : ''}`}>
          <span className="stat-label">{card.label}</span>
          <strong className="stat-value">{card.value}</strong>
          <span className="stat-hint">{card.hint}</span>
        </article>
      ))}
    </section>
  );
}
