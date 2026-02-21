import type { Metadata } from 'next';
import { Roboto_Slab } from 'next/font/google';
import { AppProviders } from '@/providers/AppProviders';
import './globals.css';

const robotoSlab = Roboto_Slab({
  weight: ['300', '400', '500', '600', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-roboto-slab',
});

export const metadata: Metadata = {
  title: 'AI-Powered Handbook Generator',
  description: 'Generate comprehensive handbooks from your documents using AI',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={robotoSlab.variable}>
      <body className={robotoSlab.className}>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
