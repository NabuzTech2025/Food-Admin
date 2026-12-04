import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useAdjustGiftCard,
  useGiftCard,
  useVoidGiftCard,
} from "@/hooks/useGiftCards";
import type { GiftCardDetail } from "@/api/giftCards";
import {
  createKeyKeeper,
  formatEuro,
  offerErrorMessage,
  toHundredths,
} from "@/utils/offers";
import {
  CARD_STATUS,
  formatSignedCents,
  formatUnixDate,
  formatWhen,
  LEDGER_LABELS,
  orderIdFromRef,
  SOURCE_LABELS,
} from "@/utils/giftCards";

type StoreId = number | string;

const REASON_MIN = 3;
const REASON_MAX = 200;

const reasonError = (reason: string) =>
  reason.trim().length < REASON_MIN || reason.trim().length > REASON_MAX
    ? `Reason must be ${REASON_MIN}–${REASON_MAX} characters.`
    : "";

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="text-sm font-semibold text-neutral-800">{value}</p>
    </div>
  );
}

function Correction({
  storeId,
  card,
}: {
  storeId: StoreId;
  card: GiftCardDetail;
}) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  // The change waiting for the owner's confirmation, in cents (+ add, − remove).
  const [pending, setPending] = useState<number | null>(null);
  // One key per action; a retry of the same body reuses it.
  const keys = useRef(createKeyKeeper());
  const { mutate: adjust, isPending } = useAdjustGiftCard(storeId, card.id);

  /** Checks the form for one direction, then asks for confirmation. */
  const ask = (sign: 1 | -1) => {
    if (isPending) return;
    const euros = toHundredths(amount);
    if (euros == null || euros === 0)
      return setError("Enter an amount above 0, e.g. 5 or 12,50.");
    const cents = sign * euros;
    if (card.balance_minor + cents < 0)
      return setError("The balance cannot go below €0.00.");
    if (cents < 0 && card.balance_minor + cents < card.reserved_minor)
      return setError(
        `An open order has reserved ${formatEuro(card.reserved_minor)} — the balance cannot go below that.`,
      );
    const problem = reasonError(reason);
    if (problem) return setError(problem);

    setError("");
    setPending(cents);
  };

  const submit = () => {
    if (pending == null) return;
    const cents = pending;
    setPending(null);
    const body = { amount_minor: cents, reason: reason.trim() };
    adjust(
      { body, idempotencyKey: keys.current.keyFor(body) },
      {
        onSuccess: () => {
          keys.current.reset();
          setAmount("");
          setReason("");
          toast.success(`Corrected by ${formatSignedCents(cents)}`);
        },
        onError: (err) =>
          setError(offerErrorMessage(err, "Failed to save the correction")),
      },
    );
  };

  return (
    <form
      onSubmit={(e) => e.preventDefault()}
      noValidate
      className="rounded-lg border border-border p-4 space-y-3"
    >
      <h3 className="text-sm font-semibold">Correction</h3>
      <div className="grid gap-3 sm:grid-cols-[140px_1fr_auto] sm:items-end">
        <label className="block space-y-1 text-sm font-medium">
          <span>Amount (€)</span>
          <Input
            inputMode="decimal"
            placeholder="5 or 12,50"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <label className="block space-y-1 text-sm font-medium">
          <span>Reason</span>
          <Input
            maxLength={REASON_MAX}
            placeholder="e.g. Tippfehler beim Verkauf"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <div className="flex gap-2">
          <Button type="button" disabled={isPending} onClick={() => ask(1)}>
            {isPending && <Loader2 size={16} className="animate-spin" />}
            Add balance
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => ask(-1)}
          >
            Remove balance
          </Button>
        </div>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}

      <AlertDialog
        open={pending != null}
        onOpenChange={(open) => !open && setPending(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pending != null && pending < 0
                ? `Remove ${formatEuro(-pending)}`
                : `Add ${formatEuro(pending ?? 0)}`}{" "}
              on {card.code}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              The balance changes from {formatEuro(card.balance_minor)} to{" "}
              {formatEuro(card.balance_minor + (pending ?? 0))}. Reason: “
              {reason.trim()}”. This is recorded in the history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={submit}>Confirm</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}

