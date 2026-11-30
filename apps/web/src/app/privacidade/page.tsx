import type { Metadata } from 'next';
import { LegalPage } from '@/components/site/legal-page';

export const metadata: Metadata = { title: 'Política de privacidade' };
export const revalidate = 60;

export default function PrivacyPage() {
  return <LegalPage title="Política de privacidade" kind="privacyText" />;
}
