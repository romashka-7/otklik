import {useAuthStore} from "@/entities/session/model/auth-store.ts";
import {Navigate, Outlet, useLocation} from "react-router";
import {ROUTES} from "@/shared/config";

export const ProtectedRoute = () => {
  const status = useAuthStore((state) => state.status)
  const location = useLocation()

  if (status === 'idle') return null

  if (status === 'unauthenticated') {
    return <Navigate to={ROUTES.LOGIN} replace state={{from: location}} />
  }

  return <Outlet />
}