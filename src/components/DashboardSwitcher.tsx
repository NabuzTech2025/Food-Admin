import type { CSSProperties } from "react";
import { Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import { useAdminStore } from "@/context/store/useAdminStore";

const BAR_HEIGHT = "3.5rem";

/**
 * Wraps the dashboards of one store and pins a Main / Reservation / Bookings
 * switcher to the bottom. Shown to a super admin inside a store and to store
 * owners; hidden on the super admin's all-store pages.
 */
function DashboardSwitcher() {
  const { storeId } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { role_id, store_type } = useAdminStore();

  const isAdmin = Number(role_id) === 1;
  // Booking-only stores (store_type 2) have just the one dashboard.
  const show = storeId ? true : !isAdmin && Number(store_type) !== 2;

  const base = storeId ? `/super/stores/${storeId}` : "";
  const inReservation = pathname.includes("reservation-dashboard");
  const inBooking = pathname.includes("booking-admin");

  const tabs = [
    {
      name: "Main",
      to: storeId ? `${base}/orders` : "/dashboard",
      active: !inReservation && !inBooking,
    },
    {
      name: "Reservation",
      to: `${base}/reservation-dashboard/overview`,
      active: inReservation,
    },
    {
      name: "Bookings",
      to: `${base}/booking-admin/dashboard`,
      active: inBooking,
    },
  ];

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden"
      // Pages sized against 100vh subtract this so the bar doesn't cover them.
      style={{ "--switcher-h": show ? BAR_HEIGHT : "0px" } as CSSProperties}
    >
      <div className="flex-1 min-h-0">
        <Outlet />
      </div>
      {show && (
        <nav
          aria-label="Dashboards"
          style={{ height: BAR_HEIGHT }}
          className="shrink-0 grid grid-cols-3 items-center gap-3 sm:gap-16 px-3 sm:px-16 bg-component-bg border-t border-border"
        >
          {tabs.map((tab) => (
            <button
              key={tab.name}
              type="button"
              aria-current={tab.active ? "page" : undefined}
              onClick={() => navigate(tab.to)}
              className={`h-9 w-full max-w-48 justify-self-center rounded-md text-sm font-medium text-white cursor-pointer transition-colors ${
                tab.active ? "bg-primary" : "bg-neutral-900 hover:bg-neutral-700"
              }`}
            >
              {tab.name}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}

export default DashboardSwitcher;
