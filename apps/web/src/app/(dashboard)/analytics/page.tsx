import { redirect } from 'next/navigation';

export default function LegacyAliasPage() {
  redirect('/admin/business-intelligence?view=activity');
}
