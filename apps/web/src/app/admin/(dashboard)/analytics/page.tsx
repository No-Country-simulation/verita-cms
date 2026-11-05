import { redirect } from 'next/navigation';

export default function Page() {
  redirect('/admin/business-intelligence?view=activity');
}
