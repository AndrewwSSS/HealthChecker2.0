import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, CssBaseline, StyledEngineProvider, GlobalStyles } from '@mui/material';
import theme from './theme/theme';
import { AuthProvider } from './contexts/AuthContext';
import { FabProvider } from './contexts/FabContext';
import { ToastProvider } from './contexts/ToastContext';
import ProtectedRoute from './components/common/ProtectedRoute';
import Layout from './components/Layout/Layout';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import Dashboard from './pages/Dashboard/Dashboard';
import MealsPage from './pages/Meals/MealsPage';
import ProductsPage from './pages/Products/ProductsPage';
import DishesPage from './pages/Dishes/DishesPage';
import MetricsPage from './pages/Metrics/MetricsPage';
import GoalsPage from './pages/Goals/GoalsPage';
import TrainingsPage from './pages/Trainings/TrainingsPage';
import ExercisesPage from './pages/Exercises/ExercisesPage';
import ProfilePage from './pages/Profile/ProfilePage';

// UI kit preview, only in development (not in the production bundle).
const UiKitPreview = import.meta.env.DEV ? lazy(() => import('./ui-kit/preview/UiKitPreview')) : null;

export default function App() {
  return (
    // enableCssLayer puts MUI styles in the "mui" CSS layer. GlobalStyles declares the layer
    // order before any MUI style is added, so Tailwind's reset (base) stays below MUI.
    <StyledEngineProvider enableCssLayer>
    <GlobalStyles styles="@layer theme, base, mui, components, utilities;" />
    <ThemeProvider theme={theme}>
      <CssBaseline enableColorScheme />
      <AuthProvider>
        <FabProvider>
        <ToastProvider>
        <BrowserRouter>
          <Routes>
            {/* Public routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            {UiKitPreview && (
              <Route
                path="/ui-kit"
                element={<Suspense fallback={null}><UiKitPreview /></Suspense>}
              />
            )}

            {/* Protected routes */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="meals" element={<MealsPage />} />
              <Route path="products" element={<ProductsPage />} />
              <Route path="dishes" element={<DishesPage />} />
              <Route path="trainings" element={<TrainingsPage />} />
              <Route path="exercises" element={<ExercisesPage />} />
              <Route path="metrics" element={<MetricsPage />} />
              <Route path="goals" element={<GoalsPage />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>

            {/* Catch-all */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        </ToastProvider>
        </FabProvider>
      </AuthProvider>
    </ThemeProvider>
    </StyledEngineProvider>
  );
}
