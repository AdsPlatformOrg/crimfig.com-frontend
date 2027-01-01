"use client";
import { usePathname } from 'next/navigation';
import { SupportCenter } from '../../../../../../shared/ui/support/SupportCenter';
import { consentSession } from '../../../lib/consent';
import { AddTicketDeletion } from '../../../components/AddTicketDeletion';
import { AuthAdminGuard } from '../../../components/AuthAdminGuard';
const request=(url:string,init?:RequestInit)=>consentSession().request(new URL(url,window.location.origin),init);
export default function SupportAdminPage(){const path=usePathname();return <AuthAdminGuard page="admin_support"><SupportCenter request={request} path={path} admin ticketAction={ticket=><AddTicketDeletion key={ticket.id} ticketId={ticket.id} receivedAt={ticket.created_at}/>}/></AuthAdminGuard>;}
