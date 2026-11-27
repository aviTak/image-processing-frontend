import { ApolloProvider } from '@apollo/client/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { apiUrl, client } from './apollo/client.ts';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {apiUrl ? (
      <ApolloProvider client={client}>
        <App />
      </ApolloProvider>
    ) : (
      <div className="content">
        <div className="banner banner--error" role="alert">
          This build has no API address. Set <code>VITE_API_URL</code> (for example <code>https://your-api.up.railway.app/graphql</code>) on the
          web service and redeploy, because Vite bakes it in at build time.
        </div>
      </div>
    )}
  </StrictMode>,
);
