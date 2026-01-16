import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Checkout } from './pages/Checkout';
import { OrderConfirmed } from './pages/OrderConfirmed';
import { AdminLogin } from './pages/admin/AdminLogin';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminProducts } from './pages/admin/AdminProducts';
import { KitchenDisplay } from './pages/KitchenDisplay';
import { CartProvider } from './context/CartContext';
import { Navbar } from './components/Navbar';
import { Toaster } from 'react-hot-toast';
import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './lib/firebase';
import { Footer } from './components/Footer';
import { DeliveryMenu } from './pages/DeliveryMenu';
import { DineInMenu } from './pages/DineInMenu';
import { DineInProvider } from './context/DineInContext';
import { LanguageProvider } from './context/LanguageContext';
import './lib/i18n';

function App() {
  const [adminAuthed, setAdminAuthed] = useState(false);
  const [loadingAuth, setLoadingAuth] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAdminAuthed(!!user);
      setLoadingAuth(false);
    });
    return unsubscribe;
  }, []);

  if (loadingAuth) {
    return <div className="h-screen flex items-center justify-center">Carregando...</div>;
  }

  return (
    <LanguageProvider>
      <BrowserRouter>
        <DineInProvider>
          <CartProvider>
            <Navbar />
            <Toaster position="top-center" />
            <div className="pt-16">
              <Routes>
                <Route path="/" element={<Navigate to="/delivery" replace />} />
                <Route path="/delivery" element={<DeliveryMenu />} />
                <Route path="/dinein/:mesa" element={<DineInMenu />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/pedido-confirmado" element={<OrderConfirmed />} />
                <Route path="/pedido-confirmado/:id" element={<OrderConfirmed />} />
                <Route path="/admin-login" element={<AdminLogin />} />
                <Route path="/admin" element={adminAuthed ? <AdminDashboard /> : <Navigate to="/admin-login" />} />
                <Route path="/admin/produtos" element={adminAuthed ? <AdminProducts /> : <Navigate to="/admin-login" />} />
                <Route path="/admin/cozinha" element={adminAuthed ? <KitchenDisplay /> : <Navigate to="/admin-login" />} />
              </Routes>
            </div>
            <Footer />
          </CartProvider>
        </DineInProvider>
      </BrowserRouter>
    </LanguageProvider>
  );
}
export default App;
