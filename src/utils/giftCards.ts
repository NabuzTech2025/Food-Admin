// Pure helpers for Gutscheine: amounts, dates, labels and the PDF download.
import { toast } from "sonner";
import {
  getGiftCardSalePdf,
  type DealPayload,
  type DealStatus,
  type GiftCardDeal,
  type GiftCardSale,
  type GiftCardSaleStatus,
  type GiftCardStatus,
  type LedgerType,
} from "@/api/giftCards";
import {
  offerErrorMessage,
  RESTAURANT_TZ,
  toHundredths,
} from "@/utils/offers";

export const MIN_AMOUNT_MINOR = 500; // €5.00
export const MAX_AMOUNT_MINOR = 50_000; // €500.00
export const QUICK_AMOUNTS = [25, 50, 100];

/** Euros (as the sale endpoints send them) -> "€30.00". */
export const formatEuros = (euros: number | null | undefined) =>
  euros == null ? "—" : `€${euros.toFixed(2)}`;

/** Cents with a sign, for history and corrections: +€5.00 / −€18.45. */
export const formatSignedCents = (cents: number) =>
  `${cents < 0 ? "−" : "+"}€${(Math.abs(cents) / 100).toFixed(2)}`;

/** "30", "30,5", "-5" -> cents; null when it is not a valid amount. */
export const toSignedCents = (input: string): number | null => {
  const text = input.trim();
  const negative = text.startsWith("-") || text.startsWith("−");
  const cents = toHundredths(negative ? text.slice(1) : text);
  return cents == null ? null : negative ? -cents : cents;
};

/** Unix seconds -> "31.12.2029" in restaurant time. */
export const formatUnixDate = (seconds: number | null | undefined) =>
  seconds == null
    ? "—"
    : new Date(seconds * 1000).toLocaleDateString("de-DE", {
        timeZone: RESTAURANT_TZ,
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });

