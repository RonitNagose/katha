import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Wordmark } from '../ui/Wordmark';
import { useGalleryStore } from '../../context/GalleryStoreContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { authLoading, isAuthenticated } = useGalleryStore();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-white text-[#111111] flex flex-col items-center justify-center px-6">
        <Wordmark subtitle="Studio" />
        <p className="mt-6 text-xs tracking-[0.2em] uppercase text-[#737373]">
          Verifying Studio Session...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
};
