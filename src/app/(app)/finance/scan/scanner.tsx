'use client';

import { startTransition, useActionState, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Camera, ChevronDown, ImageUp, RotateCcw } from 'lucide-react';
import type { Worker } from 'tesseract.js';
import { isCurrency, parseAmount, type Currency } from '@nestedflow/domain/money';
import { Button } from '@/components/ui/button';
import { CheckboxField, Field, FormAlert, SelectField } from '@/components/ui/form';
import { Progress } from '@/components/ui/money';
import { useEarlyFile } from '@/components/ui/use-early-file';
import { cn } from '@/lib/cn';
import { shortDay } from '@/lib/dates';
import { readReceipt, type ReceiptGuess } from '@nestedflow/domain/finance';
import {
  findBillMatchesAction,
  saveScannedBillAction,
  type BillMatch,
  type SaveBillState,
} from './actions';

type Account = { id: string; name: string; currency: string };
type Category = { id: string; name: string };

/** Long edge of the image handed to the reader: sharp enough for small print. */
const READ_EDGE = 1800;
/** Long edge of the copy kept with the expense: readable, and about 200–400 KB. */
const KEEP_EDGE = 1600;

/**
 * The copy of the photo that is kept: a JPEG redrawn from pixels, so none of
 * the original file's metadata — location, camera, time — survives.
 */
async function forKeeping(file: File): Promise<Blob | null> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, KEEP_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.72));
}

/**
 * Draw the photo onto a canvas, scaled, in grey with its contrast stretched.
 * Receipts are mostly faded thermal print on off-white paper; spreading the
 * darkest and lightest tones apart is the cheapest large gain in accuracy.
 */
