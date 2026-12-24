'use server';

import type { Route } from 'next';
import { after } from 'next/server';
import { redirect } from 'next/navigation';
import { getRequestContext } from '@/lib/auth/request-context';
import {
  clearPendingRegistrationCookie,
  clearSessionCookie,
  readPendingRegistrationCookie,
  readSessionCookie,
  setSessionCookie,
} from '@/lib/auth/cookies';
import { hashToken } from '@/lib/security/tokens';
import { challengeIn, returnToApp } from '@/modules/identity/app-sign-in';
import { findPendingRegistration } from '@/modules/identity/repository';
import * as identity from '@/modules/identity/service';
import * as passwordReset from '@/modules/identity/password-reset';
import { PASSWORD_RESET_TOKEN_TTL_MINUTES } from '@/modules/email/service';
import {
  completeOAuthSignUpSchema,
  completePasswordResetSchema,
  requestPasswordResetSchema,
  signInSchema,
  signUpSchema,
} from '@/modules/identity/validators';

export type FormState = {
  /** Message shown above the form. */
  message?: string;
  /** Whether `message` reports success rather than a problem. */
  tone?: 'error' | 'success';
  /** Per-field messages, keyed by field name. */
  fieldErrors?: Record<string, string>;
};

function firstIssuePerField(issues: { path: PropertyKey[]; message: string }[]) {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? '');
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return errors;
}

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    displayName: formData.get('displayName'),
    dateOfBirth: formData.get('dateOfBirth'),
    // An unticked checkbox submits nothing at all, which must read as "no"
    // rather than as an absent-and-therefore-default-true value.
    acceptedTerms: formData.get('acceptedTerms') === 'on',
    marketingOptIn: formData.get('marketingOptIn') === 'on',
    timezone: formData.get('timezone') || undefined,
    baseCurrency: formData.get('baseCurrency') || undefined,
  });

  if (!parsed.success) {
    return { fieldErrors: firstIssuePerField(parsed.error.issues) };
  }

  const ctx = await getRequestContext();
  const result = await identity.signUp(parsed.data, ctx);

  if (!result.ok) {
    switch (result.error.kind) {
      case 'email_taken':
        return { fieldErrors: { email: 'An account already uses this address' } };
      case 'rate_limited':
        return { message: 'Too many attempts. Please try again later.' };
      case 'age_restricted':
        return { message: result.error.message };
      default:
        return { message: 'Could not create the account. Please try again.' };
    }
  }

  await setSessionCookie(result.token, result.expiresAt);
  redirect('/today');
}

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return { fieldErrors: firstIssuePerField(parsed.error.issues) };
  }

  const ctx = await getRequestContext();
  const result = await identity.signIn(parsed.data, ctx);

  if (!result.ok) {
    if (result.error.kind === 'rate_limited') {
      return { message: 'Too many attempts. Please wait a few minutes and try again.' };
    }
    // One message whether the address is unknown or the password is wrong, so
    // the form cannot be used to discover which addresses have accounts.
    return { message: 'That email and password do not match.' };
  }

  await setSessionCookie(result.token, result.expiresAt);
  redirect('/today');
}

/**
 * Ask for a reset link.
 *
 * The success message is identical whether or not the address has an account,
 * and the account-dependent work runs in `after()`, once this response has
 * been sent — so neither the wording nor the timing says which it was.
 */
export async function requestPasswordResetAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = requestPasswordResetSchema.safeParse({ email: formData.get('email') });
  if (!parsed.success) return { fieldErrors: firstIssuePerField(parsed.error.issues) };

  const result = await passwordReset.requestPasswordReset(
    parsed.data,
    await getRequestContext(),
    new Date(),
    after,
  );

  if (!result.ok) {
    return result.error.kind === 'rate_limited'
      ? { message: 'Too many reset requests. Please wait an hour and try again.' }
      : { message: 'Password reset by email is not available on this deployment.' };
  }

  return {
    tone: 'success',
    message: `If an account uses that address, a reset link is on its way. It works once and expires in ${PASSWORD_RESET_TOKEN_TTL_MINUTES} minutes — check your spam folder if it does not arrive.`,
  };
}

/** Set a new password from a reset link, then sign in with it. */
export async function completePasswordResetAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = completePasswordResetSchema.safeParse({
    token: formData.get('token'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    const fieldErrors = firstIssuePerField(parsed.error.issues);
    // A malformed token is not something the user can fix in a form field.
    if (fieldErrors.token) return { message: EXPIRED_LINK };
    return { fieldErrors };
  }

  const ctx = await getRequestContext();
  const result = await passwordReset.completePasswordReset(parsed.data, ctx, new Date(), after);

  if (!result.ok) return { message: EXPIRED_LINK };

  await setSessionCookie(result.token, result.expiresAt);
  redirect('/today');
}

const EXPIRED_LINK =
  'This reset link has expired or has already been used. Request a new one below.';

export async function signOutAction(): Promise<void> {
  const token = await readSessionCookie();

  if (token) {
    // Deleted server-side, not merely forgotten by the browser — a cleared
    // cookie alone would leave a token that still works if it was captured.
    await identity.signOut(token, await getRequestContext());
  }

  await clearSessionCookie();
  redirect('/sign-in');
}

/**
 * Finish a Google sign-up.
 *
 * The identity comes from the server-side pending row, keyed by an httpOnly
 * cookie — never from the submitted form. Only the age, name and consent are
 * taken from the user, so a crafted POST cannot register a different address.
 */
export async function completeOAuthSignUpAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const token = await readPendingRegistrationCookie();
  if (!token) redirect('/sign-in');

  const parsed = completeOAuthSignUpSchema.safeParse({
    displayName: formData.get('displayName'),
    dateOfBirth: formData.get('dateOfBirth'),
    acceptedTerms: formData.get('acceptedTerms') === 'on',
    marketingOptIn: formData.get('marketingOptIn') === 'on',
  });

  if (!parsed.success) {
    return { fieldErrors: firstIssuePerField(parsed.error.issues) };
  }

  const ctx = await getRequestContext();
  // Read first: finishing the sign-up uses the row up.
  const begun = await findPendingRegistration(hashToken(token), new Date());
  const result = await identity.completeOAuthSignUp(token, parsed.data, ctx);

  if (!result.ok) {
    switch (result.error.kind) {
      case 'age_restricted':
        return { message: result.error.message };
      case 'email_taken':
        return { message: 'An account already uses this address. Sign in instead.' };
      case 'expired':
        redirect('/sign-in?error=google_expired');
      default:
        return { message: 'Could not create the account. Please try again.' };
    }
  }

  await clearPendingRegistrationCookie();
  await setSessionCookie(result.token, result.expiresAt);
  const challenge = challengeIn(begun?.redirectTo);
  redirect(challenge ? ((await returnToApp(result.user.id, challenge)) as Route) : '/today');
}
