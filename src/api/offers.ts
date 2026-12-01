// Offers & Codes (voucher server, proxied by the Magskr backend).
// Money: offer settings are in cents; percentages / buy-X-get-Y are in basis points.
import axiosInstance from "@/api/axiosConfig";

export type OfferTrigger = "auto" | "code";
export type OfferBenefit =
  | "percent"
  | "fixed_off"
  | "fixed_price"
  | "free_delivery"
  | "buy_x_get_y";
export type OfferAppliesTo = "item" | "cart" | "delivery";
export type OfferStatus = "active" | "paused" | "archived";
export type OfferOrderType = "delivery" | "collection" | "dine_in";
export type TargetType = "category" | "product" | "variant";
export type TargetRole = "buy" | "get";
export type DateMode = "include" | "exclude";

export interface OfferTarget {
  type: TargetType;
  id: number;
  exclude?: boolean;
  role?: TargetRole;
}

export interface OfferSchedule {
  day: number; // 0 = Monday … 6 = Sunday
  start: string; // "HH:MM", restaurant time
  end: string;
}

export interface OfferDate {
  date: string; // YYYY-MM-DD
  mode: DateMode;
  start?: string | null;
  end?: string | null;
}

export interface OfferPayload {
  name: string;
  label: string | null;
  description: string | null; // customer-facing text, never ""
  trigger: OfferTrigger;
  benefit: OfferBenefit;
  value: number;
  applies_to: OfferAppliesTo;
  min_spend_minor: number;
  max_discount_minor: number | null;
  priority: number;
  combinable: boolean;
  order_types: OfferOrderType[] | null;
  starts_at: string | null; // ISO with time zone
  ends_at: string | null;
  max_uses_total: number | null;
  max_uses_per_customer: number | null;
  buy_qty: number | null;
  get_qty: number | null;
  max_applications: number | null;
  targets: OfferTarget[];
  schedules: OfferSchedule[];
  dates: OfferDate[];
}

export interface Offer extends Omit<OfferPayload, "starts_at" | "ends_at"> {
  id: string;
  store_id: number;
  currency: string;
  status: OfferStatus;
  starts_at: number | null; // responses use Unix seconds
  ends_at: number | null;
  created_at: number;
  updated_at: number;
}

export interface OfferUsage {
  redeemed: number;
  held: number;
  codes: number;
}

export type OfferDetail = Offer & { usage: OfferUsage };

export interface VoucherStatus {
  store_id: number;
  service_configured: boolean;
  vouchers_enabled: boolean;
  synced: boolean;
  last_error: string | null;
}

export interface OfferCode {
  id: string;
  offer_id: string;
  code: string;
  kind: "shared" | "single" | "personal";
  customer_ref: string | null;
  max_uses: number | null;
  expires_at: number | null;
  is_active: boolean;
  created_at: number;
}

export interface OfferCodeEvent {
  action: string;
  at: number;
  hold_id: string | null;
  actor?: string | null;
}

export type OfferCodeDetail = OfferCode & { events: OfferCodeEvent[] };

export type CreateCodesPayload =
  | {
      mode: "shared";
      code?: string;
      max_uses: number | null;
      expires_at?: string;
    }
  | {
      mode: "bulk";
      count: number;
      max_uses_each: number;
      expires_at?: string;
    }
  | {
      mode: "personal";
      customer_refs: string[];
      max_uses_each: number;
      expires_at?: string;
    }
  | {
      mode: "import";
      codes: { code: string; max_uses?: number; customer_ref?: string }[];
    };

export type OfferAction = "pause" | "resume" | "archive";

type StoreId = number | string;

const base = (storeId: StoreId) => `offers/store/${storeId}`;

const idempotencyHeader = (key: string) => ({
  headers: { "Idempotency-Key": key },
});

export const getVoucherStatus = async (
  storeId: StoreId,
): Promise<VoucherStatus> =>
  (await axiosInstance.get(`${base(storeId)}/status`)).data;

export const setVoucherStatus = async (
  storeId: StoreId,
  enabled: boolean,
): Promise<VoucherStatus> =>
  (await axiosInstance.put(`${base(storeId)}/status`, { enabled })).data;

/** Without `status` the server returns everything except archived offers. */
export const getOffers = async (
  storeId: StoreId,
  status?: OfferStatus,
): Promise<Offer[]> =>
  (await axiosInstance.get(base(storeId), { params: { status } })).data
    ?.offers ?? [];

export const getOffer = async (
  storeId: StoreId,
  offerId: string,
): Promise<OfferDetail> =>
  (await axiosInstance.get(`${base(storeId)}/${offerId}`)).data;

export const createOffer = async (
  storeId: StoreId,
  payload: OfferPayload,
  idempotencyKey: string,
): Promise<Offer> =>
  (
    await axiosInstance.post(
      base(storeId),
      payload,
      idempotencyHeader(idempotencyKey),
    )
  ).data;

/** Full replacement — targets, schedules and dates must always be complete. */
export const updateOffer = async (
  storeId: StoreId,
  offerId: string,
  payload: OfferPayload,
): Promise<Offer> =>
  (await axiosInstance.put(`${base(storeId)}/${offerId}`, payload)).data;

export const changeOfferState = async (
  storeId: StoreId,
  offerId: string,
  action: OfferAction,
): Promise<Offer> =>
  (await axiosInstance.post(`${base(storeId)}/${offerId}/${action}`)).data;

export const getOfferCodes = async (
  storeId: StoreId,
  offerId: string,
  limit: number,
  offset: number,
): Promise<{ total: number; codes: OfferCode[] }> =>
  (
    await axiosInstance.get(`${base(storeId)}/${offerId}/codes`, {
      params: { limit, offset },
    })
  ).data;

export const createOfferCodes = async (
  storeId: StoreId,
  offerId: string,
  payload: CreateCodesPayload,
  idempotencyKey: string,
): Promise<{ codes: OfferCode[] }> =>
  (
    await axiosInstance.post(
      `${base(storeId)}/${offerId}/codes`,
      payload,
      idempotencyHeader(idempotencyKey),
    )
  ).data;

export const getOfferCode = async (
  storeId: StoreId,
  codeId: string,
): Promise<OfferCodeDetail> =>
  (await axiosInstance.get(`${base(storeId)}/codes/${codeId}`)).data;

export const revokeOfferCode = async (
  storeId: StoreId,
  codeId: string,
): Promise<OfferCode> =>
  (await axiosInstance.post(`${base(storeId)}/codes/${codeId}/revoke`)).data;
