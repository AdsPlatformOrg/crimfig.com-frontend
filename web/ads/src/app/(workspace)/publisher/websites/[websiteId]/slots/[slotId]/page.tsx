import {WebsiteAdSlots} from '@/components/console/WebsiteAdSlots';
export default async function Page({params,searchParams}:{params:Promise<{websiteId:string;slotId:string}>;searchParams:Promise<{created?:string}>}){
  const [{websiteId,slotId},{created}]=await Promise.all([params,searchParams]);
  return <WebsiteAdSlots websiteId={websiteId} slotId={slotId} mode="detail" created={created==='1'}/>;
}
