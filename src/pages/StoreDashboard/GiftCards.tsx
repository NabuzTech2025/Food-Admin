// Gutscheine (gift cards) — owner screens. Guide sections 9–12.
import { useState } from "react";
import { useParams } from "react-router-dom";
import {
  Gift,
  Loader2,
  Mail,
  Pencil,
  Plus,
  Printer,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import SellGiftCardDialog from "@/components/Forms/GiftCards/SellGiftCardDialog";
import GiftCardDetailDialog from "@/components/Forms/GiftCards/GiftCardDetailDialog";
import DealDialog from "@/components/Forms/GiftCards/DealDialog";
import { useAdminStore } from "@/context/store/useAdminStore";
import { Switch } from "@/components/ui/switch";
import {
  useGiftCardDeals,
  useGiftCardList,
  useGiftCardSales,
  useGiftCardSellStatus,
  useLookupGiftCard,
  useResendGiftCardSale,
  useSetGiftCardSellStatus,
} from "@/hooks/useGiftCards";
import type {
  GiftCardDeal,
  GiftCardSale,
  GiftCardSaleStatus,
  GiftCardStatus,
  GiftCardTotals,
} from "@/api/giftCards";
import { formatEuro, offerErrorMessage } from "@/utils/offers";
import {
  CARD_STATUS,
  DEAL_STATUS,
  dealTitle,
  formatBerlinTime,
  formatEuros,
  formatUnixDate,
  formatWhen,
  isEmail,
  printSalePdf,
  SALE_STATUS,
  SOURCE_LABELS,
} from "@/utils/giftCards";

const ADMIN_ROLE = 1;
const OWNER_ROLE = 2; // multi-store owners (5) are read only
const PAGE_SIZE = 100;

type View = "cards" | "sales" | "deals";

const SELECT_CLS =
  "h-9 rounded-md border border-input bg-background px-3 text-sm";

function Pager({
  offset,
  count,
  onChange,
}: {
  offset: number;
  count: number;
  onChange: (offset: number) => void;
}) {
  if (offset === 0 && count < PAGE_SIZE) return null;
  return (
    <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-border text-sm text-neutral-500">
      <span>
        {offset + 1}–{offset + count}
      </span>
      <Button
        size="sm"
        variant="outline"
        disabled={offset === 0}
        onClick={() => onChange(Math.max(0, offset - PAGE_SIZE))}
      >
        <ChevronLeft size={14} />
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={count < PAGE_SIZE}
        onClick={() => onChange(offset + PAGE_SIZE)}
      >
        <ChevronRight size={14} />
      </Button>
    </div>
  );
}

function Totals({ totals }: { totals: GiftCardTotals | undefined }) {
  const tiles = [
    {
      label: "Verkauft (Wert)",
      hint: `${totals?.sold_count ?? 0} Gutscheine sold, at face value`,
      value: totals?.sold_minor,
    },
    {
      label: "Eingenommen",
      hint: "Money actually taken (less than the value after deals)",
      value: totals?.paid_minor,
    },
    {
      label: "Offenes Guthaben",
      hint: "Still owed to customers",
      value: totals?.open_balance_minor,
    },
    {
      label: "Eingelöst",
      hint: "Spent on orders",
      value: totals?.redeemed_minor,
    },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {tiles.map((t) => (
        <div
          key={t.label}
          className="bg-white rounded-xl border border-border shadow-sm px-5 py-4"
        >
          <p className="text-xs text-neutral-500">{t.label}</p>
          <p className="text-2xl font-bold text-neutral-800">
            {t.value == null ? "—" : formatEuro(t.value)}
          </p>
          <p className="text-xs text-neutral-400">{t.hint}</p>
        </div>
      ))}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-neutral-400 text-sm">
      <Gift size={24} className="opacity-20" />
      {text}
    </div>
  );
}

function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div className="text-center py-10 space-y-2">
      <p className="text-sm text-destructive">
        {offerErrorMessage(error, "Failed to load")}
      </p>
      <Button size="sm" variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

function CardList({
  storeId,
  onOpen,
}: {
  storeId: string;
  onOpen: (cardId: string) => void;
}) {
  const [status, setStatus] = useState<GiftCardStatus | "">("");
  const [offset, setOffset] = useState(0);
  const [code, setCode] = useState("");
  const { data, error, isLoading, refetch } = useGiftCardList(
    storeId,
    status || undefined,
    PAGE_SIZE,
    offset,
  );
  const { mutate: lookup, isPending: looking } = useLookupGiftCard(storeId);
  const cards = data?.gift_cards ?? [];

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    lookup(code.trim(), {
      onSuccess: (card) => {
        setCode("");
        onOpen(card.id);
      },
      onError: (err) =>
        toast.error(offerErrorMessage(err, "Gutschein not found")),
    });
  };

  return (
    <>
      <Totals totals={data?.totals} />
      <div className="bg-white rounded-xl border border-border shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-4 sm:px-5 py-4 border-b border-border">
          <form onSubmit={search} className="flex gap-2 sm:max-w-sm w-full">
            <Input
              placeholder="Search by code, e.g. GS-7K4M-…"
              value={code}
              autoComplete="off"
              onChange={(e) => setCode(e.target.value)}
            />
            <Button
              type="submit"
              variant="outline"
              disabled={looking || !code.trim()}
            >
              {looking ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Search size={16} />
              )}
            </Button>
          </form>
          <select
            aria-label="Filter by status"
            className={SELECT_CLS}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as GiftCardStatus | "");
              setOffset(0);
            }}
          >
            <option value="">All Gutscheine</option>
            <option value="active">Active</option>
            <option value="empty">Used up</option>
            <option value="expired">Expired</option>
            <option value="voided">Voided</option>
          </select>
        </div>

        {isLoading ? (
          <Loader2 className="animate-spin text-primary mx-auto my-10" />
        ) : error ? (
          <LoadError error={error} onRetry={refetch} />
        ) : cards.length === 0 ? (
          <Empty text="No Gutscheine found." />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Code</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Bought</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead className="text-right">Usable now</TableHead>
                  <TableHead>Valid until</TableHead>
                  <TableHead>Sold</TableHead>
                  <TableHead>Recipient</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cards.map((card) => (
                  <TableRow
                    key={card.id}
                    className="cursor-pointer"
                    onClick={() => onOpen(card.id)}
                  >
                    <TableCell className="font-mono font-semibold">
                      {card.code}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={CARD_STATUS[card.status]?.className}
                      >
                        {CARD_STATUS[card.status]?.label ?? card.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {formatEuro(card.initial_minor)}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatEuro(card.balance_minor)}
                    </TableCell>
                    <TableCell className="text-right text-neutral-500">
                      {formatEuro(card.available_minor)}
                    </TableCell>
                    <TableCell>{formatUnixDate(card.expires_at)}</TableCell>
                    <TableCell className="text-neutral-500">
                      {SOURCE_LABELS[card.source] ?? card.source}
                      <span className="block text-xs">
                        {formatWhen(card.created_at)}
                      </span>
                    </TableCell>
                    <TableCell className="text-neutral-500">
                      {card.recipient_name || "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <Pager offset={offset} count={cards.length} onChange={setOffset} />
      </div>
    </>
  );
}

function DealStatusText({ deal }: { deal: GiftCardDeal }) {
  const status = DEAL_STATUS[deal.status];
  return (
    <>
      <Badge variant="outline" className={status?.className}>
        {status?.label ?? deal.status}
      </Badge>
      {deal.status === "scheduled" && (
        <span className="block text-xs text-neutral-500">
          Starts {formatBerlinTime(deal.starts_at)}
        </span>
      )}
    </>
  );
}

function DealList({
  storeId,
  canEdit,
}: {
  storeId: string;
  canEdit: boolean;
}) {
  // undefined = closed, null = new deal
  const [editing, setEditing] = useState<GiftCardDeal | null | undefined>();
  const {
    data: deals = [],
    error,
    isLoading,
    refetch,
  } = useGiftCardDeals(storeId);

  return (
    <div className="bg-white rounded-xl border border-border shadow-sm">
      <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-border">
        <p className="text-xs text-neutral-500">
          Discounted Gutscheine, e.g. pay €40, get a €50 Gutschein. Deals are
          never deleted, only stopped.
        </p>
        {canEdit && (
          <Button className="shrink-0" onClick={() => setEditing(null)}>
            <Plus size={16} /> New deal
          </Button>
        )}
      </div>

      {isLoading ? (
        <Loader2 className="animate-spin text-primary mx-auto my-10" />
      ) : error ? (
        <LoadError error={error} onRetry={refetch} />
      ) : deals.length === 0 ? (
        <Empty text="No deals yet." />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Deal</TableHead>
                <TableHead className="text-right">Customer pays</TableHead>
                <TableHead className="text-right">Gutschein worth</TableHead>
                <TableHead>Runs</TableHead>
                <TableHead className="text-right">Sold</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {deals.map((deal) => (
                <TableRow key={deal.deal_id}>
                  <TableCell className="font-semibold text-neutral-800">
                    {dealTitle(deal)}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatEuros(deal.price)}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatEuros(deal.value)}
                  </TableCell>
                  <TableCell className="text-xs text-neutral-500">
                    {deal.starts_at || deal.ends_at ? (
                      <>
                        {deal.starts_at && (
                          <div>From {formatBerlinTime(deal.starts_at)}</div>
                        )}
                        {deal.ends_at && (
                          <div>Until {formatBerlinTime(deal.ends_at)}</div>
                        )}
                      </>
                    ) : (
                      "No limit"
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {deal.sold}
                    {deal.max_sold != null && ` / ${deal.max_sold}`}
                    <span className="block text-xs text-neutral-500">
                      {deal.pending > 0 && `${deal.pending} open · `}
                      {deal.left == null ? "unlimited" : `${deal.left} left`}
                    </span>
                  </TableCell>
                  <TableCell>
                    <DealStatusText deal={deal} />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end">
                      {canEdit && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditing(deal)}
                        >
                          <Pencil size={13} /> Edit
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {editing !== undefined && (
        <DealDialog
          storeId={storeId}
          deal={editing ?? undefined}
          onClose={() => setEditing(undefined)}
        />
      )}
    </div>
  );
}

function ResendDialog({
  storeId,
  sale,
  onClose,
}: {
  storeId: string;
  sale: GiftCardSale;
  onClose: () => void;
}) {
  const [email, setEmail] = useState(sale.buyer_email ?? "");
  const [error, setError] = useState("");
  const { mutate: resend, isPending } = useResendGiftCardSale(storeId);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const address = email.trim();
    if (!address && !sale.buyer_email)
      return setError("Enter an email address.");
    if (address && !isEmail(address))
      return setError("The email address is not valid.");
    setError("");
    resend(
      {
        saleId: sale.sale_id,
        // Only send it when it differs — otherwise the stored address is used.
        email: address && address !== sale.buyer_email ? address : undefined,
      },
      {
        onSuccess: () => {
          toast.success(`Gutschein sent to ${address || sale.buyer_email}`);
          onClose();
        },
        onError: (err) =>
          setError(offerErrorMessage(err, "The email could not be sent.")),
      },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle>Email {sale.code} again</DialogTitle>
        <form onSubmit={submit} noValidate className="space-y-3">
          <label className="block space-y-1 text-sm font-medium">
            <span>Email address</span>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 size={16} className="animate-spin" />}
              Send
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SalesList({
  storeId,
  canEdit,
  onOpen,
}: {
  storeId: string;
  canEdit: boolean;
  onOpen: (cardId: string) => void;
}) {
  const [status, setStatus] = useState<GiftCardSaleStatus | "">("");
  const [offset, setOffset] = useState(0);
  const [resending, setResending] = useState<GiftCardSale | null>(null);
  const {
    data: sales = [],
    error,
    isLoading,
    refetch,
  } = useGiftCardSales(storeId, status || undefined, PAGE_SIZE, offset);

  return (
    <div className="bg-white rounded-xl border border-border shadow-sm">
      <div className="flex items-center justify-end px-4 sm:px-5 py-4 border-b border-border">
        <select
          aria-label="Filter by status"
          className={SELECT_CLS}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as GiftCardSaleStatus | "");
            setOffset(0);
          }}
        >
          <option value="">All sales</option>
          <option value="issued">Issued</option>
          <option value="paid">Being created</option>
          <option value="pending">Not paid yet</option>
          <option value="failed">Failed</option>
          <option value="abandoned">Abandoned</option>
        </select>
      </div>

      {isLoading ? (
        <Loader2 className="animate-spin text-primary mx-auto my-10" />
      ) : error ? (
        <LoadError error={error} onRetry={refetch} />
      ) : sales.length === 0 ? (
        <Empty text="No sales found." />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Sale</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Paid with</TableHead>
                <TableHead>Buyer</TableHead>
                <TableHead>Recipient</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sales.map((sale) => {
                const issued = sale.status === "issued" && !!sale.code;
                return (
                  <TableRow key={sale.sale_id}>
                    <TableCell className="text-neutral-500">
                      #{sale.sale_id}
                      <span className="block text-xs">
                        {formatWhen(sale.issued_at ?? sale.created_at)}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono font-semibold">
                      {sale.code && sale.gift_card_id ? (
                        <button
                          type="button"
                          className="hover:underline text-primary"
                          onClick={() => onOpen(sale.gift_card_id!)}
                        >
                          {sale.code}
                        </button>
                      ) : (
                        (sale.code ?? "—")
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={SALE_STATUS[sale.status]?.className}
                      >
                        {SALE_STATUS[sale.status]?.label ?? sale.status}
                      </Badge>
                      {sale.last_error && (
                        <span className="block text-xs text-destructive whitespace-normal max-w-48">
                          {sale.last_error}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatEuros(sale.amount)}
                      {sale.price != null && sale.price !== sale.amount && (
                        <span className="block text-xs font-normal text-neutral-500">
                          paid {formatEuros(sale.price)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="capitalize text-neutral-600">
                      {sale.payment_method}
                      <span className="block text-xs normal-case text-neutral-400">
                        {SOURCE_LABELS[sale.source] ?? sale.source}
                      </span>
                    </TableCell>
                    <TableCell className="text-neutral-600">
                      {sale.buyer_name || "—"}
                      {sale.buyer_email && (
                        <span className="block text-xs text-neutral-400">
                          {sale.buyer_email}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-neutral-600">
                      {sale.recipient_name || "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!issued}
                          onClick={() => printSalePdf(storeId, sale)}
                        >
                          <Printer size={13} /> PDF
                        </Button>
                        {canEdit && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!issued}
                            onClick={() => setResending(sale)}
                          >
                            <Mail size={13} /> Resend
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      <Pager offset={offset} count={sales.length} onChange={setOffset} />

      {resending && (
        <ResendDialog
          storeId={storeId}
          sale={resending}
          onClose={() => setResending(null)}
        />
      )}
    </div>
  );
}

/** `view` comes from the route: one sidebar entry per view. */
function GiftCardsPage({ view = "cards" }: { view?: View }) {
  const params = useParams();
  const { store_id, role_id } = useAdminStore();
  // The route wins: the global store_id lags one render behind in StoreLayout.
  const storeId = String(params.storeId ?? store_id ?? "");
  const role = Number(role_id);
  const canEdit = role === ADMIN_ROLE || role === OWNER_ROLE;

  const [selling, setSelling] = useState(false);
  const [openCard, setOpenCard] = useState<string | null>(null);
  const { data: sellStatus } = useGiftCardSellStatus(storeId);
  const { mutate: setSellStatus, isPending: switching } =
    useSetGiftCardSellStatus(storeId);
  // Selling needs the Gutschein switch AND the voucher switch. Already-sold
  // Gutscheine keep working (pay, lookup, adjust, void, PDF) either way.
  const sellsGiftCards = sellStatus?.selling ?? false;

  const toggleSelling = (enabled: boolean) =>
    setSellStatus(enabled, {
      onSuccess: () =>
        toast.success(
          enabled ? "Gutscheine verkaufen: an" : "Gutscheine verkaufen: aus",
        ),
      onError: (err) =>
        toast.error(offerErrorMessage(err, "Failed to change the switch")),
    });

  return (
    <div key={storeId} className="space-y-4">
      <div className="bg-white rounded-xl border border-border shadow-sm px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-neutral-800">Gutscheine</p>
          <p className="text-xs text-neutral-500">
            Prepaid money, €5–€500, valid 3 years (to 31 Dec), only at this
            restaurant.
          </p>
          {sellStatus?.enabled && !sellStatus.vouchers_on && (
            <p className="text-xs text-amber-700">
              Bitte zuerst Rabatte/Gutscheine (Voucher) aktivieren
            </p>
          )}
          {sellStatus && !sellsGiftCards && (
            <p className="text-xs text-neutral-500">
              No new Gutscheine can be sold right now. Sold ones keep working.
            </p>
          )}
        </div>
        <div className="flex items-center gap-4">
          {sellStatus && (
            <label className="flex items-center gap-2 text-sm text-neutral-700">
              Gutscheine verkaufen
              <Switch
                checked={sellStatus.enabled}
                disabled={!canEdit || switching}
                onCheckedChange={toggleSelling}
              />
            </label>
          )}
          {canEdit && sellsGiftCards && view !== "cards" && (
            <Button onClick={() => setSelling(true)}>
              <Plus size={16} /> Sell Gutschein Directly
            </Button>
          )}
        </div>
      </div>

      {view === "cards" ? (
        <CardList storeId={storeId} onOpen={setOpenCard} />
      ) : view === "deals" ? (
        <DealList storeId={storeId} canEdit={canEdit} />
      ) : (
        <SalesList storeId={storeId} canEdit={canEdit} onOpen={setOpenCard} />
      )}

      {selling && (
        <SellGiftCardDialog storeId={storeId} onClose={() => setSelling(false)} />
      )}
      {openCard && (
        <GiftCardDetailDialog
          storeId={storeId}
          cardId={openCard}
          canEdit={canEdit}
          onClose={() => setOpenCard(null)}
        />
      )}
    </div>
  );
}

export default GiftCardsPage;
