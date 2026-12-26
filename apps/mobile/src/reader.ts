import { requireNativeModule } from 'expo';
import { getDocumentAsync } from 'expo-document-picker';
import {
  PDF_PROBLEM,
  readReceipt,
  tableFromCsv,
  tableFromPdf,
  textFromPhoto,
  understandTable,
  type PdfText,
  type PhotoLine,
} from '@nestedflow/domain/finance';
import type { Currency } from '@nestedflow/domain/money';
import { isoDay } from './format';

/** modules/reader: files are read on this phone and never sent. */
const native = requireNativeModule<{
  readPdf(uri: string, password: string | null): Promise<PdfText[][]>;
  readPhoto(uri: string): Promise<PhotoLine[]>;
  readText(uri: string): Promise<string>;
  forget(uri: string): Promise<void>;
}>('Reader');

/** Deletes the copy the phone's picker made. */
export const forget = (uri: string) => void native.forget(uri).catch(() => {});

export type StatementFile = { uri: string; name: string; pdf: boolean };

/** Any kind can be picked: phones do not agree on what a CSV is called. */
export async function pickStatement(): Promise<StatementFile | null> {
  const file = (await getDocumentAsync({ type: '*/*' })).assets?.[0];
  if (!file) return null;
  if ((file.size ?? 0) > 10 * 1024 * 1024) {
    forget(file.uri);
    throw new Error('That file is over 10 MB. Download one month at a time.');
  }
  return {
    uri: file.uri,
    name: file.name,
    pdf: file.mimeType === 'application/pdf' || /\.pdf$/i.test(file.name),
  };
}

/** The payments' table in a statement, or `locked` when it needs a password. */
export async function readStatement({ uri, pdf }: StatementFile, password: string) {
  let raw;
  if (pdf) {
    let pages;
    try {
      pages = await native.readPdf(uri, password || null);
    } catch (e) {
      if ((e as { code?: string }).code !== 'LOCKED') throw new Error(PDF_PROBLEM.unreadable);
      if (password) throw new Error(PDF_PROBLEM['wrong-password']);
      return 'locked';
    }
    if (pages.every((page) => page.length === 0)) throw new Error(PDF_PROBLEM['no-text']);
    raw = tableFromPdf(pages);
  } else {
    raw = tableFromCsv(await native.readText(uri));
  }
  const table = raw && understandTable(raw, pdf ? 'pdf' : 'csv');
  if (table) return table;
  throw new Error(
    pdf ? PDF_PROBLEM['no-table'] : 'No payments found. Is this the PDF or CSV of a statement?',
  );
}

export const readBill = async (uri: string, currency: string) =>
  readReceipt(textFromPhoto(await native.readPhoto(uri)), currency as Currency, isoDay());
