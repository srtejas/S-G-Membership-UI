import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { PublicCardView } from './components/PublicCardView.tsx';
import './index.css';

const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
const isPublicCardRoute = pathname === '/card' || pathname.startsWith('/card/');

createRoot(document.getElementById('root')!).render(
  isPublicCardRoute ? <PublicCardView /> : <App />
);

