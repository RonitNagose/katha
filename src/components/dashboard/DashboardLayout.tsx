import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  CheckSquare,
  ChevronDown,
  ExternalLink,
  FolderHeart,
  HardDrive,
  LayoutGrid,
  LogOut,
  Menu,
  Plus,
  Settings,
  Upload,
  X,
} from 'lucide-react';
import { useGalleryStore } from '../../context/GalleryStoreContext';
import { Wordmark } from '../ui/Wordmark';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/dashboard/weddings', label: 'My Weddings', icon: FolderHeart, end: false },
  { to: '/dashboard/upload', label: 'Upload Photos', icon: Upload, end: false },
  { to: '/dashboard/selections', label: 'Customer Selections', icon: CheckSquare, end: false },
  { to: '/dashboard/storage', label: 'Storage', icon: HardDrive, end: false },
  { to: '/dashboard/settings', label: 'Settings', icon: Settings, end: false },
];

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children }) => {
  const { photographer, logout } = useGalleryStore();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="space-y-1" aria-label="Photographer dashboard navigation">
      {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3.5 py-2.5 text-xs tracking-[0.06em] rounded-sm transition-colors ${
              isActive
                ? 'bg-[#111111] text-white font-medium'
                : 'text-[#737373] hover:text-[#111111] hover:bg-[#F7F7F7]'
            }`
          }
        >
          <Icon className="w-4 h-4 shrink-0" strokeWidth={1.6} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-white text-[#111111] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E5E5E5] bg-white z-20">
        <div className="h-16 px-6 flex items-center border-b border-[#E5E5E5]">
          <Link to="/dashboard">
            <Wordmark subtitle="Studio" />
          </Link>
        </div>

        <div className="flex-1 px-4 py-6 overflow-y-auto">{renderNavLinks()}</div>

        <div className="p-4 border-t border-[#E5E5E5] space-y-3">
          <Link
            to="/"
            className="flex items-center justify-between px-3 py-2 text-[11px] tracking-[0.14em] uppercase border border-[#E5E5E5] hover:border-[#111111] rounded-sm transition-colors"
          >
            <span>Client Showcase</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          <div className="px-1 text-[11px] text-[#737373]">
            <p className="text-[#111111] font-medium truncate">{photographer.studioName}</p>
            <p className="truncate">{photographer.planName}</p>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#111111]/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white border-r border-[#E5E5E5] flex flex-col h-full z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#E5E5E5]">
              <Wordmark subtitle="Studio" />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 text-[#737373] hover:text-[#111111]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 px-4 py-6 overflow-y-auto">
              {renderNavLinks(() => setMobileNavOpen(false))}
            </div>
            <div className="p-4 border-t border-[#E5E5E5]">
              <Link
                to="/"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center justify-between px-3 py-2 text-[11px] tracking-[0.14em] uppercase border border-[#E5E5E5] rounded-sm"
              >
                <span>Client Showcase</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-10 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E5E5E5] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 text-[#111111] hover:bg-[#F7F7F7] rounded-sm"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm sm:text-base font-medium text-[#111111] truncate">
              Good morning, Photographer
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/dashboard/weddings/new"
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 bg-[#111111] text-white text-xs tracking-[0.12em] uppercase hover:bg-[#2a2a2a] transition-colors rounded-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Create New Wedding</span>
              <span className="sm:hidden">New</span>
            </Link>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-expanded={profileMenuOpen}
                aria-label="Profile menu"
                className="inline-flex items-center gap-2 px-3 py-2 border border-[#E5E5E5] hover:border-[#111111] rounded-sm text-xs transition-colors bg-white"
              >
                <span className="w-5 h-5 rounded-full bg-[#111111] text-white inline-flex items-center justify-center text-[10px] font-medium">
                  {photographer.photographerName.charAt(0)}
                </span>
                <span className="hidden md:inline max-w-[120px] truncate">
                  {photographer.photographerName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#737373]" />
              </button>

              {profileMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setProfileMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-60 bg-white border border-[#E5E5E5] rounded-sm z-20 py-1 animate-fade-in">
                    <div className="px-4 py-3 border-b border-[#E5E5E5]">
                      <p className="text-xs font-medium text-[#111111]">
                        {photographer.photographerName}
                      </p>
                      <p className="text-[11px] text-[#737373] truncate">
                        {photographer.email}
                      </p>
                    </div>
                    <Link
                      to="/dashboard/settings"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-[#111111] hover:bg-[#F7F7F7]"
                    >
                      <Settings className="w-3.5 h-3.5 text-[#737373]" />
                      <span>Studio Settings</span>
                    </Link>
                    <Link
                      to="/"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-[#111111] hover:bg-[#F7F7F7]"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#737373]" />
                      <span>Client Showcase</span>
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs text-[#111111] hover:bg-[#F7F7F7] border-t border-[#E5E5E5] text-left"
                    >
                      <LogOut className="w-3.5 h-3.5 text-[#737373]" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page Main */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
