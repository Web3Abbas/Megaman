'use client';

import { Header } from '@/components/Header';
import { HowItWorks } from '@/components/HowItWorks';
import { ChangeForm } from '@/components/ChangeForm';
import { ChangesFeed } from '@/components/ChangesFeed';
import { Footer } from '@/components/Footer';
import { TOKEN_NAME_AT_LAUNCH } from '@/lib/branding';

export default function Home() {
  return (
    <main>
      <div className="topbar">
        <span className="brand">{TOKEN_NAME_AT_LAUNCH}.fun 🦎</span>
        <nav style={{ display: 'flex', gap: 16 }}>
          <a href="#how-it-works">How it works</a>
          <a href="#change">Change it</a>
          <a href="#changes">Feed</a>
        </nav>
      </div>
      <Header />
      <HowItWorks />
      <ChangeForm />
      <ChangesFeed />
      <Footer />
    </main>
  );
}
