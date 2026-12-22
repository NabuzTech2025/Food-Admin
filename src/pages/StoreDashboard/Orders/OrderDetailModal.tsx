import { useState, type ReactNode } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  ArrowLeft,
  Banknote,
  CalendarDays,
  Check,
  CircleCheck,
  CircleX,
  Clock,
  CreditCard,
  Info,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Printer,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  StickyNote,
  Truck,
  Utensils,
  Wallet,
  Wifi,
} from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { printOrder, type Order, type OrderRisk } from "@/api/order";
import { currentCurrency } from "@/utils/helper/currency_type";
import { orderTotal } from "@/utils/orderTotal";

// ─── Maps ─────────────────────────────────────────────────────────
const ORDER_TYPES: Record<
  number,
  { label: string; timeLabel: string; icon: typeof Truck }
> = {
  1: { label: "Delivery", timeLabel: "Delivery Time", icon: Truck },
  2: { label: "Pickup", timeLabel: "Collection Time", icon: ShoppingBag },
  3: { label: "Dine-in", timeLabel: "Time", icon: Utensils },
};

const STATUSES: Record<
  number,
  { label: string; icon: typeof Clock; text: string; bar: string }
> = {
  1: {
    label: "Pending",
    icon: Clock,
    text: "text-amber-600",
    bar: "bg-amber-50 text-amber-700",
  },
  2: {
    label: "Accepted",
    icon: CircleCheck,
    text: "text-green-600",
    bar: "bg-green-100 text-green-700",
  },
  3: {
    label: "Declined",
    icon: CircleX,
    text: "text-red-600",
    bar: "bg-red-50 text-red-700",
  },
};

const GIFT_CARD_STATUS_NOTE: Record<string, string> = {
  held: "reserved",
  redeemed: "taken",
  released: "given back",
  refunded: "booked back",
  expired: "Gutschein: bitte prüfen",
  no_refund: "Gutschein: bitte prüfen",
};

// ─── Helpers ──────────────────────────────────────────────────────
const money = (value: number | null | undefined) => Number(value ?? 0).toFixed(2);

const withCurrency = (value: number | null) =>
  value == null ? "-" : `${currentCurrency.symbol} ${money(value)}`;

const formatDate = (value: string | null | undefined, pattern: string) => {
  const date = value ? new Date(value) : null;
  return date && !isNaN(date.getTime()) ? format(date, pattern) : "-";
};

const itemTotal = (item: Order["items"][number]) =>
  (Number(item.unit_price ?? 0) +
    (item.toppings?.reduce((sum, t) => sum + Number(t.price), 0) ?? 0)) *
  item.quantity;

const paymentMethodLabel = (method: string | null | undefined) =>
  method?.toLowerCase() === "gutschein"
    ? "Gutschein (fully paid)"
    : (method ?? "-");

const flagEmoji = (code: string | null | undefined) =>
  code && /^[a-z]{2}$/i.test(code)
    ? String.fromCodePoint(
        ...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)),
      )
    : "";

// ─── Building blocks ──────────────────────────────────────────────
const Card = ({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) => (
  <section className={`rounded-3xl bg-white p-4 shadow-sm md:p-5 ${className}`}>
    {children}
  </section>
);

const CardTitle = ({
  icon: Icon,
  children,
}: {
  icon: typeof Truck;
  children: ReactNode;
}) => (
  <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold text-slate-800">
    <Icon size={18} className="text-violet-500" />
    {children}
  </h3>
);

const Row = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
  <div className="flex items-start justify-between gap-4 text-sm">
    <span className="shrink-0 text-slate-500">{label}</span>
    <span className="text-right font-medium text-slate-800 [overflow-wrap:anywhere]">
      {children}
    </span>
  </div>
);

const TimeTile = ({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Truck;
  label: string;
  value: string | null | undefined;
}) => (
  <div className="rounded-2xl bg-white/15 p-3">
    <p className="flex items-center gap-1.5 text-xs text-white/85">
      <Icon size={13} /> {label}
    </p>
    <p className="text-xl font-semibold">{formatDate(value, "HH:mm")}</p>
    <p className="text-xs text-white/85">{formatDate(value, "dd.MM.yyyy")}</p>
  </div>
);

const ContactTile = ({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: typeof Truck;
  label: string;
  value: string | null | undefined;
  href: string | null;
}) => {
  const content = (
    <>
      <Icon size={18} className="text-violet-500" />
      <span className="text-xs font-semibold">{label}</span>
      <span className="w-full truncate text-xs text-slate-500" title={value ?? ""}>
        {value || "-"}
      </span>
    </>
  );
  const className =
    "flex min-w-0 flex-col items-center gap-0.5 rounded-2xl bg-violet-50 px-2 py-3 text-center text-slate-800";
  return href ? (
    <a
      href={href}
      className={`${className} transition-colors hover:bg-violet-100`}
    >
      {content}
    </a>
  ) : (
    <div className={className}>{content}</div>
  );
};

