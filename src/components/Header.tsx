import React, { useEffect, useRef, useState } from 'react';
import { formatCurrency } from '../lib/currency';
import { NavTab, ThemeMode, UserAccount } from '../types';
import { SketchIcon } from './SketchIcon';

interface HeaderProps {
  user: UserAccount;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  theme: ThemeMode;
  onToggleTheme: (event?: React.MouseEvent<HTMLElement>) => void;
  elo: number;
  honor: number;
  walletBalance: number;
  stakeLocked: boolean;
  pendingInvitesCount: number;
  onSignOut: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  elo,
  honor,
  walletBalance,
  stakeLocked,
  pendingInvitesCount,
  onSignOut,
}) => {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const formattedWallet = formatCurrency(walletBalance, user.currency);

  useEffect(() => {
    if (!profileMenuOpen) return undefined;
    const onPointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        menuContainerRef.current?.contains(event.target)
      ) {
        return;
      }
      setProfileMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [profileMenuOpen]);

  return (
    <header
      data-glass-surface="header"
      className="w-full border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/90 backdrop-blur-md sticky top-0 z-30"
    >
      <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-lg lg:px-gutter-xl py-gutter-sm lg:py-gutter-md flex items-center justify-between gap-gutter-sm min-w-0">
        {/* Clickable Gambit logo & name -> opens minimal Dashboard */}
        <button
          type="button"
          onClick={() => {
            setProfileMenuOpen(false);
            onSelectTab('Dashboard');
          }}
          aria-label="Open Gambit Dashboard"
          title="Open Dashboard"
          className="group inline-flex items-center gap-gutter-xs lg:gap-gutter-sm shrink-0 rounded-lg pr-2 py-0.5 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-burnished-amber transition-opacity hover:opacity-90"
        >
          <div
            className={`w-8 h-8 lg:w-9 lg:h-9 rounded-md flex items-center justify-center transition-colors ${
              activeTab === 'Dashboard'
                ? 'bg-burnished-amber text-white dark:bg-dark-primary dark:text-dark-on-primary'
                : 'bg-light-on-surface dark:bg-dark-primary text-light-surface dark:text-dark-on-primary'
            }`}
          >
            <SketchIcon name="castle" className="text-title-sm lg:text-title-md" />
          </div>
          <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tracking-tight whitespace-nowrap">
            Gambit
          </span>
        </button>

        {/* Minimal right controls: Wallet, Notifications (left of Profile), Profile menu */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setProfileMenuOpen(false);
              onSelectTab('Audit');
            }}
            aria-label={`Open Vault Audit (${formattedWallet})`}
            title="Vault & Audit"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm tabular-nums whitespace-nowrap hover:opacity-95 transition-opacity cursor-pointer"
          >
            <SketchIcon name={stakeLocked ? 'verified_user' : 'lock'} className="text-label-md" />
            <span>{formattedWallet}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setProfileMenuOpen(false);
              onSelectTab('Notifications');
            }}
            aria-label={
              pendingInvitesCount > 0
                ? `Open notifications (${pendingInvitesCount} pending)`
                : 'Open notifications'
            }
            aria-pressed={activeTab === 'Notifications'}
            title="Notifications"
            className={`relative w-9 h-9 rounded-full border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              activeTab === 'Notifications'
                ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border-burnished-amber'
                : 'bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
            }`}
          >
            <SketchIcon name="notifications" className="text-title-sm lg:text-title-md" />
            {pendingInvitesCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-burnished-amber text-white font-mono text-[10px] leading-[17px] text-center font-semibold tabular-nums shadow-sm">
                {pendingInvitesCount}
              </span>
            )}
          </button>

          {/* Profile icon + compact popover tab (Profile + Dark/Light switch) */}
          <div ref={menuContainerRef} className="relative">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((open) => !open)}
              aria-label="Account and appearance options"
              aria-expanded={profileMenuOpen}
              aria-haspopup="menu"
              title="Account & Theme"
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                profileMenuOpen || activeTab === 'Profile'
                  ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border-burnished-amber'
                  : 'bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <SketchIcon name="person" className="text-title-sm lg:text-title-md" />
            </button>

            {profileMenuOpen && (
              <div
                role="menu"
                aria-label="Profile options"
                data-glass-surface="popover"
                className="profile-menu-popover absolute right-0 mt-2.5 w-60 rounded-xl bg-light-surface-container-lowest/[0.98] dark:bg-dark-surface-container-low/[0.98] backdrop-blur-xl border border-light-outline-variant dark:border-dark-outline-variant shadow-xl p-2.5 z-50"
              >
                <div className="px-3 py-2.5 border-b border-light-outline-variant/70 dark:border-dark-outline-variant/70">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
                    <span className="font-mono text-mono-sm font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                      @{user.username}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {elo} ELO • {honor} Honor • Lv {user.level}
                  </p>
                </div>

                <div className="mt-2 flex flex-col gap-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onSelectTab('Profile');
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left font-label text-label-md transition-colors cursor-pointer ${
                      activeTab === 'Profile'
                        ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
                        : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <SketchIcon name="badge" className="text-[18px]" />
                      <span>Profile</span>
                    </span>
                    <SketchIcon name="chevron_right" className="text-[16px] opacity-60" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={onToggleTheme}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <SketchIcon name={theme === 'dark' ? 'light_mode' : 'dark_mode'} className="text-[18px]" />
                      <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
                    </span>
                    <span
                      className={`inline-flex items-center w-9 h-5 rounded-full p-0.5 transition-colors ${
                        theme === 'dark'
                          ? 'bg-dark-primary-container justify-end'
                          : 'bg-light-surface-container-high justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-burnished-amber dark:bg-dark-primary shadow-xs" />
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onSignOut();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left font-label text-label-md text-terracotta dark:text-dark-secondary hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <SketchIcon name="logout" className="text-[18px]" />
                      <span>Sign Out</span>
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
