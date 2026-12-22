import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/auth/login-form';
import { DEFAULT_POST_AUTH_PATH, getSafeRedirectPath } from '@/lib/auth/redirects';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function getSingleParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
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

  const rawError = getSingleParam(params.error);
  const initialError =
    rawError === 'auth_callback_failed'
      ? 'We could not complete your sign-in link. Please try signing in again.'
      : null;

  return <LoginForm redirectTo={redirectTarget} initialError={initialError} />;
}
