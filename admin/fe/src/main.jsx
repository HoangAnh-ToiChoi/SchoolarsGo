import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';

import App from '~/App';
import ToastHost from '~/components/toastHost';
import '~/index.css';
import { queryClient } from '~/utils/queryClient';

ReactDOM.createRoot(document.getElementById('root')).render(
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <App />
      <ToastHost />
    </BrowserRouter>
  </QueryClientProvider>
);
