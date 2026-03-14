'use client';

import Link from 'next/link';
import type { Notification } from '@/types/database';

interface Props {
  notification: Notification;
  onDismiss: (id: string) => void;
}

export function WellbeingReminder({ notification, onDismiss }: Props) {
  const mealParam = notification.meal_id ? `?meal_id=${notification.meal_id}` : '';

  return (
    <div className="fixed top-4 left-4 right-4 z-50 mx-auto max-w-lg animate-slide-down rounded-xl bg-white p-4 shadow-xl border border-emerald-100">
      <div className="flex items-start gap-3">
        <span className="text-2xl">💚</span>
        <div className="flex-1">
          <p className="font-medium text-gray-800">Wie fühlst du dich?</p>
          <p className="text-sm text-gray-500">
            Zeit für dein Wohlbefinden-Check-in.
          </p>
          <div className="mt-3 flex gap-2">
            <Link
              href={`/wellbeing/new${mealParam}`}
              onClick={() => onDismiss(notification.id)}
              className="rounded-lg bg-emerald-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Jetzt eintragen
            </Link>
            <button
              onClick={() => onDismiss(notification.id)}
              className="rounded-lg border border-gray-300 px-4 py-1.5 text-sm text-gray-500 hover:bg-gray-50"
            >
              Später
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