function RiskCard({ risk }: { risk: OrderRisk }) {
  const safe = risk.level === "green";
  const high = risk.level === "red";
  const tone = safe
    ? { border: "border-green-300", head: "bg-green-100 text-green-800", pill: "bg-green-700", text: "text-green-700" }
    : high
      ? { border: "border-red-300", head: "bg-red-100 text-red-800", pill: "bg-red-600", text: "text-red-700" }
      : { border: "border-amber-300", head: "bg-amber-100 text-amber-800", pill: "bg-amber-600", text: "text-amber-700" };
  const label = safe ? "No Risk" : high ? "High Risk" : "Check order";
  const Shield = safe ? ShieldCheck : ShieldAlert;
  const reasons = (risk.reasons ?? []).filter(
    (r): r is string => typeof r === "string",
  );
  const location = [risk.city, risk.country].filter(Boolean).join(", ");

  return (
    <section
      className={`order-6 overflow-hidden rounded-3xl border bg-white shadow-sm ${tone.border}`}
    >
      <div className={`space-y-3 p-4 ${tone.head}`}>
        <h3 className="flex items-center gap-2 text-base font-semibold">
          <Shield size={24} className="shrink-0" />
          IP Security & Fraud Protection
        </h3>
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-white">
          {safe ? (
            <span className="flex items-center gap-1 rounded-full bg-blue-600 px-3 py-1.5">
              <Check size={13} /> Verified order
            </span>
          ) : (
            <span />
          )}
          <span
            className={`flex items-center gap-1 rounded-full px-3 py-1.5 ${tone.pill}`}
          >
            <Shield size={13} /> {label}
          </span>
        </div>
      </div>
      <div className="divide-y divide-slate-100 px-4 [&>div]:py-3">
        <Row
          label={
            <span className="flex items-center gap-2">
              <MapPin size={16} /> Location
            </span>
          }
        >
          {location || "-"} {flagEmoji(risk.country_code)}
        </Row>
        <Row
          label={
            <span className="flex items-center gap-2">
              <Wifi size={16} /> IP address
            </span>
          }
        >
          {risk.ip_address || "-"}
        </Row>
        <Row
          label={
            <span className="flex items-center gap-2">
              <Shield size={16} /> Security status
            </span>
          }
        >
          <span className={`font-semibold ${tone.text}`}>
            {label}
            {safe && " – no anomalies"} ({risk.score}/100)
          </span>
          {reasons.map((reason) => (
            <span key={reason} className="block text-xs text-slate-500">
              {reason}
            </span>
          ))}
        </Row>
      </div>
      <p className="mx-4 mb-4 flex items-center gap-3 rounded-2xl bg-blue-50 p-3 text-xs text-slate-700">
        <Info size={18} className="shrink-0 text-blue-600" />
        This IP information helps verify the order and protect against abuse.
      </p>
    </section>
  );
}

