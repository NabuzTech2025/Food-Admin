// src/pages/StoreDashboard/CustomerDetail.tsx
import { useState, useMemo, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Phone,
  Mail,
  Calendar,
  ShoppingBag,
  UserCheck,
  Users,
  Loader2,
  Clock,
  Hash,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAdminStore } from "@/context/store/useAdminStore";
import { useInfiniteCustomers } from "@/hooks/useCustomer";
import type { CustomerOrder } from "@/api/customer";
import { getOrderDetail } from "@/api/customer";
import type { Order } from "@/api/order";
import { OrderDetailModal } from "./Orders/OrderDetailModal";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatDate = (dateStr: string | null) => {
  if (!dateStr) return "N/A";
  try {
    return new Date(dateStr).toLocaleString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
};

const formatDateShort = (dateStr: string | null) => {
  if (!dateStr) return "N/A";
  try {
    return new Date(dateStr).toLocaleDateString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
};

// ─── Main Component ───────────────────────────────────────────────────────────

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { store_id } = useAdminStore();

  const [selectedOrder, setSelectedOrder] = useState<CustomerOrder | null>(
    null,
  );
  const [orderDetail, setOrderDetail] = useState<Order | null>(null);
  const [orderDetailLoading, setOrderDetailLoading] = useState(false);

  // ── Fetch all customers and find the one we need ──
  const { data, isLoading } = useInfiniteCustomers({
    store_id: store_id ?? "",
    limit: 100,
  });

  const customers = useMemo(() => {
    return data?.pages.flatMap((page) => page.customers) ?? [];
  }, [data]);

  const customer = useMemo(() => {
    return customers.find((c) => String(c.id) === id) ?? null;
  }, [customers, id]);

  // ── Orders from customer data with local pagination ──
  const ORDERS_PER_PAGE = 10;
  const [visibleCount, setVisibleCount] = useState(ORDERS_PER_PAGE);

  const allOrders = customer?.orders ?? [];
  const visibleOrders = allOrders.slice(0, visibleCount);
  const hasMoreOrders = visibleCount < allOrders.length;

  const handleOrderScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const target = e.currentTarget;
      if (target.scrollHeight - target.scrollTop <= target.clientHeight + 100) {
        if (hasMoreOrders) {
          setVisibleCount((prev) =>
            Math.min(prev + ORDERS_PER_PAGE, allOrders.length),
          );
        }
      }
    },
    [hasMoreOrders, allOrders.length],
  );

  // ── Handle order click ──
  const handleOrderClick = async (order: CustomerOrder) => {
    setSelectedOrder(order);
    setOrderDetail(null);
    setOrderDetailLoading(true);
    try {
      const detail = await getOrderDetail(order.order_id);
      setOrderDetail(detail);
    } catch (err) {
      console.error("Failed to fetch order detail:", err);
    } finally {
      setOrderDetailLoading(false);
    }
  };

  // ── Loading state ──
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-3">
        <Loader2 className="animate-spin text-primary" size={36} />
        <p className="text-sm text-neutral-500">Loading customer details...</p>
      </div>
    );
  }

  // ── Customer not found ──
  if (!customer) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
        <Users size={48} className="text-neutral-300" />
        <p className="text-lg font-semibold text-neutral-600">
          Customer not found
        </p>
        <Button
          variant="outline"
          onClick={() => navigate("/customer")}
          className="cursor-pointer"
        >
          <ArrowLeft size={16} className="mr-2" />
          Back to Customers
        </Button>
      </div>
    );
  }

  const isRegistered = customer.customer_type === "registered";

  return (
    <div className="space-y-4">
      {/* ── Back Button ── */}
      <Button
        variant="ghost"
        onClick={() => navigate("/customer")}
        className="text-neutral-600 hover:text-primary cursor-pointer -ml-2"
      >
        <ArrowLeft size={18} className="mr-2" />
        Back to Customers
      </Button>

      {/* ── Customer Detail Card ── */}
      <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
        {/* Top Gradient Bar */}
        <div
          className={`h-1.5 ${
            isRegistered
              ? "bg-gradient-to-r from-primary to-orange-400"
              : "bg-gradient-to-r from-neutral-300 to-neutral-400"
          }`}
        />

        <div className="p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row items-start gap-5">
            {/* Avatar */}
            <div
              className={`w-16 h-16 rounded-full flex items-center justify-center font-bold text-2xl flex-shrink-0 ${
                isRegistered
                  ? "bg-primary text-white"
                  : "bg-neutral-200 text-neutral-600"
              }`}
            >
              {customer.customer_name?.charAt(0).toUpperCase() || "U"}
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-3 mb-2">
                <h1 className="text-xl font-bold text-neutral-800">
                  {customer.customer_name || "Unknown Customer"}
                </h1>
                <Badge
                  variant="outline"
                  className={
                    isRegistered
                      ? "border-primary/30 text-primary bg-primary/10"
                      : "border-neutral-200 text-neutral-600 bg-neutral-100/50"
                  }
                >
                  {isRegistered ? (
                    <UserCheck size={12} className="mr-1" />
                  ) : (
                    <Users size={12} className="mr-1" />
                  )}
                  {customer.customer_type}
                </Badge>
                {customer.user_id && (
                  <span className="text-xs font-mono text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded">
                    UID: {customer.user_id}
                  </span>
                )}
              </div>

              {/* Contact Info */}
              <div className="flex flex-wrap gap-x-6 gap-y-2 mt-3">
                <div className="flex items-center gap-2 text-sm text-neutral-700">
                  <Phone size={15} className="text-neutral-400" />
                  {customer.phone || "No phone"}
                </div>
                {customer.email && (
                  <div className="flex items-center gap-2 text-sm text-neutral-700">
                    <Mail size={15} className="text-neutral-400" />
                    {customer.email}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
            <div className="bg-orange-50 border border-orange-100 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-orange-600">
                {customer.total_orders}
              </p>
              <p className="text-xs text-orange-500 flex items-center justify-center gap-1 mt-1">
                <ShoppingBag size={11} />
                Total Orders
              </p>
            </div>
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-center">
              <p className="text-sm font-bold text-blue-700 truncate">
                {formatDateShort(customer.first_order_date)}
              </p>
              <p className="text-xs text-blue-500 flex items-center justify-center gap-1 mt-1">
                <Calendar size={11} />
                First Order
              </p>
            </div>
            <div className="bg-green-50 border border-green-100 rounded-xl p-3 text-center">
              <p className="text-sm font-bold text-green-700 truncate">
                {formatDateShort(customer.last_order_date)}
              </p>
              <p className="text-xs text-green-500 flex items-center justify-center gap-1 mt-1">
                <Calendar size={11} />
                Last Order
              </p>
            </div>
            <div className="bg-purple-50 border border-purple-100 rounded-xl p-3 text-center">
              <p className="text-sm font-bold text-purple-700 truncate">
                {formatDateShort(customer.created_at)}
              </p>
              <p className="text-xs text-purple-500 flex items-center justify-center gap-1 mt-1">
                <Clock size={11} />
                Created
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Orders Section ── */}
      <div className="bg-white rounded-xl border border-border shadow-sm flex flex-col h-[calc(100vh-340px-var(--switcher-h,0px))] sm:h-[calc(100vh-300px-var(--switcher-h,0px))]">
        {/* Orders Header */}
        <div className="flex-shrink-0 flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <ShoppingBag size={20} className="text-primary" />
            <h2 className="text-base font-bold text-neutral-800">Orders</h2>
            <span className="text-sm text-neutral-500">
              ({allOrders.length})
            </span>
          </div>
        </div>

        {/* Orders List - Scrollable */}
        <div className="flex-1 overflow-y-auto" onScroll={handleOrderScroll}>
          {allOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-neutral-400">
              <ShoppingBag size={40} className="mb-3 opacity-20" />
              <p className="text-sm font-medium text-neutral-500">
                No orders found
              </p>
              <p className="text-xs text-neutral-400 mt-1">
                This customer hasn't placed any orders yet.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {visibleOrders.map((order) => (
                <div
                  key={order.order_id}
                  onClick={() => handleOrderClick(order)}
                  className="flex items-center justify-between px-5 py-3.5 hover:bg-primary/5 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-4">
                    {/* Order Number Badge */}
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 group-hover:bg-primary/20 transition-colors">
                      <Hash size={16} className="text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-neutral-800">
                        Order #{order.order_number}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-neutral-500 mt-0.5">
                        <Calendar size={11} />
                        {formatDate(order.order_date)}
                      </div>
                    </div>
                  </div>
                  <ChevronRight
                    size={18}
                    className="text-neutral-400 group-hover:text-primary transition-colors"
                  />
                </div>
              ))}

              {/* Loading more indicator */}
              {hasMoreOrders && (
                <div className="flex justify-center py-4">
                  <div className="flex items-center gap-2 text-sm text-neutral-500">
                    <Loader2 size={16} className="animate-spin text-primary" />
                    Scroll for more orders...
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Orders Footer */}
        <div className="flex-shrink-0 flex items-center px-5 py-3 border-t border-border bg-neutral-50/50 rounded-b-xl">
          <p className="text-sm text-neutral-500">
            Showing{" "}
            <strong className="text-neutral-800">
              {Math.min(visibleCount, allOrders.length)}
            </strong>{" "}
            of <strong className="text-neutral-800">{allOrders.length}</strong>{" "}
            orders
          </p>
        </div>
      </div>

      {/* ── Order Detail Modal ── */}
      <OrderDetailModal
        order={orderDetail}
        open={!!selectedOrder}
        isLoading={orderDetailLoading}
        onClose={() => {
          setSelectedOrder(null);
          setOrderDetail(null);
        }}
      />
    </div>
  );
}
