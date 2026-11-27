const KEY = 'photoset.token';

/** The PhotoSet token is the only credential. localStorage can throw (private mode), so every access is guarded. */
export const tokenStore = {
  get(): string | null {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return memoryToken;
    }
  },
  set(token: string): void {
    memoryToken = token;
    try {
      localStorage.setItem(KEY, token);
    } catch {
      /* keep the in-memory copy */
    }
  },
  clear(): void {
    memoryToken = null;
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },
};

let memoryToken: string | null = null;
