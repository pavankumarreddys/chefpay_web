import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Login from "./components/auth/Login";
import RestaurantAdminDashboard from "./pages/restaurantAdmin/RestaurantAdminDashboard";
import RestaurantList from "./pages/restaurantAdmin/Restaurants/RestaurantsList";
import { AdminReports } from "./pages/restaurantAdmin/Reports/AdminReports";
import RestaurantManagerDashboard from "./pages/restaurantManager/RestaurantManagerDashboard";
import RestaurantManagerOrders from "./pages/restaurantManager/RestaurantOrders/RestaurantManagerOrders";
import RestaurentManageMenu from "./pages/restaurantManager/RestaurentMenu/RestaurentManageMenu";
import ItemsList from "./pages/restaurantManager/RestaurentItems/ItemsList";
import RestaurantStaffDashboard from "./pages/restaurantStaff/RestaurantStaffDashboard";
import StaffItemsList from "./pages/restaurantStaff/StaffItemsList";
import UsersList from "./pages/restaurantManager/Users/UsersList";
import UserHistory from "./pages/restaurantManager/Users/UserHistory";
import CategoriesList from "./pages/restaurantManager/Categories/CategoriesList";
import { useEffect, useRef, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { AppState } from "./store/storeTypes";
import { getUser } from "./offline";
import { setLogoutCallback } from "./api/apis";
import { disconnectSocket } from "./socket";
import { useSessionSocket } from "./hooks/use-socket";

const queryClient = new QueryClient();

// ── Guard: redirect to login if no token ──────────────
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const token = localStorage.getItem("accessToken");
  if (!token) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
};

// Use HashRouter for Electron (file:// protocol), BrowserRouter for web
const isElectron = !!window.electronAPI?.isElectron;
const Router = isElectron ? HashRouter : BrowserRouter;

// Registers the soft-navigation logout handler + session socket guard (must be inside Router)
const AutoLogoutHandler = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const currentUserData = useSelector(
    (state: AppState) => state.currentUserData,
  );

  const performLogout = useCallback(() => {
    disconnectSocket();
    localStorage.removeItem("accessToken");
    dispatch({ type: "currentUserData", payload: null });
    dispatch({ type: "role", payload: "" });
    navigate("/", { replace: true });
  }, [dispatch, navigate]);

  // Register for axios-interceptor auto-logout (expired token)
  useEffect(() => {
    setLogoutCallback(performLogout);
  }, [performLogout]);

  // ── Socket.IO session guard ────────────────────────────
  // Connects when a user is logged in; if the same user logs
  // in on another device the server sends "session:force-logout"
  // and this device gets logged out automatically.
  useSessionSocket({
    userId: currentUserData?.id ?? null,
    onForceLogout: performLogout,
  });

  return null;
};

const App = () => {
  const hasFetchedUser = useRef(false);
  const dispatch = useDispatch();

  const currentUserData = useSelector(
    (state: AppState) => state.currentUserData || ""
  );

  const getCurrentUser = async () => {
    try {
      const userData = await getUser();

      console.log("userDatap", userData);

      if (userData) {
        console.log("userData====dispatch", userData);
        const role = userData.role;
        
        console.log("userDatarole", role);

        dispatch({ type: "currentUserData", payload: userData });
        dispatch({ type: "role", payload: role });
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    if (token && !currentUserData && !hasFetchedUser.current) {
      hasFetchedUser.current = true; // ✅ Prevent future fetch attempts
      getCurrentUser();
    }
  }, [currentUserData]);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <Router>
          <AutoLogoutHandler />
          <Routes>
            {/* Public route */}
            <Route path="/" element={<Login />} />

            {/* Dashboard routes wrapped in AppLayout */}
            <Route
              path="/admin-dashboard"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RestaurantAdminDashboard />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/restaurants-admin"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RestaurantList />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin-reports"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <AdminReports />
                  </AppLayout>
                </ProtectedRoute>
              }
            />

            {/* Dashboard routes wrapped in AppLayout */}

            {/* ====================RestaurantManagerDashboard============= */}
            <Route
              path="/restaurant-manager-dashboard"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RestaurantManagerDashboard />
                  </AppLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/restaurant-orders"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RestaurantManagerOrders />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/restaurant-menu"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RestaurentManageMenu />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/restaurant-items"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <ItemsList />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/restaurant-reports"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <AdminReports />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/restaurant-users"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <UsersList />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/restaurant-users/:userId/history"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <UserHistory />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/restaurant-categories"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <CategoriesList />
                  </AppLayout>
                </ProtectedRoute>
              }
            />

            {/* ====================RestaurantStaffDashboard============= */}
            <Route
              path="/restaurant-staff-dashboard"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <RestaurantStaffDashboard />
                  </AppLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/restaurant-staff-items"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <StaffItemsList />
                  </AppLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/index"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <Index />
                  </AppLayout>
                </ProtectedRoute>
              }
            />

            {/* Catch-all route */}
            <Route
              path="*"
              element={
                <AppLayout>
                  <NotFound />
                </AppLayout>
              }
            />
          </Routes>
        </Router>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
