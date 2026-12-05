import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { Wordmark } from './components/ui/Wordmark';
import { GalleryStoreProvider } from './context/GalleryStoreContext';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })),
);
const GalleryEntryPage = lazy(() =>
  import('./pages/customer/GalleryEntryPage').then((m) => ({
    default: m.GalleryEntryPage,
  })),
);
const CustomerAlbumsPage = lazy(() =>
  import('./pages/customer/CustomerAlbumsPage').then((m) => ({
    default: m.CustomerAlbumsPage,
  })),
);
const CustomerFolderPage = lazy(() =>
  import('./pages/customer/CustomerFolderPage').then((m) => ({
    default: m.CustomerFolderPage,
  })),
);
const CustomerSelectionsPage = lazy(() =>
  import('./pages/customer/CustomerSelectionsPage').then((m) => ({
    default: m.CustomerSelectionsPage,
  })),
);
const CustomerAboutPage = lazy(() =>
  import('./pages/customer/CustomerAboutPage').then((m) => ({
    default: m.CustomerAboutPage,
  })),
);

const LoginPage = lazy(() =>
  import('./pages/dashboard/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const OverviewPage = lazy(() =>
  import('./pages/dashboard/OverviewPage').then((m) => ({ default: m.OverviewPage })),
);
const WeddingsListPage = lazy(() =>
  import('./pages/dashboard/WeddingsListPage').then((m) => ({
    default: m.WeddingsListPage,
  })),
);
const CreateWeddingPage = lazy(() =>
  import('./pages/dashboard/CreateWeddingPage').then((m) => ({
    default: m.CreateWeddingPage,
  })),
);
const WeddingDetailPage = lazy(() =>
  import('./pages/dashboard/WeddingDetailPage').then((m) => ({
    default: m.WeddingDetailPage,
  })),
);
const FolderPhotosPage = lazy(() =>
  import('./pages/dashboard/FolderPhotosPage').then((m) => ({
    default: m.FolderPhotosPage,
  })),
);
const UploadPhotosPage = lazy(() =>
  import('./pages/dashboard/UploadPhotosPage').then((m) => ({
    default: m.UploadPhotosPage,
  })),
);
const SelectionsDashboardPage = lazy(() =>
  import('./pages/dashboard/SelectionsDashboardPage').then((m) => ({
    default: m.SelectionsDashboardPage,
  })),
);
const StoragePage = lazy(() =>
  import('./pages/dashboard/StoragePage').then((m) => ({ default: m.StoragePage })),
);
const SettingsPage = lazy(() =>
  import('./pages/dashboard/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);

const RouteFallback: React.FC = () => (
  <div className="min-h-screen bg-white text-[#111111] flex flex-col items-center justify-center px-6">
    <Wordmark subtitle="Wedding Archives" />
    <p className="mt-5 text-[11px] tracking-[0.22em] uppercase text-[#737373]">
      Loading...
    </p>
  </div>
);

export const App: React.FC = () => {
  return (
    <GalleryStoreProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />

            {/* Customer Wedding Gallery Experience (No Login Required) */}
            <Route path="/gallery/:slug" element={<GalleryEntryPage />} />
            <Route path="/gallery/:slug/albums" element={<CustomerAlbumsPage />} />
            <Route
              path="/gallery/:slug/albums/:folderId"
              element={<CustomerFolderPage />}
            />
            <Route
              path="/gallery/:slug/selections"
              element={<CustomerSelectionsPage />}
            />
            <Route path="/gallery/:slug/about" element={<CustomerAboutPage />} />

            {/* Protected Photographer Dashboard Experience */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <OverviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/weddings"
              element={
                <ProtectedRoute>
                  <WeddingsListPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/weddings/new"
              element={
                <ProtectedRoute>
                  <CreateWeddingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/weddings/:id"
              element={
                <ProtectedRoute>
                  <WeddingDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/weddings/:id/folders/:folderId"
              element={
                <ProtectedRoute>
                  <FolderPhotosPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/upload"
              element={
                <ProtectedRoute>
                  <UploadPhotosPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/selections"
              element={
                <ProtectedRoute>
                  <SelectionsDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/selections/:weddingId"
              element={
                <ProtectedRoute>
                  <SelectionsDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/storage"
              element={
                <ProtectedRoute>
                  <StoragePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/settings"
              element={
                <ProtectedRoute>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </GalleryStoreProvider>
  );
};

export default App;