function VoidCard({
  storeId,
  card,
}: {
  storeId: StoreId;
  card: GiftCardDetail;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const keys = useRef(createKeyKeeper());
  const { mutate: voidCard, isPending } = useVoidGiftCard(storeId, card.id);

  const ask = () => {
    const problem = reasonError(reason);
    if (problem) return setError(problem);
    setError("");
    setConfirming(true);
  };

  const confirm = () => {
    const body = { reason: reason.trim() };
    voidCard(
      { ...body, idempotencyKey: keys.current.keyFor(body) },
      {
        onSuccess: () => {
          keys.current.reset();
          toast.success(`Gutschein ${card.code} voided`);
        },
        onError: (err) =>
          setError(offerErrorMessage(err, "Failed to void the Gutschein")),
      },
    );
    setConfirming(false);
  };

  return (
    <div className="rounded-lg border border-red-200 p-4 space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-red-700">Void</h3>
        <p className="text-xs text-neutral-500">
          Ends the Gutschein for good (balance becomes €0.00). Refund the
          buyer's money yourself — Stripe, PayPal or cash — as today.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          maxLength={REASON_MAX}
          placeholder="Reason, e.g. Kauf storniert, Geld erstattet"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <Button variant="destructive" disabled={isPending} onClick={ask}>
          {isPending && <Loader2 size={16} className="animate-spin" />}
          Void
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Wirklich? Void {card.code}?</AlertDialogTitle>
            <AlertDialogDescription>
              This cannot be undone. The remaining{" "}
              {formatEuro(card.balance_minor)} can no longer be used.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirm}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Void Gutschein
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function GiftCardDetailDialog({
  storeId,
  cardId,
  canEdit,
  onClose,
}: {
  storeId: StoreId;
  cardId: string;
  canEdit: boolean;
  onClose: () => void;
}) {
  const { data: card, error, isLoading, refetch } = useGiftCard(
    storeId,
    cardId,
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogTitle>Gutschein {card?.code ?? ""}</DialogTitle>
        {isLoading ? (
          <Loader2 className="animate-spin text-primary mx-auto my-10" />
        ) : !card ? (
          <div className="text-center py-10 space-y-2">
            <p className="text-sm text-destructive">
              {offerErrorMessage(error, "Failed to load the Gutschein")}
            </p>
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Fact
                label="Status"
                value={
                  <Badge
                    variant="outline"
                    className={CARD_STATUS[card.status]?.className}
                  >
                    {CARD_STATUS[card.status]?.label ?? card.status}
                  </Badge>
                }
              />
              <Fact label="Worth when sold" value={formatEuro(card.initial_minor)} />
              {card.paid_minor != null &&
                card.paid_minor !== card.initial_minor && (
                  <Fact
                    label="Buyer paid (deal)"
                    value={formatEuro(card.paid_minor)}
                  />
                )}
              <Fact label="Balance" value={formatEuro(card.balance_minor)} />
              <Fact
                label="Usable now"
                value={formatEuro(card.available_minor)}
              />
              <Fact
                label="Reserved by open orders"
                value={formatEuro(card.reserved_minor)}
              />
              <Fact label="Valid until" value={formatUnixDate(card.expires_at)} />
              <Fact
                label="Sold"
                value={SOURCE_LABELS[card.source] ?? card.source}
              />
              <Fact label="Recipient" value={card.recipient_name || "—"} />
            </div>
            {card.message && (
              <p className="rounded-md bg-muted/50 px-3 py-2 text-sm italic text-neutral-600">
                “{card.message}”
              </p>
            )}

            <div>
              <h3 className="mb-2 text-sm font-semibold">History</h3>
              <div className="overflow-x-auto rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead>What</TableHead>
                      <TableHead>Order</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Balance after</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {card.ledger.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="text-center text-neutral-400"
                        >
                          No entries.
                        </TableCell>
                      </TableRow>
                    ) : (
                      card.ledger.map((entry, i) => {
                        const orderId = orderIdFromRef(entry.order_ref);
                        return (
                          <TableRow key={i}>
                            <TableCell>
                              {LEDGER_LABELS[entry.type] ?? entry.type}
                              {entry.created_at != null && (
                                <span className="block text-xs text-neutral-400">
                                  {formatWhen(entry.created_at)}
                                </span>
                              )}
                            </TableCell>
                            <TableCell>
                              {orderId ? `Order #${orderId}` : "—"}
                            </TableCell>
                            <TableCell className="whitespace-normal text-neutral-600">
                              {entry.reason
                                ? (SOURCE_LABELS[entry.reason] ?? entry.reason)
                                : "—"}
                              {entry.actor && (
                                <span className="block text-xs text-neutral-400">
                                  by {entry.actor}
                                </span>
                              )}
                            </TableCell>
                            <TableCell
                              className={`text-right font-medium ${
                                entry.amount_minor < 0
                                  ? "text-red-600"
                                  : "text-green-700"
                              }`}
                            >
                              {formatSignedCents(entry.amount_minor)}
                            </TableCell>
                            <TableCell className="text-right">
                              {formatEuro(entry.balance_after_minor)}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>

            {canEdit && card.status !== "voided" && (
              <>
                <Correction storeId={storeId} card={card} />
                <VoidCard storeId={storeId} card={card} />
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
