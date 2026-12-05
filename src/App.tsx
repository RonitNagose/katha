import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { GalleryStoreProvider } from './context/GalleryStoreContext';
import { LandingPage } from './pages/LandingPage';
import { CustomerAboutPage } from './pages/customer/CustomerAboutPage';
import { CustomerAlbumsPage } from './pages/customer/CustomerAlbumsPage';
import { CustomerFolderPage } from './pages/customer/CustomerFolderPage';
import { CustomerSelectionsPage } from './pages/customer/CustomerSelectionsPage';
import { GalleryEntryPage } from './pages/customer/GalleryEntryPage';
import { CreateWeddingPage } from './pages/dashboard/CreateWeddingPage';
import { FolderPhotosPage } from './pages/dashboard/FolderPhotosPage';
import { LoginPage } from './pages/dashboard/LoginPage';
import { OverviewPage } from './pages/dashboard/OverviewPage';
import { SelectionsDashboardPage } from './pages/dashboard/SelectionsDashboardPage';
import { SettingsPage } from './pages/dashboard/SettingsPage';
import { StoragePage } from './pages/dashboard/StoragePage';
import { UploadPhotosPage } from './pages/dashboard/UploadPhotosPage';
import { WeddingDetailPage } from './pages/dashboard/WeddingDetailPage';
import { WeddingsListPage } from './pages/dashboard/WeddingsListPage';

export const App: React.FC = () => {
  return (
    <GalleryStoreProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />

          {/* Customer Wedding Gallery Experience (No Login Required) */}
          <Route path="/gallery/:slug" element={<GalleryEntryPage />} />
          <Route path="/gallery/:slug/albums" element={<CustomerAlbumsPage />} />
          <Route path="/gallery/:slug/albums/:folderId" element={<CustomerFolderPage />} />
          <Route path="/gallery/:slug/selections" element={<CustomerSelectionsPage />} />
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
      </BrowserRouter>
    </GalleryStoreProvider>
  );
};

export default App;
