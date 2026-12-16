import { useCallback, useEffect, useState } from 'react';

export function parseRoute(pathname) {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  const parts = clean.split('/').filter(Boolean);

  if (parts[0] === 'login') {
    return { page: 'login', deckId: null };
  }

  if (parts[0] === 'deck' && parts[1]) {
    const deckId = decodeURIComponent(parts[1]);
    const sub = parts[2];
    if (sub === 'flashcards') {
      return { page: 'flashcard', deckId };
    }
    if (sub === 'learn') {
      return { page: 'learn', deckId };
    }
    if (sub === 'test') {
      return { page: 'test', deckId };
    }
    return { page: 'detail', deckId };
  }

  return { page: 'home', deckId: null };
}

export function buildDeckPath(deckId, mode = 'detail') {
  const encoded = encodeURIComponent(deckId);
  if (mode === 'flashcard') return `/deck/${encoded}/flashcards`;
  if (mode === 'learn') return `/deck/${encoded}/learn`;
  if (mode === 'test') return `/deck/${encoded}/test`;
  return `/deck/${encoded}`;
}

export function useRouter() {
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to, { replace = false } = {}) => {
    if (typeof window === 'undefined') return;
    if (replace) {
      window.history.replaceState({}, '', to);
    } else if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
    }
    setPathname(to);
    window.scrollTo(0, 0);
  }, []);

  const route = parseRoute(pathname);
  return { route, pathname, navigate };
}
