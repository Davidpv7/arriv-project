import { LegalDocument } from '@/features/legal/LegalDocument';

/** Public page (no sign-in): Google Play links to it as the account deletion URL. */
export default function DeleteAccountPage() {
  return <LegalDocument doc="deleteAccount" />;
}
