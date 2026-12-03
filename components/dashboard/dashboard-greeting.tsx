'use client';

import { useSyncExternalStore } from 'react';

interface DashboardGreetingProps {
  firstName: string | null;
  serifClassName: string;
}

function getGreetingForHour(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const emptySubscribe = () => () => {};

let cachedTimestampMinute = -1;
let cachedSnapshot = '';

function getClientGreetingSnapshot(): string {
  const now = new Date();
  const minuteBucket = Math.floor(now.getTime() / 60_000);
  if (minuteBucket === cachedTimestampMinute && cachedSnapshot) {
    return cachedSnapshot;
  }

  const greeting = getGreetingForHour(now.getHours());
  const dateLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
    .format(now)
    .toUpperCase();

  cachedTimestampMinute = minuteBucket;
  cachedSnapshot = `${greeting}|${dateLabel}`;
  return cachedSnapshot;
}

const getServerGreetingSnapshot = () => null;

export function DashboardGreeting({ firstName, serifClassName }: DashboardGreetingProps) {
  const snapshot = useSyncExternalStore(
    emptySubscribe,
    getClientGreetingSnapshot,
    getServerGreetingSnapshot
  );

  const [greeting, dateLabel] = snapshot
    ? snapshot.split('|')
    : ['Welcome back', null];

  const headline = firstName ? `${greeting}, ${firstName}.` : `${greeting}.`;

  return (
    <div className="min-w-0">
      <p className="h-4 text-[11px] font-medium uppercase tracking-[0.2em] text-rack-muted">
        {dateLabel ?? '\u00A0'}
      </p>
      <h1
        className={`${serifClassName} dashboard-serif-display mt-1.5 text-[clamp(2.1rem,3.4vw,2.85rem)] font-normal leading-[1.06] tracking-[-0.02em] text-rack-text`}
      >
        {headline}
      </h1>
      <p className="mt-1.5 text-sm text-rack-muted">
        A little more style, a little less effort.
      </p>
    </div>
  );
}
