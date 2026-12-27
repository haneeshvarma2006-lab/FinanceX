import { useEffect, useState } from 'react';
import { Image, Keyboard, View } from 'react-native';
import {
  launchCameraAsync,
  launchImageLibraryAsync,
  requestCameraPermissionsAsync,
} from 'expo-image-picker';
import Camera from 'lucide-react-native/icons/camera';
import ImageUp from 'lucide-react-native/icons/image-up';
import type { ReceiptGuess } from '@nestedflow/domain/finance';
import { api, type Page, type Transaction } from '../api';
import { dayAfter, isoDay, shortDay } from '../format';
import { feel } from '../motion';
import { forget, readBill } from '../reader';
import { Button, Notice, useSave } from '../ui';

/** A payment of this amount already saved around that day. */
export async function samePayment(minor: bigint, day: string): Promise<Transaction | null> {
  const near = await api<Page<Transaction>>(
    'GET',
    `transactions?pageSize=100&from=${dayAfter(day, -3)}&to=${dayAfter(day, 3)}`,
  );
  return near.items.find((p) => BigInt(p.amountMinor) === minor) ?? null;
}

export const Same = ({ payment }: { payment: Transaction }) => (
  <Notice>
    You may have this one already: {payment.description}, {shortDay(payment.occurredOn)}, for the
    same amount.
  </Notice>
);

/** Fills a payment in from a photo of its bill. The photo stays on the phone. */
export function ScanBill({
  currency,
  onRead,
}: {
  currency: string;
  onRead: (found: ReceiptGuess) => void;
}) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [found, setFound] = useState<ReceiptGuess | null>(null);
  const [same, setSame] = useState<Transaction | null>(null);
  const work = useSave();
  useEffect(() => (photo ? () => forget(photo) : undefined), [photo]);

  const scan = (camera: boolean) =>
    work.save(async () => {
      Keyboard.dismiss();
      if (camera && !(await requestCameraPermissionsAsync()).granted) {
        throw new Error(
          'Allow the camera for Nested Flow in your phone’s settings, then try again.',
        );
      }
      const picked = await (camera ? launchCameraAsync : launchImageLibraryAsync)({ quality: 0.9 });
      const uri = picked.assets?.[0]?.uri;
      if (!uri) return;
      setPhoto(uri);
      setFound(null);
      setSame(null);
      const bill = await readBill(uri, currency).catch(() => {
        throw new Error('That photo could not be read. Try another, or type the bill in.');
      });
      setFound(bill);
      onRead(bill);
      feel.done();
      if (bill.totalMinor === null) return;
      setSame(await samePayment(-bill.totalMinor, bill.date ?? isoDay()));
    });

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
        <Button
          small
          kind="secondary"
          label="Scan a bill"
          icon={Camera}
          busy={work.busy}
          onPress={() => scan(true)}
        />
        <Button
          small
          kind="secondary"
          label="From a photo"
          icon={ImageUp}
          busy={work.busy}
          onPress={() => scan(false)}
        />
      </View>
      {work.message() && <Notice>{work.message()}</Notice>}
      {photo && (
        <Image
          source={{ uri: photo }}
          accessibilityLabel="The bill"
          resizeMode="contain"
          style={{ height: 220, borderRadius: 18 }}
        />
      )}
      {found && (
        <Notice tone="accentBrand">
          {!found.total
            ? 'No total could be read. Type it from the bill.'
            : found.confidence === 'high'
              ? 'Read from the bill. Check it, then save.'
              : 'Read from the bill, but check the amount carefully.'}
        </Notice>
      )}
      {same && <Same payment={same} />}
    </View>
  );
}
