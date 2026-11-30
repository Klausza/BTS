import type { Metadata } from 'next';
import { LegalPage } from '@/components/site/legal-page';

export const metadata: Metadata = { title: 'Termos de uso' };
export const revalidate = 60;

export default function TermsPage() {
  return <LegalPage title="Termos de uso" kind="termsText" />;
}
