import React from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { BookOpen, Grid, Heart, Lock } from 'lucide-react';
import type { Wedding } from '../../types/gallery';

interface CustomerLayoutProps {
  wedding: Wedding;
  totalSelected: number;
  children: React.ReactNode;
}

export const CustomerLayout: React.FC<CustomerLayoutProps> = ({
  wedding,
  totalSelected,
  children,
}) => {
  const location = useLocation();

  const { mode, overallLimit } = wedding.selectionSettings;
  const counterLabel =
    mode === 'overall' || mode === 'both'
      ? `${totalSelected} / ${overallLimit} Selected`
      : `${totalSelected} Selected`;

  const base = `/gallery/${wedding.slug}`;

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-xs tracking-[0.16em] uppercase transition-colors pb-1 border-b ${
      isActive
        ? 'text-[#111111] border-[#111111] font-medium'
        : 'text-[#737373] border-transparent hover:text-[#111111]'
    }`;

  return (
    <div className="min-h-screen bg-white text-[#111111] flex flex-col pb-16 md:pb-0">
      {/* Minimal Editorial Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E5E5E5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link
            to={base}
            className="font-serif-editorial text-xl sm:text-2xl text-[#111111] tracking-tight hover:opacity-75 transition-opacity truncate"
          >
            {wedding.coupleName}
          </Link>

          <nav className="hidden md:flex items-center gap-8" aria-label="Gallery navigation">
            <NavLink to={`${base}/albums`} className={navLinkClass}>
              Wedding Albums
            </NavLink>
            <NavLink to={`${base}/selections`} className={navLinkClass}>
              My Selections
            </NavLink>
            <NavLink to={`${base}/about`} className={navLinkClass}>
              About this Wedding
            </NavLink>
          </nav>

          <Link
            to={`${base}/selections`}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-sm border text-xs tracking-[0.12em] uppercase transition-colors shrink-0 ${
              location.pathname.includes('/selections')
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-white text-[#111111] border-[#111111] hover:bg-[#F7F7F7]'
            }`}
          >
            <Heart
              className="w-3.5 h-3.5"
              fill={totalSelected > 0 ? 'currentColor' : 'none'}
            />
            <span>{counterLabel}</span>
            {wedding.submissionStatus === 'submitted' && (
              <Lock className="w-3 h-3 opacity-70" />
            )}
          </Link>
        </div>
      </header>

      {/* Page Body */}
      <main className="flex-1">{children}</main>

      {/* Subtle Editorial Footer */}
      <footer className="border-t border-[#E5E5E5] py-8 px-4 sm:px-8 mt-16">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#737373]">
          <div className="flex items-center gap-3">
            <span className="font-serif-editorial text-sm tracking-[0.25em] uppercase text-[#111111]">
              KATHA
            </span>
            <span>·</span>
            <span>Private Client Gallery · {wedding.coupleName}</span>
          </div>
          <Link
            to="/login"
            className="text-[11px] tracking-[0.14em] uppercase hover:text-[#111111] transition-colors"
          >
            Photographer Studio
          </Link>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile gallery navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E5E5E5] grid grid-cols-3 h-14"
      >
        <NavLink
          to={`${base}/albums`}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-1 text-[10px] tracking-[0.12em] uppercase ${
              isActive ? 'text-[#111111] font-medium' : 'text-[#737373]'
            }`
          }
        >
          <Grid className="w-4 h-4" />
          <span>Albums</span>
        </NavLink>
        <NavLink
          to={`${base}/selections`}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-1 text-[10px] tracking-[0.12em] uppercase ${
              isActive ? 'text-[#111111] font-medium' : 'text-[#737373]'
            }`
          }
        >
          <Heart className="w-4 h-4" fill={totalSelected > 0 ? 'currentColor' : 'none'} />
          <span>Selections ({totalSelected})</span>
        </NavLink>
        <NavLink
          to={`${base}/about`}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-1 text-[10px] tracking-[0.12em] uppercase ${
              isActive ? 'text-[#111111] font-medium' : 'text-[#737373]'
            }`
          }
        >
          <BookOpen className="w-4 h-4" />
          <span>About</span>
        </NavLink>
      </nav>
    </div>
  );
};
