import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ArrowUpDown from 'lucide-react-native/icons/arrow-up-down';
import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import FileUp from 'lucide-react-native/icons/file-up';
import LockKeyhole from 'lucide-react-native/icons/lock-keyhole';
import {
  importRows,
  MAX_STATEMENT_ROWS,
  placeNames,
  placesIn,
  reviewPayments,
  sampleStatement,
  wheelOf,
  type ImportRowStatus,
} from '@nestedflow/domain/finance';
import type { Currency } from '@nestedflow/domain/money';
import { api, useApi, type Account, type Money } from '../api';
import { categoryIcon, Tile } from '../art';
import { isoDay, money, shortDay } from '../format';
import { feel, Rise } from '../motion';
import { forget, pickStatement, readStatement, type StatementFile } from '../reader';
import { useColors } from '../theme';
import {
  Amount,
  Button,
  Card,
  Choice,
  Empty,
  FormScreen,
  Loading,
  Notice,
  Row,
  Text,
  useSave,
} from '../ui';
import { Wheel } from '../wheel';
import { Password } from './auth';
import { categories, kindOf } from './finance';

type Table = Exclude<Awaited<ReturnType<typeof readStatement>>, 'locked'>;
type Preview = { statuses: ImportRowStatus[]; known: Record<string, string> };

const NOTHING_CHOSEN = new Map<string, string | null>();
const counted = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;

/** A bank statement, read on the phone, checked by the person, then saved in one go. */
export function ImportScreen() {
  const { goBack, navigate } = useNavigation();
  const colors = useColors();
  const { data, error, reload } = useApi<Money>('accounts');
  const [picked, setPicked] = useState('');
  const [file, setFile] = useState<StatementFile | null>(null);
  const [locked, setLocked] = useState(false);
  const [password, setPassword] = useState('');
  const [checked, setChecked] = useState<{ table: Table; preview: Preview } | null>(null);
  const [sample, setSample] = useState<Table | null>(null);
  const [saved, setSaved] = useState<{ inserted: number; skipped: number } | null>(null);
  const work = useSave();
  // The bank's file is not left lying on the phone twice.
  useEffect(() => (file ? () => forget(file.uri) : undefined), [file]);

  const account =
    data?.accounts.find((a) => (picked ? a.id === picked : a.kind === 'bank')) ?? data?.accounts[0];

  /** Asks which of the rows are here already. Nothing is saved. */
  const check = async (table: Table) => {
    if (table.body.length > MAX_STATEMENT_ROWS) {
      throw new Error(`That file has ${table.body.length} rows. Import 2,000 at most at a time.`);
    }
    const { payments } = reviewPayments(
      table.body,
      table.mapping,
      account!.currency as Currency,
      {},
      NOTHING_CHOSEN,
    );
    if (!payments.length) {
      throw new Error(
        'The columns in this file could not be understood. Import it on the website, where you can say which is which.',
      );
    }
    const preview = await api<Preview>('POST', 'imports/preview', {
      accountId: account!.id,
      rows: importRows(payments, () => true),
    });
    setChecked({ table, preview });
  };
  const open = async (from: StatementFile, key: string) => {
    const table = await readStatement(from, key);
    if (table === 'locked') return setLocked(true);
    setLocked(false);
    setPassword('');
    await check(table);
  };
  const choose = () =>
    work.save(async () => {
      const next = await pickStatement();
      if (!next) return;
      setFile(next);
      setLocked(false);
      setPassword('');
      await open(next, '');
    });

  if (saved && account) {
    return (
      <FormScreen footer={<Button label="Done" onPress={goBack} />}>
        <Card>
          <Empty
            icon={Check}
            title={`${counted(saved.inserted, 'payment')} saved`}
            text={
              saved.skipped
                ? `${saved.skipped} were already there, so they were left alone.`
                : 'They count in your balance, budgets and spending from now on.'
            }
          />
        </Card>
        <Card order={1}>
          <Row
            first
            title="Does the balance match your bank?"
            detail={`${account.name} now shows ${money(account.balanceMinor, account.currency as Currency)}. Tap to put it right.`}
            right={<ChevronRight size={20} color={colors.textMuted} />}
            onPress={() => navigate('SetRight')}
          />
        </Card>
      </FormScreen>
    );
  }
  if (sample && account) {
    return (
      <Review
        table={sample}
        preview={{ statuses: sample.body.map(() => 'new'), known: {} }}
        // Rupees, whatever the account is in.
        account={{ ...account, currency: 'INR' }}
        spendingNames={data!.spendingNames}
        busy={false}
        problem={null}
        onLeave={() => setSample(null)}
      />
    );
  }
  if (checked && account) {
    return (
      <Review
        // Starts over when the rows themselves change.
        key={String(checked.table.mapping.invert)}
        {...checked}
        account={account}
        spendingNames={data!.spendingNames}
        busy={work.busy}
        problem={work.message()}
        onSwap={() =>
          work.save(() => {
            const { table } = checked;
            return check({
              ...table,
              mapping: { ...table.mapping, invert: !table.mapping.invert },
            });
          })
        }
        onSave={(rows) =>
          work.save(async () => {
            setSaved(await api('POST', 'imports', { accountId: account.id, rows }));
            feel.done();
            await reload();
          })
        }
      />
    );
  }
  return (
    <FormScreen
      footer={
        account &&
        (locked && file ? (
          <>
            <Button
              label="Open it"
              busy={work.busy}
              onPress={() =>
                work.save(async () => {
                  if (!password) throw new Error('Type the password first.');
                  await open(file, password);
                })
              }
            />
            <Button kind="link" label="Choose another file" onPress={choose} />
          </>
        ) : (
          <>
            <Button label="Choose a file" icon={FileUp} busy={work.busy} onPress={choose} />
            <Button
              kind="link"
              label="Try a sample statement"
              onPress={() => setSample(sampleStatement(isoDay()))}
            />
          </>
        ))
      }
    >
      {/* While it is locked the message is under the password, where the eyes are. */}
      {((!locked && work.message()) || error) && (
        <Notice>{(!locked && work.message()) || error}</Notice>
      )}
      {!data && !error && (
        <Card>
          <Loading rows={1} />
        </Card>
      )}
      {account && data!.accounts.length > 1 && !locked && (
        <Choice
          label="Which account is it for?"
          value={account.id}
          options={data!.accounts.map((a) => ({
            value: a.id,
            label: a.name,
            icon: kindOf(a.kind).icon,
          }))}
          onChange={setPicked}
        />
      )}
      {locked && file ? (
        <>
          <Card>
            <Empty
              icon={LockKeyhole}
              title="This one has a password"
              text="It is often part of your name and date of birth, or your customer ID. The bank’s email says which. It is used once and not kept."
            />
          </Card>
          <Password
            label="Password of the PDF"
            value={password}
            onChange={setPassword}
            autoComplete="off"
            autoFocus
            error={work.message() ?? undefined}
            hint={file.name}
          />
        </>
      ) : (
        <Card>
          <Empty
            icon={FileUp}
            title="A whole month at once"
            text="Pick the PDF your bank emails you, or a CSV from net banking. It is read on this phone, and you check every payment before it is saved."
          />
        </Card>
      )}
    </FormScreen>
  );
}

