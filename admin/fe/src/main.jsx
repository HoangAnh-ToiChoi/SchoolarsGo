import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { BrowserRouter } from 'react-router-dom';

import App from '~/App';
import '~/index.css';
import { queryClient } from '~/utils/queryClient';

const TOAST_OPTIONS = { className: '!rounded-pill !bg-heading !px-5 !text-ui !font-medium !text-white', duration: 3500 };

ReactDOM.createRoot(document.getElementById('root')).render(
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <App />
      <Toaster position="bottom-center" toastOptions={TOAST_OPTIONS} />
    </BrowserRouter>
  </QueryClientProvider>
);
