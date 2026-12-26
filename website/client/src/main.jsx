import { createRoot } from 'react-dom/client';
import { Router } from './core/router.jsx';
import { StoreProvider } from './core/store.jsx';
import App from './shop/App.jsx';

createRoot(document.getElementById('root')).render(<Router><StoreProvider><App /></StoreProvider></Router>);
