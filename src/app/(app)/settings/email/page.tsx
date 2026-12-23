import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth/current-user';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { canDeliverToUsers } from '@/modules/email/service';
import * as emailRepo from '@/modules/email/repository';
import { EMAIL_CATEGORIES, EMAIL_CATEGORY_KEYS } from '@/modules/email/categories';
import { PreferenceToggle } from './toggle';
import { brand } from '@/lib/brand';

export const metadata: Metadata = { title: 'Email preferences' };

/** The preference centre. Every optional category can be switched off here. */
export default async function EmailSettingsPage() {
  const user = await requireUser();
  const stored = await emailRepo.listPreferences(user.id);
  const by = new Map(stored.map((p) => [p.category, p.subscribed]));

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader
          title="Email preferences"
          description={`Choose what ${brand.name} may send you. A change takes effect as soon as you save it.`}
        />
        <CardBody className="p-0">
          <ul className="divide-y divide-border-subtle/70 border-t border-border-subtle/70">
            {EMAIL_CATEGORY_KEYS.map((key) => {
              const category = EMAIL_CATEGORIES[key];
              return (
                <li key={key}>
                  <PreferenceToggle
                    category={key}
                    label={category.label}
                    description={category.description}
                    optional={category.optional}
                    subscribed={by.get(key) ?? !category.transactional === false}
                  />
                </li>
              );
            })}
          </ul>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="How unsubscribing works" />
        <CardBody>
          <ul className="flex list-disc max-w-prose flex-col gap-2.5 pl-5 text-sm text-pretty text-text-secondary marker:text-text-muted">
            <li>
              Every optional email carries an unsubscribe link. Mail apps that support one-click
              unsubscribe, such as Gmail, may also show a button of their own.
            </li>
            <li>
              Unsubscribing from one category never changes the others, and essential account email
              continues while your account is open.
            </li>
            {!canDeliverToUsers() && (
              <li>
                Email is not set up here yet, so nothing is being sent at present. Your choices are
                saved and will be followed once it is.
              </li>
            )}
          </ul>
        </CardBody>
      </Card>
    </div>
  );
}
