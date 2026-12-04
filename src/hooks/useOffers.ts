import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  changeOfferState,
  createOffer,
  createOfferCodes,
  getOffer,
  getOfferCode,
  getOfferCodes,
  getOffers,
  getVoucherStatus,
  revokeOfferCode,
  setVoucherStatus,
  updateOffer,
  type CreateCodesPayload,
  type OfferAction,
  type OfferPayload,
  type OfferStatus,
} from "@/api/offers";

type StoreId = number | string | null | undefined;

const OFFERS_KEY = "offers";
const STATUS_KEY = "voucher-status";

export const useVoucherStatus = (storeId: StoreId) =>
  useQuery({
    queryKey: [STATUS_KEY, String(storeId)],
    queryFn: () => getVoucherStatus(storeId!),
    enabled: !!storeId,
    staleTime: 60 * 1000,
    retry: false,
    // The switch takes ~30 s to reach the voucher server — poll until it has.
    refetchInterval: (query) =>
      query.state.data?.service_configured && !query.state.data.synced
        ? 10_000
        : false,
  });

export const useSetVoucherStatus = (storeId: StoreId) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (enabled: boolean) => setVoucherStatus(storeId!, enabled),
    onSuccess: (data) => {
      queryClient.setQueryData([STATUS_KEY, String(storeId)], data);
      // Gutscheine sell only while the voucher switch is on too.
      queryClient.invalidateQueries({
        queryKey: ["gift-cards", String(storeId), "status"],
      });
    },
  });
};

export const useOffersList = (storeId: StoreId, status?: OfferStatus) =>
  useQuery({
    queryKey: [OFFERS_KEY, String(storeId), "list", status ?? "current"],
    queryFn: () => getOffers(storeId!, status),
    enabled: !!storeId,
    staleTime: 30 * 1000,
    retry: false,
  });

/** One offer with usage counts. Always refetched: usage changes with orders. */
export const useOffer = (storeId: StoreId, offerId: string | null) =>
  useQuery({
    queryKey: [OFFERS_KEY, String(storeId), "detail", offerId],
    queryFn: () => getOffer(storeId!, offerId!),
    enabled: !!storeId && !!offerId,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });

export const useOfferCodes = (
  storeId: StoreId,
  offerId: string,
  limit: number,
  offset: number,
) =>
  useQuery({
    queryKey: [OFFERS_KEY, String(storeId), "codes", offerId, limit, offset],
    queryFn: () => getOfferCodes(storeId!, offerId, limit, offset),
    enabled: !!storeId,
    staleTime: 0,
    retry: false,
    placeholderData: keepPreviousData,
  });

export const useOfferCode = (storeId: StoreId, codeId: string | null) =>
  useQuery({
    queryKey: [OFFERS_KEY, String(storeId), "code", codeId],
    queryFn: () => getOfferCode(storeId!, codeId!),
    enabled: !!storeId && !!codeId,
    staleTime: 0,
    retry: false,
  });

// Mutations refresh on failure too: a 403/404/409 means our copy is out of date.
const useInvalidateOffers = (storeId: StoreId) => {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: [OFFERS_KEY, String(storeId)] });
    queryClient.invalidateQueries({ queryKey: [STATUS_KEY, String(storeId)] });
  };
};

export const useSaveOffer = (storeId: StoreId) => {
  const invalidate = useInvalidateOffers(storeId);
  return useMutation({
    mutationFn: ({
      offerId,
      payload,
      idempotencyKey,
    }: {
      offerId?: string;
      payload: OfferPayload;
      idempotencyKey: string;
    }) =>
      offerId
        ? updateOffer(storeId!, offerId, payload)
        : createOffer(storeId!, payload, idempotencyKey),
    onSettled: invalidate,
  });
};

export const useChangeOfferState = (storeId: StoreId) => {
  const invalidate = useInvalidateOffers(storeId);
  return useMutation({
    mutationFn: ({
      offerId,
      action,
    }: {
      offerId: string;
      action: OfferAction;
    }) => changeOfferState(storeId!, offerId, action),
    onSettled: invalidate,
  });
};

export const useCreateOfferCodes = (storeId: StoreId, offerId: string) => {
  const invalidate = useInvalidateOffers(storeId);
  return useMutation({
    mutationFn: ({
      payload,
      idempotencyKey,
    }: {
      payload: CreateCodesPayload;
      idempotencyKey: string;
    }) => createOfferCodes(storeId!, offerId, payload, idempotencyKey),
    onSettled: invalidate,
  });
};

export const useRevokeOfferCode = (storeId: StoreId) => {
  const invalidate = useInvalidateOffers(storeId);
  return useMutation({
    mutationFn: (codeId: string) => revokeOfferCode(storeId!, codeId),
    onSettled: invalidate,
  });
};
