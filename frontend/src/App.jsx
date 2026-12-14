import React, { useState, useEffect, useRef } from 'react';
import Website from './pages/Website';
import LegalPages from './pages/LegalPages';
import AuthPage from './components/AuthPage';
import Dashboard from './pages/Dashboard';
import { supabase } from './lib/supabaseClient';
import {
  syncBillingFromBackend,
  verifyPaystackReturn,
  verifyFlutterwaveReturn,
} from './components/BillingPage';

const cleanAuthOrBareHash = () => {
  const { pathname, search, hash, href } = window.location;
  const isBareHash = href.endsWith('#') && !hash;
  const isAuthHash =
    hash.includes('access_token') ||
    hash.includes('refresh_token') ||
    hash.includes('type=recovery') ||
    hash.includes('error_description');

  if (isBareHash || isAuthHash) {
    window.history.replaceState({}, document.title, pathname + search);
  }
};

export default function App() {
  // 'landing' | 'login' | 'signup' | 'recovery' | 'mfa' | 'platform' | 'privacy' | 'terms'
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.replace(/\/+$/, '');
      if (p === '/privacy') return 'privacy';
      if (p === '/terms') return 'terms';
    }
    return 'landing';
  });
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(Boolean(supabase));
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalMode, setAuthModalMode] = useState('signup');

  const recoveryActiveRef = useRef(
    typeof window !== 'undefined' &&
      (window.location.hash.includes('type=recovery') ||
        new URLSearchParams(window.location.search).get('type') === 'recovery')
  );

  // Strip stray trailing "/#" on initial load and hash changes (preserves real section anchors)
  useEffect(() => {
    cleanAuthOrBareHash();
    const onHashChange = () => {
      if (window.location.href.endsWith('#') && !window.location.hash) {
        window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
      }
    };
    const onPopState = () => {
      const p = window.location.pathname.replace(/\/+$/, '');
      if (p === '/privacy') setCurrentPage('privacy');
      else if (p === '/terms') setCurrentPage('terms');
      else setCurrentPage((prev) => (prev === 'privacy' || prev === 'terms' ? 'landing' : prev));
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  // Subscribe to live Supabase Auth session + handle OAuth, 2FA (AAL2), Password Recovery & Payment redirects
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }
    let mounted = true;

    const handleSession = async (session, event = '') => {
      if (!mounted) return;
      const loggedIn = Boolean(session?.user);

      if (!loggedIn) {
        setIsAuthenticated(false);
        setAuthLoading(false);
        return;
      }

      const isRecoveryEvent = event === 'PASSWORD_RECOVERY' || recoveryActiveRef.current;
      if (isRecoveryEvent) {
        recoveryActiveRef.current = true;
        setIsAuthenticated(true);
        setAuthLoading(false);
        setShowAuthModal(false);
        window.history.replaceState({}, document.title, window.location.pathname);
        setCurrentPage('recovery');
        return;
      }

      // Enforce 2FA challenge if the user has a verified TOTP factor (covers email/password, OAuth & reloads)
      if (supabase.auth.mfa?.getAuthenticatorAssuranceLevel) {
        const { data: aalData } = await supabase.auth.mfa
          .getAuthenticatorAssuranceLevel()
          .catch(() => ({ data: null }));
        if (!mounted) return;
        if (aalData?.nextLevel === 'aal2' && aalData?.currentLevel !== 'aal2') {
          setIsAuthenticated(false);
          setAuthLoading(false);
          setShowAuthModal(false);
          cleanAuthOrBareHash();
          setCurrentPage('mfa');
          return;
        }
      }

      setIsAuthenticated(true);
      setAuthLoading(false);
      setShowAuthModal(false);
      try {
        sessionStorage.removeItem('sigma_auth_gate');
      } catch {
        // ignore storage restrictions
      }

      const params = new URLSearchParams(window.location.search);
      const paystackRef = params.get('reference') || params.get('trxref');
      const flwTxId = params.get('transaction_id');
      const flwTxRef = params.get('tx_ref') || '';
      const flwStatus = (params.get('status') || '').toLowerCase();
      const isFlwCallback = Boolean(params.get('flw_callback') || flwTxId || flwTxRef);
      const hasOAuthCode =
        params.has('code') ||
        window.location.hash.includes('access_token') ||
        window.location.href.endsWith('#');

      if (paystackRef) {
        await verifyPaystackReturn(paystackRef);
        window.history.replaceState({}, document.title, window.location.pathname);
        setCurrentPage('platform');
      } else if (isFlwCallback) {
        if (flwTxId && (flwStatus === 'successful' || flwStatus === 'completed' || !flwStatus)) {
          await verifyFlutterwaveReturn(flwTxId, flwTxRef);
        } else {
          await syncBillingFromBackend();
        }
        window.history.replaceState({}, document.title, window.location.pathname);
        setCurrentPage('platform');
      } else {
        if (hasOAuthCode) {
          window.history.replaceState({}, document.title, window.location.pathname);
        }
        // Keep signed-in users inside the platform across refreshes, OAuth returns & 2FA completion
        setCurrentPage((prev) =>
          prev === 'landing' || prev === 'login' || prev === 'signup' || prev === 'mfa' ? 'platform' : prev
        );
        await syncBillingFromBackend();
      }
    };

    supabase.auth.getSession().then(({ data }) => handleSession(data?.session, 'INITIAL_SESSION'));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      handleSession(session, event);
    });

    return () => {
      mounted = false;
      sub?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (currentPage === 'platform' && !isAuthenticated) {
      let mode = 'signup';
      try {
        mode = sessionStorage.getItem('sigma_auth_gate') || 'signup';
      } catch {
        // ignore storage restrictions
      }
      setAuthModalMode(mode);
      const timer = setTimeout(() => {
        setShowAuthModal(true);
      }, 650);
      return () => clearTimeout(timer);
    }
    setShowAuthModal(false);
  }, [currentPage, isAuthenticated, authLoading]);

  const handleNavigate = async (page) => {
    if (page !== 'recovery') {
      recoveryActiveRef.current = false;
    }
    if (page === 'landing') {
      setShowAuthModal(false);
    }
    if (page === 'login' || page === 'signup') {
      if (supabase) {
        await supabase.auth.signOut().catch(() => {});
      }
      setIsAuthenticated(false);
      setShowAuthModal(false);
    }
    if (typeof window !== 'undefined') {
      if (page === 'privacy' && window.location.pathname !== '/privacy') {
        window.history.pushState({}, '', '/privacy');
      } else if (page === 'terms' && window.location.pathname !== '/terms') {
        window.history.pushState({}, '', '/terms');
      } else if (page !== 'privacy' && page !== 'terms' && (window.location.pathname === '/privacy' || window.location.pathname === '/terms')) {
        window.history.pushState({}, '', '/');
      }
    }
    setCurrentPage(page);
  };

  const handleAuthenticated = () => {
    recoveryActiveRef.current = false;
    try {
      sessionStorage.removeItem('sigma_auth_gate');
    } catch {
      // ignore storage restrictions
    }
    setIsAuthenticated(true);
    setShowAuthModal(false);
    setCurrentPage('platform');
    syncBillingFromBackend();
  };

  return (
    <div className="sigma-app-root" style={{ width: '100vw', height: '100vh', overflow: 'hidden', background: '#000' }}>
      {/* 1. The Operated Website & Legal Pages */}
      {currentPage === 'landing' && <Website onNavigate={handleNavigate} />}
      {(currentPage === 'privacy' || currentPage === 'terms') && (
        <LegalPages page={currentPage} onNavigate={handleNavigate} />
      )}

      {/* 2. The Auth, 2FA Verification & Password Recovery Flow */}
      {(currentPage === 'login' || currentPage === 'signup' || currentPage === 'recovery' || currentPage === 'mfa') && (
        <AuthPage
          initialMode={currentPage}
          onNavigate={handleNavigate}
          onAuthenticated={handleAuthenticated}
        />
      )}

      {/* 3. The Master Intelligence Platform */}
      {currentPage === 'platform' && (
        <div style={{ width: '100%', height: '100%', position: 'relative' }}>
          <div style={{ width: '100%', height: '100%', pointerEvents: isAuthenticated ? 'auto' : 'none', userSelect: isAuthenticated ? 'auto' : 'none' }}>
            <Dashboard onNavigate={handleNavigate} isAuthenticated={isAuthenticated} />
          </div>
          {showAuthModal && !isAuthenticated && !authLoading && (
            <AuthPage
              initialMode={authModalMode}
              onNavigate={handleNavigate}
              onAuthenticated={handleAuthenticated}
              isModal={true}
            />
          )}
        </div>
      )}

      <style>{`
        @media (max-width: 768px) {
          .sigma-app-root {
            height: 100dvh !important;
          }
        }
      `}</style>
    </div>
  );
}