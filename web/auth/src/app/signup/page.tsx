import type { Metadata } from 'next';
import { AuthEntryForm } from '../../components/AuthEntryForm';
export const metadata: Metadata = { title: 'Create your CRIMFIG account' };
export default function Page(){return <AuthEntryForm mode="signup"/>;}
