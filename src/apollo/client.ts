import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client';
import { SetContextLink } from '@apollo/client/link/context';
import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { tokenStore } from './session.ts';

const uri = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/graphql';

// Reads the token on every request, so a freshly created PhotoSet is used immediately.
const authLink = new SetContextLink((prev) => {
  const token = tokenStore.get();
  return { headers: { ...(prev.headers as Record<string, string> | undefined), ...(token ? { 'x-photoset-token': token } : {}) } };
});

export const client = new ApolloClient({
  link: ApolloLink.from([authLink, new HttpLink({ uri })]),
  cache: new InMemoryCache(),
  defaultOptions: {
    // Statuses change server-side; polling must always hit the network.
    watchQuery: { fetchPolicy: 'cache-and-network' },
  },
});

/** The server's machine-readable error code (e.g. UPLOAD_SLOTS_EXCEEDED), if the error carries one. */
export function errorCode(err: unknown): string | undefined {
  if (CombinedGraphQLErrors.is(err)) return err.errors[0]?.extensions?.code as string | undefined;
  return undefined;
}

export function errorExtensions(err: unknown): Record<string, unknown> {
  if (CombinedGraphQLErrors.is(err)) return (err.errors[0]?.extensions as Record<string, unknown>) ?? {};
  return {};
}

export function errorMessage(err: unknown): string {
  if (CombinedGraphQLErrors.is(err)) return err.errors[0]?.message ?? 'Something went wrong';
  return err instanceof Error ? err.message : 'Something went wrong';
}
