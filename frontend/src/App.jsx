import React, { useState, useEffect } from 'react';
import Website from './pages/Website';
import AuthPage from './components/AuthPage';
import Dashboard from './pages/Dashboard';
import { supabase } from './lib/supabaseClient';
import { syncBillingFromBackend, verifyPaystackReturn } from './components/BillingPage';

export default function App() {
  // 'landing' | 'login' | 'signup' | 'platform'
  const [currentPage, setCurrentPage] = useState('landing');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(Boolean(supabase));
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalMode, setAuthModalMode] = useState('signup');

  // Subscribe to live Supabase Auth session + handle OAuth & Paystack redirects
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }
    let mounted = true;

    const handleSession = async (session) => {
      if (!mounted) return;
      const loggedIn = Boolean(session?.user);
      setIsAuthenticated(loggedIn);
      setAuthLoading(false);

      if (loggedIn) {
        setShowAuthModal(false);
        try {
          sessionStorage.removeItem('sigma_auth_gate');
        } catch {
          // ignore storage restrictions
        }

        const params = new URLSearchParams(window.location.search);
        const ref = params.get('reference') || params.get('trxref');
        const hasOAuthCode = params.has('code') || window.location.hash.includes('access_token');

        if (ref) {
          await verifyPaystackReturn(ref);
          window.history.replaceState({}, document.title, window.location.pathname);
          setCurrentPage('platform');
        } else {
          if (hasOAuthCode) {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
          // Keep signed-in users inside the platform across refreshes and OAuth returns
          setCurrentPage((prev) => (prev === 'landing' || prev === 'login' || prev === 'signup' ? 'platform' : prev));
          await syncBillingFromBackend();
        }
      }
    };

    supabase.auth.getSession().then(({ data }) => handleSession(data?.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      handleSession(session);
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
    if (page === 'landing') {
      setShowAuthModal(false);
    }
    if (page === 'login' || page === 'signup') {
      if (supabase && isAuthenticated) {
        await supabase.auth.signOut().catch(() => {});
      }
      setIsAuthenticated(false);
      setShowAuthModal(false);
    }
    setCurrentPage(page);
  };

  const handleAuthenticated = () => {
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
      {/* 1. The Operated Website */}
      {currentPage === 'landing' && <Website onNavigate={handleNavigate} />}

      {/* 2. The Auth Flow */}
      {(currentPage === 'login' || currentPage === 'signup') && (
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