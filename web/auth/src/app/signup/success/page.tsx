import type { Metadata } from 'next';
import { SignupSuccess } from '../../../components/SignupSuccess';

export const metadata: Metadata = { title: 'Account created', robots: { index: false, follow: false } };

export default function Page() {
  return <SignupSuccess />;
}
