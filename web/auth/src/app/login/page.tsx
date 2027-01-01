import type { Metadata } from 'next';
import { AuthEntryForm } from '../../components/AuthEntryForm';
export const metadata: Metadata = { title: 'Sign in to CrimFig' };
export default function Page(){return <AuthEntryForm mode="login"/>;}
