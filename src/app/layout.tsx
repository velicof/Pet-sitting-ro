import type { Metadata, Viewport } from 'next';
import Link from '@/components/link';
import '@fontsource-variable/figtree/index.css';
import '@fontsource-variable/bricolage-grotesque/index.css';
import './globals.css';
import { BottomNav, Header } from '@/components/chrome';
import { SessionGuard } from '@/components/session';
import { APP_NAME, IS_DEMO, SITE_URL, SUPABASE_KEY, SUPABASE_URL } from '@/lib/config';
import { getMe } from '@/lib/supabase-server';
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${APP_NAME}: îngrijire pentru animale, între vecini`, template: `%s · ${APP_NAME}` },
  description: 'Găsește pe cineva de încredere care să aibă grijă de animalul tău. Gratuit sau la tariful ales de îngrijitor, cu 0 lei comision.',
  applicationName: APP_NAME,
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  icons: { icon: '/icons/icon.svg', apple: '/icons/apple.png' },
  robots: process.env.PUBLIC_INDEXING === '1' ? undefined : { index: false, follow: false },
  openGraph: { siteName: APP_NAME, locale: 'ro_RO', type: 'website' },
};
export const viewport: Viewport = { themeColor: '#ffffff', width: 'device-width', initialScale: 1 };
export default async function Layout({ children }: { children: React.ReactNode }) {
  if (!SUPABASE_URL || !SUPABASE_KEY)
    return (
      <html lang="ro">
        <body>
          <main className="wrap-narrow py-12">
            <h1 className="mb-3">{APP_NAME} se pregătește</h1>
            <p>Aplicația este instalată, dar baza de date nu este conectată încă. Pașii sunt în docs/CONFIGURARE.md.</p>
          </main>
        </body>
      </html>
    );
  const me = await getMe();
  return (
    <html lang="ro">
      <body className="flex min-h-dvh flex-col">
        <a href="#continut" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-paper focus:p-3">
          Sari la conținut
        </a>
        <SessionGuard userId={me?.id ?? null} />
        {IS_DEMO && (
          <p className="bg-ink px-4 py-1.5 text-center text-sm text-white">
            Mediu de test, date fictive.{' '}
            <Link href="/demo" className="font-semibold underline">
              Conturi demo
            </Link>
          </p>
        )}
        <Header me={me} name={APP_NAME} />
        {me?.status === 'suspended' && (
          <p role="status" className="bg-rust-soft px-4 py-2 text-center text-rust">
            Contul tău este suspendat. Poți încheia rezervările active.{' '}
            <Link href="/contestatie" className="font-semibold underline">
              Contestă decizia
            </Link>
          </p>
        )}
        <main id="continut" tabIndex={-1} className="flex-1 pb-12 outline-none">
          {children}
        </main>
        <footer className="border-t border-line bg-mist pb-24 pt-8 md:pb-8">
          <div className="wrap flex flex-col gap-4 text-[.95rem] md:flex-row md:justify-between">
            <p className="max-w-sm text-soft">
              Plata se face direct între membri. Platforma percepe 0 lei și nu încasează, nu garantează și nu rambursează bani.
            </p>
            <ul className="flex flex-wrap gap-x-5 gap-y-1">
              {[
                ['/siguranta', 'Siguranță'],
                ['/reguli', 'Reguli'],
                ['/ajutor', 'Ajutor'],
                ['/termeni', 'Termeni'],
                ['/confidentialitate', 'Confidențialitate'],
                ['/cookies', 'Cookies'],
                ['/surse-date', 'Surse hartă'],
              ].map(([h, t]) => (
                <li key={h}>
                  <Link href={h} className="inline-block py-2 hover:underline">
                    {t}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </footer>
        <BottomNav signed={!!me} />
      </body>
    </html>
  );
}
