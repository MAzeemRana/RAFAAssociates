import './globals.css';
import './explorer.css';
import './theme.css';
import './interaction.css';
import { DM_Sans, Manrope } from 'next/font/google';
import PublicChrome from '../components/PublicChrome';
import { AuthProvider } from '../components/AuthProvider';

const sans = DM_Sans({ subsets: ['latin'], display: 'optional', variable: '--font-sans', weight: 'variable' });
const display = Manrope({ subsets: ['latin'], display: 'optional', variable: '--font-display', weight: 'variable' });

export const metadata = {
  title: { default: 'RAFA Associates — Find your next right role', template: '%s — RAFA Associates' },
  description: 'Search opportunities that fit your skills, goals, and next career chapter.',
};

export default function RootLayout({ children }) {
  return <html lang="en" className={`${sans.variable} ${display.variable}`} suppressHydrationWarning><head>
    <script dangerouslySetInnerHTML={{__html: "try { if (localStorage.getItem('careerdna-theme') === 'dark') document.documentElement.dataset.theme = 'dark'; } catch {}"}} />
  </head><body>
    <a className="skip-link" href="#main">Skip to content</a>
    <AuthProvider>
      <PublicChrome />
      <main id="main">{children}</main>
      <PublicChrome footer />
    </AuthProvider>
  </body></html>;
}
