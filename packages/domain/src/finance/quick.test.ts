import { expect, it } from 'vitest';
import { suggestCategory } from './categorize';
import { namesIn, readQuick } from './quick';

it('reads a payment the way people type it', () => {
  const read = (text: string) => {
    const r = readQuick(text);
    return r && [r.description, r.amount, r.kind];
  };
  expect(read('chai 20')).toEqual(['Chai', '20', 'expense']);
  expect(read('20 chai')).toEqual(['Chai', '20', 'expense']);
  expect(read('Auto ₹150')).toEqual(['Auto', '150', 'expense']);
  expect(read('rent rs. 12,500')).toEqual(['Rent', '12500', 'expense']);
  expect(read('milk 62.50 rs')).toEqual(['Milk', '62.50', 'expense']);
  expect(read('2 chai 40')).toEqual(['2 chai', '40', 'expense']);
  expect(read('500 petrol for 2 days')).toEqual(['Petrol for 2 days', '500', 'expense']);
  expect(read('salary 32000')).toEqual(['Salary', '32000', 'income']);
  expect(read('చాయ్ 20')).toEqual(['చాయ్', '20', 'expense']);
  for (const nothing of ['', 'chai', '20', 'chai 0', '₹ 50', 'mp3 player']) {
    expect(readQuick(nothing), nothing).toBeNull();
  }
});

it('knows the small daily things', () => {
  const of = (name: string) => suggestCategory(name, -1n);
  expect(['Chai', 'Tea', 'Lunch', 'Samosa'].map(of)).toEqual(Array(4).fill('Food'));
  expect(['Milk', 'Vegetables', 'Eggs'].map(of)).toEqual(Array(3).fill('Groceries'));
  expect(['Auto', 'Cab', 'Train ticket'].map(of)).toEqual(Array(3).fill('Transport'));
  expect(of('Auto pay mandate')).toBe('Subscriptions');
});

it('splits names however they are joined', () => {
  expect(namesIn('Arjun, Sai and Imran')).toEqual(['Arjun', 'Sai', 'Imran']);
  expect(namesIn('Anand & Sandy')).toEqual(['Anand', 'Sandy']);
});
