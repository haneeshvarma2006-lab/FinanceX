const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** ₹12,34,567, Indian digit grouping, whole rupees. */
export function formatRupees(amount: number): string {
  return rupees.format(Number.isFinite(amount) ? amount : 0);
}

/** A form field's text as a non-negative number; anything unreadable is 0. */
export function readAmount(text: string): number {
  const value = Number(text.replace(/[,\s₹]/g, ''));
  return Number.isFinite(value) && value > 0 ? value : 0;
}
