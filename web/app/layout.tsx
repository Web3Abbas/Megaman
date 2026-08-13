import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { Providers } from './providers';
import { TAGLINE, TOKEN_NAME_AT_LAUNCH, TOKEN_TICKER_AT_LAUNCH } from '@/lib/branding';

export const metadata: Metadata = {
  title: `${TOKEN_NAME_AT_LAUNCH} (${TOKEN_TICKER_AT_LAUNCH})`,
  description: TAGLINE,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
