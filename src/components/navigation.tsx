'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Home', icon: '🏠' },
  { href: '/meals/new', label: 'Tracken', icon: '📸' },
  { href: '/wellbeing/new', label: 'Befinden', icon: '❤️' },
  { href: '/reports', label: 'Reports', icon: '📊' },
  { href: '/profile', label: 'Profil', icon: '👤' },
];

export function Navigation() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 border-t border-gray-200 bg-white md:hidden">
      <div className="mx-auto flex max-w-lg justify-around py-2">
        {NAV_ITEMS.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href} className={`flex flex-col items-center px-3 py-1 text-xs ${active ? 'text-emerald-600 font-semibold' : 'text-gray-400'}`}>
              <span className="text-lg">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
