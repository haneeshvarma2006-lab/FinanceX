'use client';

import { useEffect, useEffectEvent, type RefObject } from 'react';

/**
 * Hand over a file chosen before the page finished loading.
 *
 * On a slow phone someone can pick a statement or a bill photo before the
 * page's JavaScript has started. The browser puts the file in the input and
 * fires its change event into nothing, and does not fire it again, so the
 * file would sit there unread. Once the page is running, this looks inside
 * `container` for a file input that already holds a file and passes it on.
 * Files chosen after that arrive through the input's own change handler.
 */
export function useEarlyFile(
  container: RefObject<HTMLElement | null>,
  onFile: (file: File) => void,
): void {
  const handOver = useEffectEvent((file: File) => onFile(file));
  useEffect(() => {
    const inputs = container.current?.querySelectorAll<HTMLInputElement>('input[type="file"]');
    for (const input of inputs ?? []) {
      const file = input.files?.[0];
      if (file) {
        handOver(file);
        return;
      }
    }
  }, [container]);
}
