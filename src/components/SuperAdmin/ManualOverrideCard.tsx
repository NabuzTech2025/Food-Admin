import { CalendarClock, DoorClosed, DoorOpen, Loader2, Store } from "lucide-react";
import { toast } from "sonner";
import { useGetStore, useSetManualOverride } from "@/hooks/useStore";
import type { ManualOverridePayload, StoreDetail } from "@/api/store";

type Mode = "auto" | "open" | "close";

const MODES: {
  value: Mode;
  label: string;
  hint: string;
  icon: typeof Store;
  active: string;
}[] = [
  {
    value: "auto",
    label: "Automatic",
    hint: "Follows the store timings",
    icon: CalendarClock,
    active: "border-blue-500 bg-blue-50 text-blue-700",
  },
  {
    value: "open",
    label: "Open",
    hint: "Open now, ignores timings",
    icon: DoorOpen,
    active: "border-green-500 bg-green-50 text-green-700",
  },
  {
    value: "close",
    label: "Closed",
    hint: "Closed now, ignores timings",
    icon: DoorClosed,
    active: "border-red-500 bg-red-50 text-red-700",
  },
];

// manual_status keeps its last value while the override is off, so it only
// counts when is_manual_override is set.
const getMode = (store: StoreDetail): Mode => {
  if (!store.is_manual_override) return "auto";
  return store.manual_status === "open" ? "open" : "close";
};

export default function ManualOverrideCard({ storeId }: { storeId: number }) {
  // The store app can change this flag too, so never show a cached value.
  const { data: store, isLoading } = useGetStore(storeId, { fresh: true });
  const { mutate, isPending, variables } = useSetManualOverride();

  const current = store ? getMode(store) : null;

  const handleSelect = (mode: Mode) => {
    if (!store || isPending || mode === current) return;

    const payload: ManualOverridePayload =
      mode === "auto"
        ? {
            is_manual_override: false,
            manual_status: store.manual_status ?? null,
          }
        : { is_manual_override: true, manual_status: mode };

    mutate(
      { id: storeId, payload },
      {
        onSuccess: () =>
          toast.success(
            mode === "auto"
              ? "Store now follows its timings"
              : `Store set to ${mode === "open" ? "open" : "closed"}`,
          ),
        onError: () => toast.error("Failed to update store status"),
      },
    );
  };

  const isSaving = (mode: Mode) =>
    isPending &&
    (variables.payload.is_manual_override
      ? variables.payload.manual_status === mode
      : mode === "auto");

  return (
    <div className="bg-white rounded-xl border border-border shadow-sm">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
        <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
          <Store size={20} className="text-primary" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-neutral-800">
            Store Open / Closed
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Manually override the store timings. Changes apply immediately.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="animate-spin text-primary" size={24} />
        </div>
      ) : !store ? (
        <p className="py-10 text-center text-sm text-neutral-500">
          Failed to load store status.
        </p>
      ) : (
        <div
          role="radiogroup"
          aria-label="Store open or closed"
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-5"
        >
          {MODES.map(({ value, label, hint, icon: Icon, active }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={current === value}
              disabled={isPending}
              onClick={() => handleSelect(value)}
              className={`flex items-center gap-3 rounded-xl border-2 p-4 text-left transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-70 ${
                current === value
                  ? active
                  : "border-border text-neutral-700 hover:bg-muted/50"
              }`}
            >
              {isSaving(value) ? (
                <Loader2 size={22} className="animate-spin shrink-0" />
              ) : (
                <Icon size={22} className="shrink-0" />
              )}
              <span>
                <span className="block text-sm font-semibold">{label}</span>
                <span className="block text-xs text-neutral-500">{hint}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
