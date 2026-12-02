import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useSaveGiftCardDeal } from "@/hooks/useGiftCards";
import type { GiftCardDeal } from "@/api/giftCards";
import { offerErrorMessage } from "@/utils/offers";
import {
  dealFormToPayload,
  dealToForm,
  emptyDealForm,
  type DealFormState,
} from "@/utils/giftCards";

type StoreId = number | string;

const Field = ({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) => (
  <label className="block space-y-1 text-sm font-medium">
    <span>{label}</span>
    {children}
    {hint && (
      <span className="block text-xs font-normal text-neutral-500">{hint}</span>
    )}
  </label>
);

/** Create (no `deal`) or edit. Mount only while open so state starts fresh. */
export default function DealDialog({
  storeId,
  deal,
  onClose,
}: {
  storeId: StoreId;
  deal?: GiftCardDeal;
  onClose: () => void;
}) {
  const [form, setForm] = useState<DealFormState>(() =>
    deal ? dealToForm(deal) : emptyDealForm(),
  );
  const [error, setError] = useState("");
  const { mutate: save, isPending } = useSaveGiftCardDeal(storeId);

  const set = <K extends keyof DealFormState>(
    key: K,
    value: DealFormState[K],
  ) => setForm((f) => ({ ...f, [key]: value }));

  // The server refuses a new price once anyone bought or started buying.
  const priceLocked = !!deal && deal.sold + deal.pending > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPending) return;
    const result = dealFormToPayload(form);
    if ("error" in result) return setError(result.error);
    setError("");
    save(
      { dealId: deal?.deal_id, payload: result.payload },
      {
        onSuccess: () => {
          toast.success(deal ? "Deal updated" : "Deal created");
          onClose();
        },
        onError: (err) =>
          setError(offerErrorMessage(err, "Failed to save the deal")),
      },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        className="sm:max-w-lg"
        // An accidental outside click must not throw away a half-filled deal.
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogTitle>{deal ? "Edit deal" : "New Gutschein deal"}</DialogTitle>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Customer pays (€)" hint="€5 – €500, below the value.">
              <Input
                inputMode="decimal"
                placeholder="40"
                value={form.price}
                disabled={priceLocked}
                onChange={(e) => set("price", e.target.value)}
              />
            </Field>
            <Field label="Gutschein worth (€)" hint="€5 – €500.">
              <Input
                inputMode="decimal"
                placeholder="50"
                value={form.value}
                disabled={priceLocked}
                onChange={(e) => set("value", e.target.value)}
              />
            </Field>
          </div>
          {priceLocked && (
            <p className="text-xs text-amber-700">
              Price and value can't change once someone bought or started
              buying this deal. Stop it and create a new one instead.
            </p>
          )}
          <Field label="Label (optional)" hint="Shown on the deal card.">
            <Input
              maxLength={60}
              placeholder="Weihnachts-Gutschein"
              value={form.label}
              onChange={(e) => set("label", e.target.value)}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Starts (optional)" hint="Restaurant time.">
              <Input
                type="datetime-local"
                value={form.startsAt}
                onChange={(e) => set("startsAt", e.target.value)}
              />
            </Field>
            <Field label="Ends (optional)" hint="Restaurant time.">
              <Input
                type="datetime-local"
                value={form.endsAt}
                onChange={(e) => set("endsAt", e.target.value)}
              />
            </Field>
          </div>
          <Field
            label="Maximum sold (empty = unlimited)"
            hint="Paid sales and open online payments both count."
          >
            <Input
              inputMode="numeric"
              value={form.maxSold}
              onChange={(e) => set("maxSold", e.target.value)}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={form.isActive}
              onCheckedChange={(v) => set("isActive", v)}
            />
            On sale (switch off to stop the deal)
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 size={16} className="animate-spin" />}
              {deal ? "Save changes" : "Create deal"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
