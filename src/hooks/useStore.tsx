import {
  getStoreById,
  getStoreActive,
  getAllStoresActive,
  setStoreActive,
  setManualOverride,
  updateStore,
  type ManualOverridePayload,
  type StoreDetail,
} from "@/api/store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const STORE_BY_ID_KEY = "store-by-id";
const STORE_ACTIVE_KEY = "store-active";
const STORES_ACTIVE_KEY = "stores-active";

/** Pass `fresh` to refetch on mount instead of trusting the 5 minute cache. */
export const useGetStore = (
  storeId?: number | string | null,
  { fresh = false }: { fresh?: boolean } = {},
) => {
  return useQuery<StoreDetail>({
    queryKey: [STORE_BY_ID_KEY, storeId],
    queryFn: () => getStoreById(storeId!),
    enabled: !!storeId,
    staleTime: fresh ? 0 : 5 * 60 * 1000,
  });
};

export const useUpdateStore = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number | string;
      payload: Partial<StoreDetail>;
    }) => updateStore(id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: [STORE_BY_ID_KEY, variables.id],
      });
    },
  });
};

export const useGetAllStoresActive = (isActive?: boolean) => {
  return useQuery({
    queryKey: [STORES_ACTIVE_KEY, isActive ?? "all"],
    queryFn: () => getAllStoresActive(isActive),
  });
};

export const useGetStoreActive = (storeId?: number | string | null) => {
  return useQuery({
    queryKey: [STORE_ACTIVE_KEY, storeId],
    queryFn: () => getStoreActive(storeId!),
    enabled: !!storeId,
  });
};

export const useSetStoreActive = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      isActive,
    }: {
      id: number | string;
      isActive: boolean;
    }) => setStoreActive(id, isActive),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: [STORE_ACTIVE_KEY, variables.id],
      });
      queryClient.invalidateQueries({
        queryKey: [STORE_BY_ID_KEY, variables.id],
      });
      queryClient.invalidateQueries({ queryKey: [STORES_ACTIVE_KEY] });
    },
  });
};

export const useSetManualOverride = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number | string;
      payload: ManualOverridePayload;
    }) => setManualOverride(id, payload),
    // Awaited so the mutation stays pending until the new value is loaded.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: [STORE_BY_ID_KEY] }),
        queryClient.invalidateQueries({ queryKey: ["stores"] }),
      ]),
  });
};
