import { useApolloClient } from '@apollo/client/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { errorMessage } from '../../apollo/client.ts';
import { CREATE_PHOTO_SET } from '../../apollo/operations.ts';
import { tokenStore } from '../../apollo/session.ts';

type SessionState = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

/**
 * Anonymous session: a PhotoSet token kept in localStorage. Missing -> create one.
 * `reset()` is called when the server no longer recognises the stored token (e.g. database was wiped).
 */
export function useSession() {
  const client = useApolloClient();
  const [state, setState] = useState<SessionState>({ status: 'loading' });
  const creating = useRef<Promise<void> | null>(null);

  const create = useCallback(async () => {
    // Share one in-flight creation (React StrictMode runs effects twice in development).
    creating.current ??= (async () => {
      try {
        const res = await client.mutate({ mutation: CREATE_PHOTO_SET });
        tokenStore.set(res.data!.createPhotoSet.token);
        await client.clearStore();
        setState({ status: 'ready' });
      } catch (err) {
        setState({ status: 'error', message: errorMessage(err) });
      } finally {
        creating.current = null;
      }
    })();
    return creating.current;
  }, [client]);

  useEffect(() => {
    if (tokenStore.get()) setState({ status: 'ready' });
    else void create();
  }, [create]);

  const reset = useCallback(() => {
    tokenStore.clear();
    setState({ status: 'loading' });
    return create();
  }, [create]);

  // Stable identity: callers list this object in effect dependencies.
  return useMemo(() => ({ state, reset }), [state, reset]);
}