/** ISO date-time or Unix seconds -> "01.12.2026, 14:05" in restaurant time. */
export const formatWhen = (value: string | number | null | undefined) => {
  if (value == null || value === "") return "—";
  const date =
    typeof value === "number" ? new Date(value * 1000) : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("de-DE", {
    timeZone: RESTAURANT_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const CARD_STATUS: Record<
  GiftCardStatus,
  { label: string; className: string }
> = {
  active: {
    label: "Active",
    className: "text-green-700 border-green-200 bg-green-50",
  },
  empty: {
    label: "Used up",
    className: "text-neutral-600 border-neutral-200 bg-neutral-50",
  },
  expired: {
    label: "Expired",
    className: "text-amber-700 border-amber-200 bg-amber-50",
  },
  voided: {
    label: "Voided",
    className: "text-red-700 border-red-200 bg-red-50",
  },
};

export const SALE_STATUS: Record<
  GiftCardSaleStatus,
  { label: string; className: string }
> = {
  pending: {
    label: "Not paid yet",
    className: "text-amber-700 border-amber-200 bg-amber-50",
  },
  paid: {
    label: "Being created…",
    className: "text-blue-700 border-blue-200 bg-blue-50",
  },
  issued: {
    label: "Issued",
    className: "text-green-700 border-green-200 bg-green-50",
  },
  failed: {
    label: "Failed",
    className: "text-red-700 border-red-200 bg-red-50",
  },
  abandoned: {
    label: "Abandoned",
    className: "text-neutral-500 border-neutral-200 bg-neutral-50",
  },
};

export const DEAL_STATUS: Record<
  DealStatus,
  { label: string; className: string }
> = {
  active: {
    label: "Running",
    className: "text-green-700 border-green-200 bg-green-50",
  },
  scheduled: {
    label: "Scheduled",
    className: "text-blue-700 border-blue-200 bg-blue-50",
  },
  ended: {
    label: "Ended",
    className: "text-neutral-500 border-neutral-200 bg-neutral-50",
  },
  sold_out: {
    label: "Sold out",
    className: "text-amber-700 border-amber-200 bg-amber-50",
  },
  off: {
    label: "Stopped",
    className: "text-red-700 border-red-200 bg-red-50",
  },
};

/** Zone-less Berlin time "2026-12-24T23:59:59" -> "24.12.2026, 23:59". */
export const formatBerlinTime = (iso: string | null) => {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}, ${m[4]}:${m[5]}` : "—";
};

/** "Weihnachts-Gutschein" or, without a label, "€50.00 Gutschein". */
export const dealTitle = (deal: GiftCardDeal) =>
  deal.label || `${formatEuros(deal.value)} Gutschein`;

// ─── Deal form ─────────────────────────────────────────────────────────

export interface DealFormState {
  price: string;
  value: string;
  label: string;
  startsAt: string; // datetime-local, Berlin time
  endsAt: string;
  maxSold: string;
  isActive: boolean;
}

export const emptyDealForm = (): DealFormState => ({
  price: "",
  value: "",
  label: "",
  startsAt: "",
  endsAt: "",
  maxSold: "",
  isActive: true,
});

/** "2026-12-24T23:59:59" (Berlin, no zone) -> datetime-local value. */
const toLocalInput = (iso: string | null) => (iso ? iso.slice(0, 16) : "");

/** datetime-local value -> the zone-less Berlin time the server expects. */
const toBerlinTime = (local: string) => (local ? `${local}:00` : null);

export const dealToForm = (deal: GiftCardDeal): DealFormState => ({
  price: String(deal.price),
  value: String(deal.value),
  label: deal.label ?? "",
  startsAt: toLocalInput(deal.starts_at),
  endsAt: toLocalInput(deal.ends_at),
  maxSold: deal.max_sold == null ? "" : String(deal.max_sold),
  isActive: deal.is_active,
});

/** Returns the request body, or the first problem to show the user. */
export const dealFormToPayload = (
  form: DealFormState,
): { payload: DealPayload } | { error: string } => {
  const fail = (error: string) => ({ error });

  const price = toHundredths(form.price);
  const value = toHundredths(form.value);
  const inRange = (cents: number | null) =>
    cents != null && cents >= MIN_AMOUNT_MINOR && cents <= MAX_AMOUNT_MINOR;
  if (!inRange(price) || !inRange(value))
    return fail("Price and value must each be from €5 to €500.");
  if (price! >= value!)
    return fail("The price must be lower than the Gutschein value.");

  const label = form.label.trim();
  if (label.length > 60) return fail("Label can have at most 60 characters.");

  // Same-length "YYYY-MM-DDTHH:mm" strings compare correctly as text.
  if (form.startsAt && form.endsAt && form.startsAt >= form.endsAt)
    return fail("The deal must start before it ends.");

  let maxSold: number | null = null;
  if (form.maxSold.trim()) {
    if (!/^\d+$/.test(form.maxSold.trim()) || Number(form.maxSold) < 1)
      return fail("Maximum sold must be a whole number above 0.");
    maxSold = Number(form.maxSold);
  }

  return {
    payload: {
      price: price! / 100,
      value: value! / 100,
      label: label || null,
      starts_at: toBerlinTime(form.startsAt),
      ends_at: toBerlinTime(form.endsAt),
      max_sold: maxSold,
      is_active: form.isActive,
    },
  };
};

export const LEDGER_LABELS: Record<LedgerType, string> = {
  issue: "Bought",
  redeem: "Spent on order",
  refund: "Order cancelled — booked back",
  adjust: "Correction",
  void: "Voided",
};

export const SOURCE_LABELS: Record<string, string> = {
  online: "Online",
  in_store: "In the restaurant",
};

/** "order-78360" -> 78360 */
export const orderIdFromRef = (ref: string | null) => {
  const match = ref?.match(/(\d+)$/);
  return match ? Number(match[1]) : null;
};

export const isEmail = (text: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());

/**
 * Opens a PDF blob in a new tab for printing. The tab is opened before the
 * download starts (still inside the click), so popup blockers allow it.
 */
export const openPdfInNewTab = async (
  load: () => Promise<Blob>,
  filename: string,
) => {
  const tab = window.open("", "_blank");
  try {
    const blob = await load();
    const url = URL.createObjectURL(
      blob.type ? blob : new Blob([blob], { type: "application/pdf" }),
    );
    if (tab) {
      tab.location.href = url;
    } else {
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (err) {
    tab?.close();
    throw err;
  }
};

/** Owner PDF of a sale, opened for printing; errors become a toast. */
export const printSalePdf = (storeId: number | string, sale: GiftCardSale) =>
  openPdfInNewTab(
    () => getGiftCardSalePdf(storeId, sale.sale_id),
    `Gutschein-${sale.code ?? sale.sale_id}.pdf`,
  ).catch(async (err) =>
    toast.error(
      offerErrorMessage(await readBlobError(err), "Could not load the PDF"),
    ),
  );

/** A blob error body (from responseType "blob") turned back into JSON. */
export const readBlobError = async (error: unknown) => {
  const response = (error as { response?: { data?: unknown } })?.response;
  if (response?.data instanceof Blob) {
    try {
      response.data = JSON.parse(await response.data.text());
    } catch {
      // not JSON — leave it
    }
  }
  return error;
};
