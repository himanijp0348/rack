import { redirect } from 'next/navigation';
import { SignupForm } from '@/components/auth/signup-form';
import { DEFAULT_POST_AUTH_PATH, getSafeRedirectPath } from '@/lib/auth/redirects';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

interface SignupPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function getSingleParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams;
  const rawNext = getSingleParam(params.next) ?? getSingleParam(params.redirectTo);
  const redirectTarget = getSafeRedirectPath(rawNext, DEFAULT_POST_AUTH_PATH);

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (!error && user) {
    redirect(redirectTarget);
  }

  return <SignupForm redirectTo={redirectTarget} />;
}
