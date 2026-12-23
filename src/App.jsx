import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { PaymentsProvider } from "./context/PaymentsContext";
import { PwaProvider } from "./context/PwaContext";
import { PwaStatusBanners } from "./components/pwa/PwaStatusBanners";
import ErrorBoundary from "./components/common/ErrorBoundary";
import AppRoutes from "./routes/AppRoutes";

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <PwaProvider>
          <ToastProvider>
            <AuthProvider>
              <PaymentsProvider>
                <PwaStatusBanners />
                <AppRoutes />
              </PaymentsProvider>
            </AuthProvider>
          </ToastProvider>
        </PwaProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
