import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  adjustGiftCard,
  createGiftCardDeal,
  getGiftCard,
  getGiftCardDeals,
  updateGiftCardDeal,
  type DealPayload,
  getGiftCardSales,
  getGiftCardSellStatus,
  getGiftCards,
  setGiftCardSellStatus,
  lookupGiftCard,
  resendGiftCardSale,
  sellGiftCard,
  voidGiftCard,
  type GiftCardSaleStatus,
  type GiftCardStatus,
  type SellPayload,
} from "@/api/giftCards";

type StoreId = number | string | null | undefined;

const KEY = "gift-cards";

/** The Gutschein switch, plus whether selling is really possible now. */
export const useGiftCardSellStatus = (storeId: StoreId) =>
  useQuery({
    queryKey: [KEY, String(storeId), "status"],
    queryFn: () => getGiftCardSellStatus(storeId!),
    enabled: !!storeId,
    staleTime: 30 * 1000,
    retry: false,
  });

export const useSetGiftCardSellStatus = (storeId: StoreId) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (enabled: boolean) => setGiftCardSellStatus(storeId!, enabled),
    onSuccess: (data) =>
      queryClient.setQueryData([KEY, String(storeId), "status"], data),
  });
};

export const useGiftCardList = (
  storeId: StoreId,
  status: GiftCardStatus | undefined,
  limit: number,
  offset: number,
) =>
  useQuery({
    queryKey: [KEY, String(storeId), "list", status ?? "all", limit, offset],
    queryFn: () => getGiftCards(storeId!, { status, limit, offset }),
    enabled: !!storeId,
    staleTime: 0,
    retry: false,
    placeholderData: keepPreviousData,
  });

/** All deals, newest first. Counts change with every sale, so always fresh. */
export const useGiftCardDeals = (storeId: StoreId) =>
  useQuery({
    queryKey: [KEY, String(storeId), "deals"],
    queryFn: () => getGiftCardDeals(storeId!),
    enabled: !!storeId,
    staleTime: 0,
    retry: false,
  });

export const useGiftCardSales = (
  storeId: StoreId,
  status: GiftCardSaleStatus | undefined,
  limit: number,
  offset: number,
) =>
  useQuery({
    queryKey: [KEY, String(storeId), "sales", status ?? "all", limit, offset],
    queryFn: () => getGiftCardSales(storeId!, { status, limit, offset }),
    enabled: !!storeId,
    staleTime: 0,
    retry: false,
    placeholderData: keepPreviousData,
    // A sale in "paid" is being created by the voucher server — check again.
    refetchInterval: (query) =>
      query.state.data?.some((s) => s.status === "paid") ? 15_000 : false,
  });

/** One card with its history. Always fresh: balances change with orders. */
export const useGiftCard = (storeId: StoreId, cardId: string | null) =>
  useQuery({
    queryKey: [KEY, String(storeId), "detail", cardId],
    queryFn: () => getGiftCard(storeId!, cardId!),
    enabled: !!storeId && !!cardId,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });

// Mutations refresh on failure too: a 409 means our copy is out of date.
const useInvalidateGiftCards = (storeId: StoreId) => {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({ queryKey: [KEY, String(storeId)] });
};

export const useLookupGiftCard = (storeId: StoreId) =>
  useMutation({
    mutationFn: (code: string) => lookupGiftCard(storeId!, code),
  });

export const useSellGiftCard = (storeId: StoreId) => {
  const invalidate = useInvalidateGiftCards(storeId);
  return useMutation({
    mutationFn: (payload: SellPayload) => sellGiftCard(storeId!, payload),
    onSettled: invalidate,
  });
};

export const useSaveGiftCardDeal = (storeId: StoreId) => {
  const invalidate = useInvalidateGiftCards(storeId);
  return useMutation({
    mutationFn: ({
      dealId,
      payload,
    }: {
      dealId?: number;
      payload: DealPayload;
    }) =>
      dealId
        ? updateGiftCardDeal(storeId!, dealId, payload)
        : createGiftCardDeal(storeId!, payload),
    onSettled: invalidate,
  });
};

export const useResendGiftCardSale = (storeId: StoreId) =>
  useMutation({
    mutationFn: ({ saleId, email }: { saleId: number; email?: string }) =>
      resendGiftCardSale(storeId!, saleId, email),
  });

export const useAdjustGiftCard = (storeId: StoreId, cardId: string) => {
  const invalidate = useInvalidateGiftCards(storeId);
  return useMutation({
    mutationFn: ({
      body,
      idempotencyKey,
    }: {
      body: { amount_minor: number; reason: string };
      idempotencyKey: string;
    }) => adjustGiftCard(storeId!, cardId, body, idempotencyKey),
    onSettled: invalidate,
  });
};

export const useVoidGiftCard = (storeId: StoreId, cardId: string) => {
  const invalidate = useInvalidateGiftCards(storeId);
  return useMutation({
    mutationFn: ({
      reason,
      idempotencyKey,
    }: {
      reason: string;
      idempotencyKey: string;
    }) => voidGiftCard(storeId!, cardId, { reason }, idempotencyKey),
    onSettled: invalidate,
  });
};
