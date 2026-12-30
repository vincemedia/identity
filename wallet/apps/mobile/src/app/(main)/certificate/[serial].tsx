import { useLocalSearchParams } from 'expo-router';
import { CertificateDetails } from '@/components/CertificateDetails';

export default function CertificateScreen() {
  const params = useLocalSearchParams<{ serial: string }>();
  const serial = decodeURIComponent(String(params.serial));
  return <CertificateDetails key={serial} serial={serial} />;
}
