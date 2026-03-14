import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'NutriMind – Dein KI-Ernährungs-Coach',
  description:
    'Tracke deine Mahlzeiten per Foto, erhalte personalisierte Coaching-Empfehlungen.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de">
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
        {children}
      </body>
    </html>
  );
}
