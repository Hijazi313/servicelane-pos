import { createRootRoute, createRoute, createRouter, useNavigate } from '@tanstack/react-router';
import { App, SessionGate } from './app';
import { HomeScreen, LoginScreen, PasswordScreen } from '../features/access/access-screens';
import { MenuPage } from '../features/menu/menu-page';
import { CashierScreen } from '../features/cashier/cashier-screen';
import { SessionSettings } from '../features/access/session-settings';

const rootRoute = createRootRoute({ component: App });
const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => <SessionGate require="staff"><HomeScreen /></SessionGate> });
const loginRoute = createRoute({ getParentRoute: () => rootRoute, path: '/login', component: () => <SessionGate require="login"><LoginScreen /></SessionGate> });
const passwordRoute = createRoute({ getParentRoute: () => rootRoute, path: '/change-password', component: () => <SessionGate require="restricted"><PasswordScreen /></SessionGate> });

function MenuRoute() {
  const navigate = useNavigate();
  return <SessionGate require="administrator"><MenuPage onBack={() => void navigate({ to: '/' })} /></SessionGate>;
}

const menuRoute = createRoute({ getParentRoute: () => rootRoute, path: '/menu', component: MenuRoute });
function CashierRoute() {
  const navigate = useNavigate();
  return <SessionGate require="staff"><CashierScreen onBack={() => void navigate({ to: '/' })} /></SessionGate>;
}
const cashierRoute = createRoute({ getParentRoute: () => rootRoute, path: '/cashier', component: CashierRoute });
function SessionSettingsRoute() {
  const navigate = useNavigate();
  return <SessionGate require="administrator"><SessionSettings onBack={() => void navigate({ to: '/' })} /></SessionGate>;
}
const sessionSettingsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/session-settings', component: SessionSettingsRoute });

export const router = createRouter({ routeTree: rootRoute.addChildren([homeRoute, menuRoute, cashierRoute, sessionSettingsRoute, loginRoute, passwordRoute]) });

declare module '@tanstack/react-router' {
  interface Register { router: typeof router }
}
