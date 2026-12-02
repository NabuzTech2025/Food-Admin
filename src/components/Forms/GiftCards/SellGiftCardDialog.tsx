import { useState } from "react";
import { Copy, Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useGiftCardDeals, useSellGiftCard } from "@/hooks/useGiftCards";
import type { GiftCardSale } from "@/api/giftCards";
import { offerErrorMessage, toHundredths } from "@/utils/offers";
import {
  dealTitle,
  formatEuros,
  isEmail,
  MAX_AMOUNT_MINOR,
  MIN_AMOUNT_MINOR,
  printSalePdf,
  QUICK_AMOUNTS,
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

const emptyForm = {
  amount: "",
  buyerName: "",
  buyerEmail: "",
  recipientName: "",
  message: "",
};

function SoldResult({
  storeId,
  sale,
  onSellAnother,
  onClose,
}: {
  storeId: StoreId;
  sale: GiftCardSale;
  onSellAnother: () => void;
  onClose: () => void;
}) {
  const issued = sale.status === "issued" && sale.code;
  // With a deal the customer pays less than the Gutschein is worth.
  const cash = sale.price ?? sale.amount;
  return (
    <div className="space-y-4 text-center">
      <p className="text-sm font-medium text-neutral-700">
        Kassieren: {formatEuros(cash)}
      </p>
      <p className="text-xs text-neutral-500">Take this in cash.</p>
      {issued ? (
        <>
          <div className="rounded-lg border border-dashed border-primary bg-primary/5 px-4 py-5">
            <p className="text-xs uppercase tracking-wide text-neutral-500">
              Gutschein code
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tracking-wider">
              {sale.code}
            </p>
            <p className="mt-1 text-sm text-neutral-600">
              {formatEuros(sale.amount)}
            </p>
          </div>
          {sale.buyer_email && (
            <p className="text-xs text-neutral-500">
              The Gutschein was emailed to {sale.buyer_email}.
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => printSalePdf(storeId, sale)}>
              <Printer size={16} /> Print PDF
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                navigator.clipboard
                  .writeText(sale.code!)
                  .then(() => toast.success("Code copied"))
                  .catch(() => toast.error("Could not copy the code"))
              }
            >
              <Copy size={16} /> Copy code
            </Button>
          </div>
        </>
      ) : (
        <p className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          Being created… The voucher server is briefly unavailable. The
          Gutschein is created automatically within a minute — find it in the
          Sales tab, then print it there.
        </p>
      )}
      <div className="flex justify-center gap-2 pt-2">
        <Button variant="outline" onClick={onSellAnother}>
          Sell another
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}

export default function SellGiftCardDialog({
  storeId,
  onClose,
}: {
  storeId: StoreId;
  onClose: () => void;
}) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [sold, setSold] = useState<GiftCardSale | null>(null);
  const [mode, setMode] = useState<"amount" | "deal">("amount");
  const [dealId, setDealId] = useState("");
  const { mutate: sell, isPending } = useSellGiftCard(storeId);
  const { data: deals = [] } = useGiftCardDeals(storeId);
  // Only deals that can be bought right now.
  const sellable = deals.filter(
    (d) => d.status === "active" && (d.left == null || d.left > 0),
  );
  const chosenDeal = sellable.find((d) => String(d.deal_id) === dealId);

  const set = (key: keyof typeof emptyForm, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPending) return;
    const cents = toHundredths(form.amount);
    if (mode === "deal") {
      if (!chosenDeal) return setError("Choose a deal.");
    } else if (
      cents == null ||
      cents < MIN_AMOUNT_MINOR ||
      cents > MAX_AMOUNT_MINOR
    )
      return setError("Enter an amount from €5 to €500 (at most 2 decimals).");
    const email = form.buyerEmail.trim();
    if (email && !isEmail(email))
      return setError("The email address is not valid.");
    if (form.recipientName.trim().length > 100)
      return setError("Recipient name can have at most 100 characters.");
    if (form.message.trim().length > 300)
      return setError("Message can have at most 300 characters.");

    setError("");
    sell(
      {
        // Amount or deal, never both.
        ...(mode === "deal"
          ? { deal_id: chosenDeal!.deal_id }
          : { amount: cents! / 100 }),
        ...(form.buyerName.trim() && { buyer_name: form.buyerName.trim() }),
        ...(email && { buyer_email: email }),
        ...(form.recipientName.trim() && {
          recipient_name: form.recipientName.trim(),
        }),
        ...(form.message.trim() && { message: form.message.trim() }),
      },
      {
        onSuccess: (sale) => {
          setSold(sale);
          toast.success(`Gutschein sold — ${formatEuros(sale.amount)}`);
        },
        onError: (err) =>
          setError(offerErrorMessage(err, "Failed to sell the Gutschein")),
      },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogTitle>Sell a Gutschein</DialogTitle>
        {sold ? (
          <SoldResult
            storeId={storeId}
            sale={sold}
            onClose={onClose}
            onSellAnother={() => {
              setSold(null);
              setForm(emptyForm);
            }}
          />
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="flex gap-2">
              {(["amount", "deal"] as const).map((value) => (
                <Button
                  key={value}
                  type="button"
                  size="sm"
                  variant={mode === value ? "default" : "outline"}
                  onClick={() => {
                    setMode(value);
                    setError("");
                  }}
                >
                  {value === "amount" ? "Amount" : "Angebot"}
                </Button>
              ))}
            </div>
            {mode === "deal" ? (
              <Field
                label="Deal"
                hint={
                  chosenDeal
                    ? `Kassieren: ${formatEuros(chosenDeal.price)} for a ${formatEuros(chosenDeal.value)} Gutschein.`
                    : sellable.length
                      ? "Paid in cash at the counter."
                      : "No deal can be sold right now. Create one in the Deals tab."
                }
              >
                <select
                  className="w-full h-9 px-3 text-sm rounded-md border border-input bg-white outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  value={dealId}
                  onChange={(e) => setDealId(e.target.value)}
                >
                  <option value="">Choose a deal…</option>
                  {sellable.map((d) => (
                    <option key={d.deal_id} value={d.deal_id}>
                      {dealTitle(d)} — pay {formatEuros(d.price)}, get{" "}
                      {formatEuros(d.value)}
                      {d.left != null ? ` (${d.left} left)` : ""}
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <Field
                label="Amount (€)"
                hint="€5 – €500. Paid in cash at the counter."
              >
                <div className="flex gap-2">
                  {QUICK_AMOUNTS.map((value) => (
                    <Button
                      key={value}
                      type="button"
                      variant={
                        toHundredths(form.amount) === value * 100
                          ? "default"
                          : "outline"
                      }
                      onClick={() => set("amount", String(value))}
                    >
                      €{value}
                    </Button>
                  ))}
                  <Input
                    inputMode="decimal"
                    placeholder="Other amount"
                    value={form.amount}
                    onChange={(e) => set("amount", e.target.value)}
                  />
                </div>
              </Field>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Buyer name (optional)">
                <Input
                  value={form.buyerName}
                  onChange={(e) => set("buyerName", e.target.value)}
                />
              </Field>
              <Field
                label="Buyer email (optional)"
                hint="The PDF is emailed here."
              >
                <Input
                  type="email"
                  value={form.buyerEmail}
                  onChange={(e) => set("buyerEmail", e.target.value)}
                />
              </Field>
            </div>
            <Field label="Recipient name (optional)" hint="Printed on the PDF.">
              <Input
                maxLength={100}
                value={form.recipientName}
                onChange={(e) => set("recipientName", e.target.value)}
              />
            </Field>
            <Field
              label="Message (optional)"
              hint={`Printed on the PDF. ${form.message.length}/300`}
            >
              <Textarea
                rows={3}
                maxLength={300}
                value={form.message}
                onChange={(e) => set("message", e.target.value)}
              />
            </Field>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 size={16} className="animate-spin" />}
                {mode === "deal" && chosenDeal
                  ? `Sell for ${formatEuros(chosenDeal.price)} cash`
                  : "Sell for cash"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
