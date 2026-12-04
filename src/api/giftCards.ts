// Gutscheine (gift cards) — voucher server, proxied by the Magskr backend.
// See Gutschein_Frontend_Guide.pdf, sections 9–12.
// Money: sell requests and sale responses are in euros; cards, totals,
// history and corrections are in cents (*_minor).
import axiosInstance from "@/api/axiosConfig";

type StoreId = number | string;

export type GiftCardStatus = "active" | "empty" | "expired" | "voided";
export type GiftCardSaleStatus =
  | "pending"
  | "paid"
  | "issued"
  | "failed"
  | "abandoned";
export type GiftCardSource = "online" | "in_store";
export type LedgerType = "issue" | "redeem" | "refund" | "adjust" | "void";

export interface GiftCard {
  id: string;
  code: string;
  status: GiftCardStatus;
  source: GiftCardSource;
  initial_minor: number;
  paid_minor?: number; // what the buyer paid
  balance_minor: number;
  reserved_minor: number;
  available_minor: number;
  expires_at: number; // Unix seconds
  recipient_name: string | null;
  message: string | null;
  created_at: number; // Unix seconds
}

export interface GiftCardTotals {
  sold_count: number;
  sold_minor: number; // value of all Gutscheine sold
  paid_minor?: number; // money actually taken; the gap is the deal discount
  open_balance_minor: number;
  redeemed_minor: number;
}

export interface GiftCardList {
  totals: GiftCardTotals;
  gift_cards: GiftCard[];
}

export interface LedgerEntry {
  type: LedgerType;
  amount_minor: number;
  balance_after_minor: number;
  order_ref: string | null; // "order-78360"
  reason: string | null;
  actor?: string | null; // "user-12", set by the server
  created_at?: number | string | null;
}

export type GiftCardDetail = GiftCard & { ledger: LedgerEntry[] };

export interface GiftCardSale {
  sale_id: number;
  status: GiftCardSaleStatus;
  amount: number; // euros, the Gutschein value
  price?: number; // euros charged; equals amount without a deal
  deal_id?: number | null; // null = normal sale
  code: string | null;
  source: GiftCardSource;
  payment_method: string;
  buyer_name: string | null;
  buyer_email: string | null;
  recipient_name: string | null;
  message: string | null;
  gift_card_id: string | null;
  last_error: string | null;
  created_at: string | null; // ISO, Berlin time
  paid_at: string | null;
  issued_at: string | null;
}

/** Send `amount` or `deal_id`, never both. */
export type SellPayload = (
  | { amount: number; deal_id?: never } // euros, 5–500
  | { deal_id: number; amount?: never }
) & {
  buyer_name?: string;
  buyer_email?: string;
  recipient_name?: string;
  message?: string;
};

export type DealStatus = "active" | "scheduled" | "ended" | "sold_out" | "off";

export interface GiftCardDeal {
  deal_id: number;
  label: string | null;
  price: number; // euros the customer pays
  value: number; // euros the Gutschein is worth
  starts_at: string | null; // Berlin time, no zone
  ends_at: string | null;
  max_sold: number | null; // null = unlimited
  left: number | null;
  sold: number; // paid
  pending: number; // online payments still open
  status: DealStatus;
  is_active: boolean;
  created_at: string;
}

/** Create and edit use the same body: edits replace every field. */
export interface DealPayload {
  price: number;
  value: number;
  label: string | null;
  starts_at: string | null;
  ends_at: string | null;
  max_sold: number | null;
  is_active: boolean;
}

/** Gutscheine sell only when `selling`: this switch AND the voucher switch. */
export interface GiftCardSellStatus {
  store_id: number;
  enabled: boolean; // the Gutschein switch; new stores start off
  vouchers_on: boolean; // the voucher switch (offers/store/{id}/status)
  selling: boolean; // enabled && vouchers_on
}

const base = (storeId: StoreId) => `giftcards/store/${storeId}`;

const idempotencyHeader = (key: string) => ({
  headers: { "Idempotency-Key": key },
});

export const getGiftCardSellStatus = async (
  storeId: StoreId,
): Promise<GiftCardSellStatus> =>
  (await axiosInstance.get(`${base(storeId)}/status`)).data;

export const setGiftCardSellStatus = async (
  storeId: StoreId,
  enabled: boolean,
): Promise<GiftCardSellStatus> =>
  (await axiosInstance.put(`${base(storeId)}/status`, { enabled })).data;

export const getGiftCards = async (
  storeId: StoreId,
  params: { status?: GiftCardStatus; limit: number; offset: number },
): Promise<GiftCardList> =>
  (await axiosInstance.get(base(storeId), { params })).data;

export const lookupGiftCard = async (
  storeId: StoreId,
  code: string,
): Promise<GiftCard> =>
  (await axiosInstance.post(`${base(storeId)}/lookup`, { code })).data;

export const getGiftCard = async (
  storeId: StoreId,
  cardId: string,
): Promise<GiftCardDetail> =>
  (await axiosInstance.get(`${base(storeId)}/${cardId}`)).data;

export const sellGiftCard = async (
  storeId: StoreId,
  payload: SellPayload,
): Promise<GiftCardSale> =>
  (await axiosInstance.post(`${base(storeId)}/sell`, payload)).data;

export const getGiftCardDeals = async (
  storeId: StoreId,
): Promise<GiftCardDeal[]> =>
  (await axiosInstance.get(`${base(storeId)}/deals`)).data?.deals ?? [];

export const createGiftCardDeal = async (
  storeId: StoreId,
  payload: DealPayload,
): Promise<GiftCardDeal> =>
  (await axiosInstance.post(`${base(storeId)}/deals`, payload)).data;

export const updateGiftCardDeal = async (
  storeId: StoreId,
  dealId: number,
  payload: DealPayload,
): Promise<GiftCardDeal> =>
  (await axiosInstance.put(`${base(storeId)}/deals/${dealId}`, payload)).data;

export const getGiftCardSales = async (
  storeId: StoreId,
  params: { status?: GiftCardSaleStatus; limit: number; offset: number },
): Promise<GiftCardSale[]> =>
  (await axiosInstance.get(`${base(storeId)}/sales`, { params })).data
    ?.sales ?? [];

export const getGiftCardSalePdf = async (
  storeId: StoreId,
  saleId: number,
): Promise<Blob> =>
  (
    await axiosInstance.get(`${base(storeId)}/sales/${saleId}/pdf`, {
      responseType: "blob",
    })
  ).data;

export const resendGiftCardSale = async (
  storeId: StoreId,
  saleId: number,
  email?: string,
): Promise<{ sent: boolean }> =>
  (
    await axiosInstance.post(
      `${base(storeId)}/sales/${saleId}/resend`,
      email ? { email } : {},
    )
  ).data;

export const adjustGiftCard = async (
  storeId: StoreId,
  cardId: string,
  body: { amount_minor: number; reason: string },
  idempotencyKey: string,
): Promise<GiftCardDetail> =>
  (
    await axiosInstance.post(
      `${base(storeId)}/${cardId}/adjust`,
      body,
      idempotencyHeader(idempotencyKey),
    )
  ).data;

export const voidGiftCard = async (
  storeId: StoreId,
  cardId: string,
  body: { reason: string },
  idempotencyKey: string,
): Promise<GiftCardDetail> =>
  (
    await axiosInstance.post(
      `${base(storeId)}/${cardId}/void`,
      body,
      idempotencyHeader(idempotencyKey),
    )
  ).data;