async function prepare(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, READ_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = image.data;
  const histogram = new Uint32Array(256);
  for (let i = 0; i < px.length; i += 4) {
    const grey = Math.round(0.299 * px[i]! + 0.587 * px[i + 1]! + 0.114 * px[i + 2]!);
    px[i] = grey;
    histogram[grey]! += 1;
  }
  // Stretch between the 2nd and 98th percentile, so a few specks of pure
  // black or white do not pin the range.
  const total = px.length / 4;
  let low = 0;
  let high = 255;
  for (let sum = 0, v = 0; v < 256; v += 1) {
    sum += histogram[v]!;
    if (sum >= total * 0.02) {
      low = v;
      break;
    }
  }
  for (let sum = 0, v = 255; v >= 0; v -= 1) {
    sum += histogram[v]!;
    if (sum >= total * 0.02) {
      high = v;
      break;
    }
  }
  const range = Math.max(1, high - low);
  for (let i = 0; i < px.length; i += 4) {
    const v = Math.max(0, Math.min(255, ((px[i]! - low) * 255) / range));
    px[i] = v;
    px[i + 1] = v;
    px[i + 2] = v;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/**
 * Scan a bill into an expense, entirely on the phone: the photo is read here
 * by Tesseract (open source, Apache-2.0), never uploaded, and nothing is
 * saved until the user checks the figures and taps Add.
 */
export function BillScanner({
  accounts,
  categories,
  today,
  canKeepPhotos,
}: {
  accounts: Account[];
  categories: Category[];
  today: string;
  /** Whether photo storage is switched on for this deployment. */
  canKeepPhotos: boolean;
}) {
  const [state, action, pending] = useActionState<SaveBillState, FormData>(
    saveScannedBillAction,
    {},
  );
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [keepPhoto, setKeepPhoto] = useState(canKeepPhotos);
  const formRef = useRef<HTMLFormElement>(null);
  const worker = useRef<Promise<Worker> | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  /** On a phone the photo is a strip until it is opened to check against. */
  const [whole, setWhole] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'reading' | 'read' | 'failed'>('idle');
  const [progress, setProgress] = useState(0);
  const [guess, setGuess] = useState<ReceiptGuess | null>(null);
  const [rawText, setRawText] = useState('');
  const [matches, setMatches] = useState<BillMatch[]>([]);
  const [addAnyway, setAddAnyway] = useState(false);

  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');

  const currency: Currency = (() => {
    const c = accounts.find((a) => a.id === accountId)?.currency ?? 'INR';
    return isCurrency(c) ? c : 'INR';
  })();

  useEffect(() => {
    return () => {
      void worker.current?.then((w) => w.terminate());
    };
  }, []);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function reset() {
    setPreview(null);
    setWhole(false);
    setPhoto(null);
    setPhase('idle');
    setGuess(null);
    setRawText('');
    setMatches([]);
    setAddAnyway(false);
    setAmount('');
    setDate(today);
    setDescription('');
    setCategoryId('');
  }

  // A saved expense makes way for the next bill.
  const [seen, setSeen] = useState(state);
  const [saved, setSaved] = useState<string | null>(null);
  if (state !== seen) {
    setSeen(state);
    if (state.tone === 'success') {
      setSaved(state.message ?? 'Saved.');
      reset();
    }
  }

  /** Send the form with the kept photo attached, optionally onto an existing expense. */
  function submit(form: HTMLFormElement, attachTo?: string) {
    const data = new FormData(form);
    if (attachTo) data.set('attachTo', attachTo);
    if (keepPhoto && photo) data.set('photo', photo, 'bill.jpg');
    startTransition(() => action(data));
  }

  async function checkMatches(value: string, day: string) {
    let minor: bigint;
    try {
      minor = parseAmount(value, currency);
    } catch {
      setMatches([]);
      return;
    }
    if (minor <= 0n) {
      setMatches([]);
      return;
    }
    setMatches(await findBillMatchesAction(minor.toString(), day));
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    reset();
    setSaved(null);
    setPreview(URL.createObjectURL(file));
    if (canKeepPhotos) {
      void forKeeping(file)
        .then(setPhoto)
        .catch(() => setPhoto(null));
    }
    setPhase('reading');
    setProgress(0);

    try {
      worker.current ??= import('tesseract.js').then(({ createWorker }) =>
        createWorker('eng', 1, {
          workerPath: '/ocr/worker.min.js',
          corePath: '/ocr/core',
          langPath: '/ocr/lang',
          workerBlobURL: false,
          logger: (m) => {
            if (m.status === 'recognizing text') setProgress(Math.round(m.progress * 100));
          },
        }),
      );
      const reader = await worker.current;
      await reader.setParameters({ preserve_interword_spaces: '1' });
      const canvas = await prepare(file);
      const { data } = await reader.recognize(canvas);
      const found = readReceipt(data.text, currency, today);

      setRawText(data.text.trim());
      setGuess(found);
      setAmount(found.total ?? '');
      setDate(found.date ?? today);
      setDescription(found.merchant ?? '');
      const hint = found.categoryHint?.toLowerCase();
      setCategoryId(categories.find((c) => c.name.toLowerCase() === hint)?.id ?? '');
      setPhase('read');
      if (found.total) await checkMatches(found.total, found.date ?? today);
    } catch {
      worker.current = null;
      setPhase('failed');
    }
  }

  // A photo picked before the page finished loading is still read.
  const pickers = useRef<HTMLDivElement>(null);
  useEarlyFile(pickers, (file) => void onFile(file));

  const picker = (capture: boolean, label: string, Icon: typeof Camera, primary: boolean) => (
    <label
      className={cn(
        'inline-flex cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-control)] px-5',
        'transition-[background-color,border-color] duration-[var(--duration-fast)] ease-(--ease-out-soft)',
        'focus-within:ring-4 focus-within:ring-accent/25',
        primary
          ? 'h-14 bg-accent text-base font-semibold text-accent-contrast hover:bg-accent/90'
          : 'h-12 border border-border-strong bg-surface-raised text-sm font-medium text-text-primary hover:bg-surface-overlay',
      )}
    >
      <Icon aria-hidden className={primary ? 'size-5' : 'size-4'} />
      {label}
      <input
        type="file"
        accept="image/*"
        {...(capture ? { capture: 'environment' as const } : {})}
        className="sr-only"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </label>
  );

  if (accounts.length === 0) {
    return (
      <p className="text-sm text-text-secondary">
        Add an account on{' '}
        <Link
          href="/finance"
          className="font-medium text-text-primary underline-offset-4 hover:underline"
        >
          Finance
        </Link>{' '}
        first — a bill becomes an expense from one of your accounts.
      </p>
    );
  }

  const status =
    phase === 'reading'
      ? progress > 0
        ? 'Reading the bill…'
        : 'Getting the reader ready…'
      : !guess?.total
        ? 'No total could be read. Type it from the bill.'
        : guess.confidence === 'high'
          ? 'Read. Check the figures, then add.'
          : 'Read, but check the amount carefully.';

  return (
    <div className="flex flex-col gap-5">
      {saved && phase === 'idle' && <FormAlert tone="success">{saved}</FormAlert>}
      {phase === 'failed' && (
        <FormAlert>
          The bill could not be read on this device. Try another photo, or{' '}
          <Link
            href="/finance?new=transaction"
            className="font-medium underline underline-offset-4"
          >
            add the expense yourself
          </Link>
          .
        </FormAlert>
      )}

      {(phase === 'idle' || phase === 'failed') && (
        <div className="grid gap-6 sm:grid-cols-2 sm:gap-8">
          <div className="flex flex-col gap-5">
            <div>
              <h2 className="text-base font-semibold text-text-primary">
                Lay the bill flat, in good light
              </h2>
              <p className="mt-1 text-sm text-pretty text-text-secondary">
                Get the whole bill in frame. Printed bills read best.
              </p>
            </div>
            <div ref={pickers} className="flex flex-col gap-3">
              {picker(true, 'Take a photo', Camera, true)}
              {picker(false, 'Choose a photo', ImageUp, false)}
            </div>
          </div>
          <ul className="flex flex-col gap-3 border-t border-border-subtle pt-5 text-sm text-pretty text-text-muted sm:justify-center sm:border-t-0 sm:border-l sm:pt-0 sm:pl-8">
            <li>The bill is read on this device.</li>
            <li>Nothing is saved until you have checked the figures.</li>
            <li>
              {canKeepPhotos
                ? 'If you keep the photo, a smaller copy is stored with the expense, without its location and camera details. Only you can open it.'
                : 'The photo is not uploaded or kept, only the expense you confirm.'}
            </li>
          </ul>
        </div>
      )}

      {preview && (phase === 'reading' || phase === 'read') && (
        <div className="grid items-start gap-5 sm:grid-cols-5 sm:gap-8">
          <div className="relative overflow-hidden rounded-[var(--radius-control)] border border-border-subtle bg-surface-inset sm:sticky sm:top-24 sm:col-span-2">
            {/* A local object URL of the user's own photo: next/image cannot optimise it. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview}
              alt="The bill you chose"
              className={cn(
                'w-full sm:h-auto sm:max-h-128 sm:object-contain',
                !whole && 'h-36 object-cover object-top',
              )}
            />
            <Button
              type="button"
              variant="secondary"
              aria-expanded={whole}
              onClick={() => setWhole(!whole)}
              className="absolute right-2 bottom-2 sm:hidden"
              icon={<ChevronDown aria-hidden className={cn('size-4', whole && 'rotate-180')} />}
            >
              Whole bill
            </Button>
          </div>

          <div className="flex min-w-0 flex-col gap-4 sm:col-span-3">
            <div className="flex items-baseline justify-between gap-4">
              <p role="status" className="text-base font-semibold text-pretty text-text-primary">
                {status}
              </p>
              {phase === 'reading' && progress > 0 && (
                <span aria-hidden className="numeric text-sm text-text-secondary">
                  {progress}%
                </span>
              )}
            </div>

            {phase === 'reading' && (
              <>
                <Progress value={progress} label="Reading the bill" />
                <p className="text-sm text-pretty text-text-muted">
                  The first scan downloads the reader once, about 7 MB. After that it starts
                  straight away.
                </p>
              </>
            )}

            {phase === 'read' && guess && (
              <form
                ref={formRef}
                onSubmit={(e) => {
                  e.preventDefault();
                  submit(e.currentTarget);
                }}
                className="flex flex-col gap-4"
                noValidate
              >
                {matches.length > 0 && !addAnyway && (
                  <div
                    role="alert"
                    className="rounded-[var(--radius-card)] border border-warning/40 bg-warning-soft px-4 py-3.5 text-sm"
                  >
                    <p className="font-medium text-warning">This looks already recorded</p>
                    <ul className="mt-1 text-text-secondary">
                      {matches.map((m) => (
                        <li key={m.id}>
                          {m.description} · {shortDay(m.occurredOn, today)} · {m.accountName}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                      {keepPhoto && photo ? (
                        <Button
                          type="button"
                          loading={pending}
                          onClick={() => formRef.current && submit(formRef.current, matches[0]!.id)}
                        >
                          Attach the photo to it
                        </Button>
                      ) : (
                        <Button type="button" onClick={reset}>
                          It&apos;s recorded, skip it
                        </Button>
                      )}
                      <Button type="button" variant="ghost" onClick={() => setAddAnyway(true)}>
                        It&apos;s a different bill
                      </Button>
                    </div>
                  </div>
                )}

                {state.tone === 'error' && state.message && <FormAlert>{state.message}</FormAlert>}

                <Field
                  label="Amount"
                  name="amount"
                  className="numeric h-14 text-2xl font-semibold"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  onBlur={() => void checkMatches(amount, date)}
                  error={state.fieldErrors?.amount}
                />
                <Field
                  label="Description"
                  name="description"
                  maxLength={240}
                  placeholder="Where was this?"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  error={state.fieldErrors?.description}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Date"
                    name="occurredOn"
                    type="date"
                    max={today}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    onBlur={() => void checkMatches(amount, date)}
                    error={state.fieldErrors?.occurredOn}
                  />
                  <SelectField
                    label="Category"
                    name="categoryId"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    error={state.fieldErrors?.categoryId}
                  >
                    <option value="">None</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </SelectField>
                </div>
                <SelectField
                  label="Paid from"
                  name="accountId"
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  error={state.fieldErrors?.accountId}
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.currency})
                    </option>
                  ))}
                </SelectField>

                {canKeepPhotos && (
                  <CheckboxField
                    name="keepPhoto"
                    label="Keep the photo with the expense"
                    hint="Stored privately; only you can open it. You can delete it any time."
                    checked={keepPhoto}
                    onChange={(e) => setKeepPhoto(e.target.checked)}
                  />
                )}

                <div className="flex flex-col gap-2 border-t border-border-subtle pt-5 sm:flex-row">
                  <Button
                    type="submit"
                    size="lg"
                    loading={pending}
                    disabled={matches.length > 0 && !addAnyway}
                  >
                    Add expense
                  </Button>
                  <Button
                    type="button"
                    size="lg"
                    variant="ghost"
                    onClick={reset}
                    icon={<RotateCcw aria-hidden className="size-4" />}
                  >
                    Start over
                  </Button>
                </div>

                {rawText && (
                  <details className="text-xs text-text-muted">
                    <summary className="cursor-pointer py-3">What the reader saw</summary>
                    <pre className="max-h-48 overflow-auto rounded-[var(--radius-control)] border border-border-subtle bg-surface-inset p-3 whitespace-pre-wrap">
                      {rawText}
                    </pre>
                  </details>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
