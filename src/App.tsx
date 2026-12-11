import { Navigate, Route, Routes, useParams } from "react-router-dom";
import { access } from "@/lib/permissions";
import { AppLayout } from "@/components/layout/AppLayout";
import { GuestRoute, ProtectedRoute, PermissionRoute } from "@/components/layout/RouteGuards";
import { LoginPage } from "@/pages/auth/LoginPage";
import { RegisterPage } from "@/pages/auth/RegisterPage";
import { ForgotPasswordPage } from "@/pages/auth/ForgotPasswordPage";
import { ResetPasswordPage } from "@/pages/auth/ResetPasswordPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { TicketsPage } from "@/pages/tickets/TicketsPage";
import { TicketDetailPage } from "@/pages/tickets/TicketDetailPage";
import { ComputersPage } from "@/pages/computers/ComputersPage";
import { ComputerDetailPage } from "@/pages/computers/ComputerDetailPage";
import { HistoriesPage } from "@/pages/computers/HistoriesPage";
import { ComputerLabelPage } from "@/pages/computers/ComputerLabelPage";
import { FacilitiesPage } from "@/pages/admin/FacilitiesPage";
import { FacilityDetailPage } from "@/pages/admin/FacilityDetailPage";
import { DepartamentsPage } from "@/pages/admin/DepartamentsPage";
import { DepartamentDetailPage } from "@/pages/admin/DepartamentDetailPage";
import { CategoriesPage } from "@/pages/catalog/CategoriesPage";
import { ItemsPage } from "@/pages/catalog/ItemsPage";
import { BalancesPage } from "@/pages/stock/BalancesPage";
import { BalanceCategoriesPage } from "@/pages/stock/BalanceCategoriesPage";
import { CategoryBalancesPage } from "@/pages/stock/CategoryBalancesPage";
import { MovementsPage } from "@/pages/stock/MovementsPage";
import { PurchasesPage } from "@/pages/purchases/PurchasesPage";
import { PurchaseDetailPage } from "@/pages/purchases/PurchaseDetailPage";
import { SuppliersPage } from "@/pages/purchases/SuppliersPage";
import { SolutionsPage } from "@/pages/solutions/SolutionsPage";
import { SolutionPostDetailPage } from "@/pages/solutions/SolutionPostDetailPage";
import { UsersPage } from "@/pages/users/UsersPage";
import { UserDetailPage } from "@/pages/users/UserDetailPage";
import { NotificationsPage } from "@/pages/NotificationsPage";
import { ProfilePage } from "@/pages/ProfilePage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { RolesPage } from "@/pages/access/RolesPage";
import { SpecializationsPage } from "@/pages/access/SpecializationsPage";
import { DevicesPage } from "@/pages/network/DevicesPage";
import { DeviceDetailPage } from "@/pages/network/DeviceDetailPage";
import { InterfacesPage } from "@/pages/network/InterfacesPage";
import { TopologyPage } from "@/pages/network/TopologyPage";

/** key pelo id: ir de um dispositivo para outro (porta azul, topologia) zera o estado da página. */
function DeviceDetailRoute() {
  const { id } = useParams();
  return <DeviceDetailPage key={id} />;
}

/** Rotas antigas (/network/switches/...) continuam funcionando. */
function LegacySwitchRedirect() {
  const { id } = useParams();
  return <Navigate to={id ? `/network/devices/${id}` : "/network/devices"} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>
      {/* fora do GuestRoute: o link do e-mail precisa abrir mesmo se alguém estiver logado neste navegador */}
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route element={<ProtectedRoute />}>
        {/* ficha de impressão do computador: fora do AppLayout para sair sem menu na folha */}
        <Route element={<PermissionRoute need={access.computers} />}>
          <Route path="computers/:id/ficha" element={<ComputerLabelPage />} />
          <Route path="computers/fichas" element={<ComputerLabelPage />} />
        </Route>

        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route element={<PermissionRoute need={access.tickets} />}>
            <Route path="tickets" element={<TicketsPage />} />
            <Route path="tickets/:id" element={<TicketDetailPage />} />
          </Route>
          <Route element={<PermissionRoute need={access.solutions} />}>
            <Route path="solutions" element={<SolutionsPage />} />
            <Route path="solutions/:id" element={<SolutionPostDetailPage />} />
          </Route>
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />

          <Route element={<PermissionRoute need={access.computers} />}>
            <Route path="computers" element={<ComputersPage />} />
            <Route path="computers/:id" element={<ComputerDetailPage />} />
            <Route path="histories" element={<HistoriesPage />} />
          </Route>

          <Route element={<PermissionRoute need={access.stock} />}>
            <Route path="stock" element={<Navigate to="/stock/balances" replace />} />
            <Route path="stock/balances" element={<BalanceCategoriesPage />} />
            <Route path="stock/balances/category/:categoryId" element={<CategoryBalancesPage />} />
            <Route path="stock/balances/all" element={<BalancesPage />} />
            <Route path="stock/movements" element={<MovementsPage />} />
            <Route path="items" element={<ItemsPage />} />
            <Route path="categories" element={<CategoriesPage />} />
          </Route>
          {/* fornecedores e notas: o backend exige STOCK_MANAGE até no GET */}
          <Route element={<PermissionRoute need={access.stockWrite} />}>
            <Route path="stock/purchases" element={<PurchasesPage />} />
            <Route path="stock/purchases/:id" element={<PurchaseDetailPage />} />
            <Route path="stock/suppliers" element={<SuppliersPage />} />
          </Route>

          <Route element={<PermissionRoute need={access.network} />}>
            <Route path="network" element={<Navigate to="/network/devices" replace />} />
            <Route path="network/devices" element={<DevicesPage />} />
            <Route path="network/devices/:id" element={<DeviceDetailRoute />} />
            <Route path="network/topology" element={<TopologyPage />} />
            <Route path="network/switches" element={<LegacySwitchRedirect />} />
            <Route path="network/switches/:id" element={<LegacySwitchRedirect />} />
            <Route path="network/interfaces" element={<InterfacesPage />} />
          </Route>

          <Route element={<PermissionRoute need={access.facilities} />}>
            <Route path="facilities" element={<FacilitiesPage />} />
            <Route path="facilities/:id" element={<FacilityDetailPage />} />
            <Route path="departaments" element={<DepartamentsPage />} />
            <Route path="departaments/:id" element={<DepartamentDetailPage />} />
          </Route>

          <Route element={<PermissionRoute need={access.users} />}>
            <Route path="users" element={<UsersPage />} />
            <Route path="users/:id" element={<UserDetailPage />} />
          </Route>

          <Route element={<PermissionRoute need={access.roles} />}>
            <Route path="roles" element={<RolesPage />} />
            <Route path="roles/:id" element={<RolesPage />} />
          </Route>

          <Route element={<PermissionRoute need={access.specializations} />}>
            <Route path="specializations" element={<SpecializationsPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
