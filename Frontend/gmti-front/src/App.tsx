import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Login from './pages/Login';
import Facturas from './pages/Facturas';
import Dashboard from './pages/Dashboard';
import Directorios from './pages/Directorios';
import FinanceDashboard from './pages/Finanzas/FinanceDashboard';
import Movimientos from './pages/Finanzas/Movimientos';
import Deudas from './pages/Finanzas/Deudas';
import GastosFijos from './pages/Finanzas/GastosFijos';
import Rendiciones from './pages/Finanzas/Rendiciones';
import RendicionDetalle from './pages/Finanzas/RendicionDetalle';

import AuthGuard from './components/AuthGuard';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Login />} />
        
        {/* Protected Routes Area */}
        <Route element={
          <AuthGuard>
            <Layout />
          </AuthGuard>
        }>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/facturas" element={<Facturas />} />
          <Route path="/directorios" element={<Directorios />} />
          
          {/* Finance Module */}
          <Route path="/finanzas/resumen" element={<FinanceDashboard />} />
          <Route path="/finanzas/movimientos" element={<Movimientos />} />
          <Route path="/finanzas/deudas" element={<Deudas />} />
          <Route path="/finanzas/gastos-fijos" element={<GastosFijos />} />
          <Route path="/finanzas/rendiciones" element={<Rendiciones />} />
          <Route path="/finanzas/rendiciones/:id" element={<RendicionDetalle />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