function Review({
  table,
  preview: { statuses, known },
  account,
  spendingNames,
  busy,
  problem,
  onSwap,
  onSave,
  onLeave,
}: {
  table: Table;
  preview: Preview;
  account: Account;
  spendingNames: string[];
  busy: boolean;
  problem: string | null;
  onSwap?: () => void;
  onSave?: (rows: ReturnType<typeof importRows>) => void;
  /** Given for the sample, which can be looked at and tried but not saved. */
  onLeave?: () => void;
}) {
  const colors = useColors();
  const currency = account.currency as Currency;
  const [chosen, setChosen] = useState(NOTHING_CHOSEN);
  const [sorting, setSorting] = useState<string | null>(null);
  const [shown, setShown] = useState(20);
  const [part, setPart] = useState<string | null>(null);
  const [ticked, setTicked] = useState(
    () => new Set(statuses.flatMap((status, i) => (status === 'new' ? [i] : []))),
  );
  const { payments, unread } = useMemo(
    () => reviewPayments(table.body, table.mapping, currency, known, chosen),
    [table, currency, known, chosen],
  );
  // Sorted by the first guesses, so a place stays where it is once it is filed.
  const places = useMemo(
    () =>
      placesIn(
        reviewPayments(table.body, table.mapping, currency, known, NOTHING_CHOSEN).payments.filter(
          (_, i) => statuses[i] !== 'already-imported',
        ),
      ),
    [table, currency, known, statuses],
  );

  const saving = payments.filter((_, i) => ticked.has(i));
  const sum = (way: 1 | -1) =>
    saving.reduce((total, p) => {
      const minor = p.amountMinor * BigInt(way);
      return minor > 0n ? total + minor : total;
    }, 0n);
  const names = placeNames(saving.map((p) => p.name));
  const slices = onLeave
    ? wheelOf(
        placesIn(saving)
          .map((p) => ({ id: p.key, name: names.get(p.name) ?? p.name, spentMinor: p.spentMinor }))
          .sort((a, b) => Number(b.spentMinor - a.spentMinor)),
      )
    : [];
  const days = saving.map((p) => p.occurredOn).sort();
  const already = statuses.filter((status) => status === 'already-imported').length;
  const toggle = (i: number) => {
    const next = new Set(ticked);
    if (!next.delete(i)) next.add(i);
    feel.tick();
    setTicked(next);
  };

  return (
    <FormScreen
      footer={
        onLeave ? (
          <Button label="Use my own statement" onPress={onLeave} />
        ) : (
          saving.length > 0 && (
            <Button
              label={`Save ${counted(saving.length, 'payment')}`}
              busy={busy}
              onPress={() => onSave?.(importRows(payments, (i) => ticked.has(i)))}
            />
          )
        )
      }
    >
      {problem && <Notice>{problem}</Notice>}
      {onLeave && (
        <Notice tone="accentBrand">
          This is a sample with made-up payments. Try anything: nothing here is saved.
        </Notice>
      )}
      <Rise style={{ alignItems: 'center', gap: 4 }}>
        <Text size="title" weight="bold">
          {saving.length
            ? counted(saving.length, 'payment')
            : already === payments.length
              ? 'Nothing new here'
              : 'Nothing ticked'}
        </Text>
        <Text tone="textSecondary" style={{ textAlign: 'center' }}>
          {saving.length
            ? `${shortDay(days[0]!)} to ${shortDay(days.at(-1)!)}${onLeave ? '' : `, into ${account.name}`}`
            : already === payments.length
              ? `Every payment in this file is in ${account.name} already.`
              : 'Tick the payments to save below.'}
        </Text>
      </Rise>
      <Card order={1}>
        <Row
          first
          title="Money out"
          right={<Text weight="semibold">{money(String(sum(-1)), currency)}</Text>}
        />
        <Row
          title="Money in"
          right={<Text weight="semibold">{money(String(sum(1)), currency)}</Text>}
        />
        {onSwap && (
          <View style={{ alignItems: 'center', paddingBottom: 12 }}>
            <Button
              small
              kind="link"
              label="Out and in are the wrong way round"
              icon={ArrowUpDown}
              onPress={onSwap}
            />
          </View>
        )}
      </Card>
      {slices.length > 0 && (
        <Card order={2} title="Where it went">
          <View style={{ padding: 18 }}>
            <Wheel
              slices={slices}
              picked={slices.find((s) => s.id === part)}
              onPick={setPart}
              total={String(sum(-1))}
              money={(minor) => money(minor, currency)}
            />
          </View>
        </Card>
      )}
      {(already > 0 || unread.length > 0) && (
        <Notice tone="accentBrand">
          {[
            already > 0 && `${counted(already, 'payment')} came in with an earlier statement.`,
            unread.length > 0 &&
              `${counted(unread.length, 'line')} had no date or amount, like a total, and will be left out.`,
          ]
            .filter(Boolean)
            .join(' ')}
        </Notice>
      )}

      {places.length > 0 && (
        <Card order={2} title="What it was for">
          {places.map((place, i) => {
            const category = chosen.has(place.key) ? chosen.get(place.key) : place.category;
            const open = sorting === place.key;
            return (
              <View key={place.key}>
                <Row
                  first={i === 0}
                  left={<Tile icon={categoryIcon(category ?? undefined)} />}
                  title={place.name}
                  detail={`${category ?? 'Choose a category'}, ${counted(place.count, 'payment')}, ${money(String(place.spentMinor), currency)}`}
                  right={
                    <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
                      <ChevronDown size={20} color={colors.textMuted} />
                    </View>
                  }
                  onPress={() => setSorting(open ? null : place.key)}
                />
                {open && (
                  <View
                    style={{ padding: 16, paddingTop: 4, backgroundColor: colors.surfaceSunken }}
                  >
                    <Choice
                      value={category ?? ''}
                      few={8}
                      options={categories(spendingNames)}
                      onChange={(name) => {
                        setChosen(new Map(chosen).set(place.key, name || null));
                        setSorting(null);
                      }}
                    />
                  </View>
                )}
              </View>
            );
          })}
        </Card>
      )}

      <Card order={3} title="Every payment">
        {payments.slice(0, shown).map((payment, i) => {
          const on = ticked.has(i);
          const before = statuses[i] === 'already-imported';
          return (
            <Row
              key={payment.line}
              first={i === 0}
              checked={on}
              left={
                <View
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 13,
                    borderWidth: on ? 0 : 2,
                    borderColor: colors.borderStrong,
                    backgroundColor: on ? colors.accentBrand : undefined,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {on && <Check size={16} color={colors.accentContrast} strokeWidth={3} />}
                </View>
              }
              title={payment.name}
              detail={`${shortDay(payment.occurredOn)}${
                before
                  ? ', saved before'
                  : statuses[i] === 'possible-duplicate'
                    ? ', typed in already?'
                    : ''
              }`}
              right={<Amount minor={String(payment.amountMinor)} currency={currency} />}
              // The server skips these whatever is ticked.
              onPress={before ? undefined : () => toggle(i)}
            />
          );
        })}
      </Card>
      {payments.length > shown && (
        <Button
          kind="secondary"
          label={`Show ${Math.min(100, payments.length - shown)} more`}
          onPress={() => setShown(shown + 100)}
        />
      )}
    </FormScreen>
  );
}