function OrderDetailBody({ order }: { order: Order }) {
  const address = order.shipping_address ?? order.guest_shipping_json;
  const customerName =
    order.shipping_address?.customer_name ||
    order.guest_shipping_json?.customer_name ||
    order.user?.username ||
    "Guest";
  const phone = order.shipping_address?.phone || order.guest_shipping_json?.phone;
  const email = order.guest_shipping_json?.email || order.user?.username;

  const type = ORDER_TYPES[order.order_type];
  const TypeIcon = type?.icon ?? ShoppingBag;
  const status = STATUSES[order.approval_status] ?? STATUSES[1];
  const StatusIcon = status.icon;

  const items = order.items ?? [];
  const vatSummary = order.brutto_netto_summary ?? [];
  const total = orderTotal(order);
  const discount = Number(order.invoice?.discount_amount ?? 0);
  const deliveryFee = Number(order.invoice?.delivery_fee ?? 0);
  const gift = order.gift_card_payment;
  const method = order.payment?.payment_method;
  const isCash = method?.toLowerCase() === "cash";
  const MethodIcon = isCash ? Banknote : CreditCard;

  return (
    <>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4 [scrollbar-width:thin] md:px-6 md:pb-6">
        {/* Summary */}
        <section className="rounded-3xl bg-gradient-to-br from-violet-600 to-blue-500 p-4 text-white shadow-md">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 text-sm font-medium">
              <TypeIcon size={14} /> {type?.label ?? "Order"}
            </span>
            <span
              className={`flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold ${status.text}`}
            >
              <StatusIcon size={14} /> {status.label}
            </span>
          </div>
          {/* Stacked on phones, one row on desktop */}
          <div className="mt-3 md:mt-4 md:flex md:items-center md:gap-6">
            <div className="min-w-0 md:flex-1">
              <p className="text-3xl font-bold md:text-4xl">
                #{order.order_number}
              </p>
              <p className="text-sm text-white/85 [overflow-wrap:anywhere]">
                Invoice number: {order.invoice?.invoice_number || "-"}
              </p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 md:mt-0 md:w-80">
              <TimeTile
                icon={CalendarDays}
                label="Date"
                value={order.created_at}
              />
              <TimeTile
                icon={Clock}
                label={type?.timeLabel ?? "Time"}
                value={order.delivery_time}
              />
            </div>
            <div className="mt-4 flex items-end justify-between gap-3 border-t border-white/25 pt-3 md:mt-0 md:flex-col md:justify-center md:gap-2 md:border-l md:border-t-0 md:py-1 md:pl-6">
              <div className="md:text-right">
                <p className="text-sm text-white/85">Grand Total</p>
                <p className="whitespace-nowrap text-3xl font-bold">
                  {withCurrency(total)}
                </p>
              </div>
              {method && (
                <span className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold capitalize text-slate-800">
                  <MethodIcon size={15} className="text-green-600" /> {method}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Two columns on desktop. On phones the wrappers disappear and the
            order-* classes put the cards in reading order. */}
        <div className="flex flex-col gap-4 md:grid md:grid-cols-5 md:items-start">
          <div className="contents md:col-span-3 md:flex md:flex-col md:gap-4">
            {/* Note */}
            {order.note?.trim() && (
              <Card className="order-2">
                <CardTitle icon={StickyNote}>Note</CardTitle>
                <p className="whitespace-pre-line text-sm text-slate-600">
                  {order.note}
                </p>
              </Card>
            )}

            {/* Items */}
            <Card className="order-3">
              <CardTitle icon={Utensils}>
                Order
                <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs text-violet-600">
                  {items.length}
                </span>
              </CardTitle>
              <div className="space-y-3">
                {items.map((item) => (
                  <div key={item.id} className="flex gap-3">
                    <span className="flex h-9 min-w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 px-1 text-sm font-semibold text-violet-600">
                      {item.quantity}×
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-800">
                        {item.product_name}
                      </p>
                      {item.variant_name && (
                        <p className="text-sm text-slate-500">{item.variant_name}</p>
                      )}
                      {item.toppings?.map((t) => (
                        <p key={t.topping_id} className="text-sm text-slate-500">
                          + {t.name} [{money(t.price)}]
                        </p>
                      ))}
                      {item.note && (
                        <p className="text-sm italic text-slate-500">
                          Note: {item.note}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 font-medium text-slate-800">
                      {withCurrency(itemTotal(item))}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Totals */}
            <Card className="order-4">
              <div className="space-y-2">
                <Row label="Subtotal">
                  {money(items.reduce((sum, item) => sum + itemTotal(item), 0))}
                </Row>
                {discount > 0 && (
                  <Row label="Discount">
                    <span className="text-red-500">-{money(discount)}</span>
                  </Row>
                )}
                {deliveryFee > 0 && (
                  <Row label="Delivery Fee">+{money(deliveryFee)}</Row>
                )}
              </div>
              <div className="mt-3 flex justify-between gap-3 border-t border-slate-100 pt-3 text-xl font-bold text-green-600">
                <span>Grand Total</span>
                <span>{withCurrency(total)}</span>
              </div>
              {/* Gutschein part — the card/cash part is only the rest */}
              {gift && (
                <div className="mt-3 space-y-2">
                  <div className={gift.status === "released" ? "line-through" : ""}>
                    <Row
                      label={`Gutschein (…${gift.code_last4}) ${GIFT_CARD_STATUS_NOTE[gift.status] ?? gift.status}`}
                    >
                      <span className="text-red-500">-{money(gift.amount)}</span>
                    </Row>
                  </div>
                  {order.payment && method?.toLowerCase() !== "gutschein" && (
                    <Row label={isCash ? "Bar zu kassieren" : `Paid by ${method}`}>
                      {withCurrency(order.payment.amount)}
                    </Row>
                  )}
                </div>
              )}
            </Card>

            {/* Payment */}
            <Card className="order-5">
              <CardTitle icon={Wallet}>Payment Methods</CardTitle>
              <div className="space-y-2">
                <Row label="Invoice number">
                  {order.invoice?.invoice_number || "-"}
                </Row>
                <Row label="Payment method">
                  <span className="capitalize">{paymentMethodLabel(method)}</span>
                </Row>
                {order.payment?.paid_at && (
                  <Row label="Paid">
                    {formatDate(order.payment.paid_at, "dd-MM-yyyy HH:mm")}
                  </Row>
                )}
                {order.coupon_code && (
                  <Row label="Coupon applied">{order.coupon_code}</Row>
                )}
              </div>
              {vatSummary.length > 0 && (
                <table className="mt-4 w-full text-right text-sm text-slate-700">
                  <thead className="bg-slate-100 text-xs text-slate-500">
                    <tr>
                      <th className="rounded-l-xl p-2 text-left font-medium">
                        VAT Rate
                      </th>
                      <th className="p-2 font-medium">Gross</th>
                      <th className="p-2 font-medium">Net</th>
                      <th className="rounded-r-xl p-2 font-medium">VAT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vatSummary.map((row) => (
                      <tr key={row.tax_rate}>
                        <td className="p-2 text-left">{row.tax_rate} %</td>
                        <td className="p-2">{money(row.brutto)}</td>
                        <td className="p-2">{money(row.netto)}</td>
                        <td className="p-2">{money(row.tax_amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
          </div>

          <div className="contents md:col-span-2 md:flex md:flex-col md:gap-4">
            {/* Customer */}
            <Card className="order-1">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-violet-100 text-lg font-semibold text-violet-600">
                  {customerName.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">Customer</p>
                  <p className="text-lg font-semibold text-slate-800 [overflow-wrap:anywhere]">
                    {customerName}
                  </p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <ContactTile
                  icon={Phone}
                  label="Phone"
                  value={phone}
                  href={phone ? `tel:${phone}` : null}
                />
                <ContactTile
                  icon={Mail}
                  label="Email"
                  value={email}
                  href={email?.includes("@") ? `mailto:${email}` : null}
                />
              </div>
              {order.order_type === 1 && address?.line1 && (
                <p className="mt-3 flex items-start gap-2 text-sm text-slate-600">
                  <MapPin size={16} className="mt-0.5 shrink-0 text-violet-500" />
                  {[
                    address.line1,
                    [address.zip, address.city].filter(Boolean).join(" "),
                    address.country,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              )}
            </Card>

            {order.risk && <RiskCard risk={order.risk} />}
          </div>
        </div>
      </div>

      {/* Status bar — phones only, desktop shows it in the summary card */}
      <div className="shrink-0 rounded-t-3xl bg-white p-4 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] md:hidden">
        <div
          className={`flex items-center justify-center gap-2 rounded-2xl py-3 font-semibold ${status.bar}`}
        >
          <StatusIcon size={18} /> {status.label}
        </div>
      </div>
    </>
  );
}

// ─── Modal ────────────────────────────────────────────────────────
/** With no order yet, shows a spinner while loading and an error after. */
export function OrderDetailModal({
  order,
  open,
  onClose,
  isLoading = false,
}: {
  order: Order | null;
  open: boolean;
  onClose: () => void;
  isLoading?: boolean;
}) {
  const [printing, setPrinting] = useState(false);

  const handlePrint = async () => {
    if (!order) return;
    setPrinting(true);
    try {
      await printOrder({ order_id: order.id, store_id: order.store_id });
      toast.success("Order sent to printer");
    } catch {
      toast.error("Failed to print order");
    } finally {
      setPrinting(false);
    }
  };

  const headerButton =
    "flex h-10 w-10 cursor-pointer items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="flex max-h-[92vh] flex-col gap-0 overflow-hidden rounded-3xl bg-violet-50 p-0 sm:max-w-md md:max-w-[min(64rem,calc(100%-3rem))]"
      >
        <div className="flex shrink-0 items-center justify-between p-4 md:px-6">
          <DialogClose className={headerButton} aria-label="Close">
            <ArrowLeft size={18} />
          </DialogClose>
          <DialogTitle className="text-xl font-semibold text-slate-800">
            Order Details
          </DialogTitle>
          <button
            type="button"
            className={headerButton}
            onClick={handlePrint}
            disabled={!order || printing}
            aria-label="Print order"
            title="Print order"
          >
            {printing ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Printer size={18} />
            )}
          </button>
        </div>
        {order ? (
          <OrderDetailBody order={order} />
        ) : (
          <div className="flex justify-center px-4 py-16 text-sm text-slate-500">
            {isLoading ? (
              <Loader2 className="animate-spin text-violet-500" size={30} />
            ) : (
              "Failed to load order details."
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
