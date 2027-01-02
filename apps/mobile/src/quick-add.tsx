import { useState } from 'react';
import { TextInput, View } from 'react-native';
import Plus from 'lucide-react-native/icons/plus';
import { readQuick, usualAccount } from '@nestedflow/domain/finance';
import { api, useApi, type Money, type Transaction } from './api';
import { isoDay, money } from './format';
import { feel } from './motion';
import { font, useColors } from './theme';
import { Button, IconButton, Notice, Text, useSave } from './ui';

/** "chai 20", and it is saved: today, in the account they use most. */
export function QuickAdd({ onChange }: { onChange: () => Promise<unknown> }) {
  const colors = useColors();
  const { data } = useApi<Money>('accounts');
  const [text, setText] = useState('');
  const [hint, setHint] = useState(false);
  const [last, setLast] = useState<Transaction | null>(null);
  const form = useSave();
  const account = usualAccount(data?.accounts ?? []);
  if (!account) return null;

  const add = () => {
    if (form.busy) return;
    const payment = readQuick(text);
    setHint(!payment);
    if (!payment) return;
    void form.save(async () => {
      const saved = await api<Transaction>('POST', 'transactions', {
        ...payment,
        accountId: account.id,
        occurredOn: isoDay(),
      });
      feel.done();
      setText('');
      setLast(saved);
      await onChange();
    });
  };
  const undo = () =>
    void form.save(async () => {
      await api('DELETE', `transactions/${last!.id}`);
      setLast(null);
      await onChange();
    });
  const problem =
    form.message('amount', 'description') ??
    (hint ? 'Type a name and an amount, like: chai 20' : undefined);

  return (
    <View style={{ gap: 8 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingLeft: 20,
          paddingRight: 6,
          borderRadius: 28,
          backgroundColor: colors.surfaceRaised,
        }}
      >
        <TextInput
          accessibilityLabel="Add a payment in a few words"
          placeholder="Type it: chai 20"
          placeholderTextColor={colors.textMuted}
          cursorColor={colors.accentBrand}
          selectionColor={colors.accentBrand}
          value={text}
          onChangeText={(next) => {
            setText(next);
            setHint(false);
          }}
          onSubmitEditing={add}
          submitBehavior="submit"
          returnKeyType="done"
          maxLength={260}
          style={{
            flex: 1,
            minHeight: 56,
            color: colors.textPrimary,
            fontFamily: font.regular,
            fontSize: 16,
          }}
        />
        <IconButton icon={Plus} label="Save it" onPress={add} />
      </View>
      {problem && <Notice>{problem}</Notice>}
      {last && !problem && (
        <View
          accessibilityLiveRegion="polite"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 20 }}
        >
          <View style={{ flex: 1 }}>
            <Text size="small" tone="textSecondary">
              {`${last.description}, ${money(last.amountMinor.replace('-', ''), last.currency)}${last.kind === 'income' ? ' in' : ''}. Saved in ${account.name}.`}
            </Text>
          </View>
          <Button small kind="link" label="Undo" busy={form.busy} onPress={undo} />
        </View>
      )}
    </View>
  );
}
