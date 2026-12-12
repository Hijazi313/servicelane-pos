import { createRootRoute, createRoute, createRouter, useNavigate } from '@tanstack/react-router';
import { App, SessionGate } from './app';
import { HomeScreen, LoginScreen, PasswordScreen } from '../features/access/access-screens';
import { MenuPage } from '../features/menu/menu-page';
import { CashierScreen } from '../features/cashier/cashier-screen';
import { DrawerManagement } from '../features/cashier/drawer-management';
import { SettingsScreen, PaymentSettings } from '../features/cashier/settings-screen';
import { KitchenScreen } from '../features/kitchen/kitchen-screen';
import { InventoryScreen } from '../features/inventory/inventory-screen';

const rootRoute = createRootRoute({ component: App });
const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => <SessionGate require="staff"><HomeScreen /></SessionGate> });
const loginRoute = createRoute({ getParentRoute: () => rootRoute, path: '/login', component: () => <SessionGate require="login"><LoginScreen /></SessionGate> });
const passwordRoute = createRoute({ getParentRoute: () => rootRoute, path: '/change-password', component: () => <SessionGate require="restricted"><PasswordScreen /></SessionGate> });

function MenuRoute() {
  const navigate = useNavigate();
  return <SessionGate require="staff"><MenuPage onBack={() => void navigate({ to: '/' })} /></SessionGate>;
}

const menuRoute = createRoute({ getParentRoute: () => rootRoute, path: '/menu', component: MenuRoute });
function CashierRoute() {
  const navigate = useNavigate();
  return <SessionGate require="staff"><CashierScreen onBack={() => void navigate({ to: '/' })} /></SessionGate>;
}
const cashierRoute = createRoute({ getParentRoute: () => rootRoute, path: '/cashier', component: CashierRoute });
function KitchenRoute() {
  const navigate = useNavigate();
  return <SessionGate require="staff"><KitchenScreen onBack={() => void navigate({ to: '/' })} /></SessionGate>;
}
function DrawerManagementRoute() {
  const navigate = useNavigate();
  return <SessionGate require="staff"><DrawerManagement onBack={() => void navigate({ to: '/settings' })} /></SessionGate>;
}
const drawerManagementRoute = createRoute({ getParentRoute: () => rootRoute, path: '/settings/cash-drawers', component: DrawerManagementRoute });
function SettingsRoute() { const navigate = useNavigate(); return <SessionGate require="staff"><SettingsScreen onBack={() => void navigate({ to: '/' })} onDrawers={() => void navigate({ to: '/settings/cash-drawers' })} onPayment={() => void navigate({ to: '/settings/payment' })}/></SessionGate>; }
function PaymentSettingsRoute() { const navigate = useNavigate(); return <SessionGate require="staff"><PaymentSettings onBack={() => void navigate({ to: '/settings' })}/></SessionGate>; }
const settingsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/settings', component: SettingsRoute });
const paymentSettingsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/settings/payment', component: PaymentSettingsRoute });
const kitchenRoute = createRoute({ getParentRoute: () => rootRoute, path: '/kitchen', component: KitchenRoute });
function InventoryRoute() { const navigate = useNavigate(); return <SessionGate require="staff"><InventoryScreen onBack={() => void navigate({ to: '/' })}/></SessionGate>; }
const inventoryRoute = createRoute({ getParentRoute: () => rootRoute, path: '/inventory', component: InventoryRoute });
export const router = createRouter({ routeTree: rootRoute.addChildren([homeRoute, menuRoute, cashierRoute, settingsRoute, paymentSettingsRoute, drawerManagementRoute, kitchenRoute, inventoryRoute, loginRoute, passwordRoute]) });

declare module '@tanstack/react-router' {
  interface Register { router: typeof router }
}
