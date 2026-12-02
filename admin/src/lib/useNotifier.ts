import { useCallback } from 'react';
import { notify } from './notify';
import type { NotifyEvent } from './notify';
import { useToast } from './toast';

// Calls the notify API and always shows a toast. Never throws, so a failed notification cannot break the action.
export function useNotifier() {
  const toast = useToast();
  return useCallback(
    async (event: NotifyEvent, id: string, who: string) => {
      try {
        const results = await notify(event, id);
        const anySent = Object.values(results).some((v) => v.startsWith('sent'));
        toast({
          kind: anySent ? 'success' : 'info',
          title: anySent ? `${who} notified` : `Saved. No channel delivered for ${who}`,
          channels: results,
        });
      } catch (err) {
        toast({
          kind: 'warn',
          title: 'Saved, but the notification was not sent',
          detail: err instanceof Error ? err.message : 'Unknown error',
          ms: 8000,
        });
      }
    },
    [toast],
  );
}
