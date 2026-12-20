import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { PublicCardView } from './components/PublicCardView.tsx';
import { PrivacyPolicyView } from './components/PrivacyPolicyView.tsx';
import './index.css';

const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
const isPublicCardRoute = pathname === '/card' || pathname.startsWith('/card/');
const isPrivacyRoute = pathname === '/privacy' || pathname.startsWith('/privacy/');

createRoot(document.getElementById('root')!).render(
  isPrivacyRoute ? (
    <PrivacyPolicyView />
  ) : isPublicCardRoute ? (
    <PublicCardView />
  ) : (
    <App />
  )
);

