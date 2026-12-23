'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { CheckboxField, Field, FormAlert } from '@/components/ui/form';
import { completeOAuthSignUpAction } from '../actions';
import { useAuthForm } from '../use-auth-form';
import { brand } from '@/lib/brand';

export function CompleteSignUpForm({ defaultName }: { defaultName: string }) {
  const { state, pending, form } = useAuthForm(completeOAuthSignUpAction);

  return (
    <form {...form} className="flex flex-col gap-4">
      {state.message && <FormAlert>{state.message}</FormAlert>}

      <Field
        label="Name"
        name="displayName"
        defaultValue={defaultName}
        autoComplete="name"
        required
        error={state.fieldErrors?.displayName}
      />

      <Field
        label="Date of birth"
        name="dateOfBirth"
        type="date"
        autoComplete="bday"
        required
        hint={`${brand.name} is for people aged 18 and over.`}
        error={state.fieldErrors?.dateOfBirth}
      />

      <div className="flex flex-col gap-4 border-t border-border-subtle pt-5">
        <div>
          <CheckboxField
            id="accepted-terms"
            name="acceptedTerms"
            label="I accept the terms and privacy notice"
            hint="Both are drafts and have not been reviewed by a lawyer."
            required
            aria-invalid={state.fieldErrors?.acceptedTerms ? true : undefined}
            aria-describedby="accepted-terms-hint accepted-terms-error"
          />
          {state.fieldErrors?.acceptedTerms && (
            <p id="accepted-terms-error" className="mt-1 pl-7 text-xs text-negative">
              {state.fieldErrors.acceptedTerms}
            </p>
          )}
          <p className="pl-7 text-xs text-text-muted">
            Read the{' '}
            <Link href="/legal/privacy" className="inline-block py-2 text-accent hover:underline">
              privacy notice
            </Link>{' '}
            and{' '}
            <Link href="/legal/terms" className="inline-block py-2 text-accent hover:underline">
              terms
            </Link>
            .
          </p>
        </div>

        <CheckboxField
          name="marketingOptIn"
          label="Send me tips and product updates"
          hint="Optional. Off unless you tick it."
        />
      </div>

      <Button type="submit" fullWidth className="mt-2" loading={pending}>
        Create my account
      </Button>
    </form>
  );
}
