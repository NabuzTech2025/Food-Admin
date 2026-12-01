import { useState } from "react";
import { useParams } from "react-router-dom";
import {
  Archive,
  Loader2,
  Pause,
  Pencil,
  Play,
  Plus,
  Tag,
  Ticket,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import OfferForm from "@/components/Forms/Offers/OfferForm";
import OfferCodesDialog from "@/components/Forms/Offers/OfferCodesDialog";
import OfferTargets, { type TargetNames } from "@/components/OfferTargets";
import { useGetCategory } from "@/hooks/useCategory";
import { useGetProduct } from "@/hooks/useProduct";
import { useAdminStore } from "@/context/store/useAdminStore";
import {
  useChangeOfferState,
  useOffersList,
  useSetVoucherStatus,
  useVoucherStatus,
} from "@/hooks/useOffers";
import type { Offer, OfferAction, VoucherStatus } from "@/api/offers";
import {
  describeOffer,
  formatDateTime,
  formatEuro,
  offerErrorMessage,
} from "@/utils/offers";

const ADMIN_ROLE = 1;
const OWNER_ROLE = 2; // multi-store owners (5) are read only

type Tab = "current" | "archived";
type TriggerFilter = "all" | "auto" | "code";

const STATUS_STYLES: Record<Offer["status"], string> = {
  active: "text-green-700 border-green-200 bg-green-50",
  paused: "text-amber-700 border-amber-200 bg-amber-50",
  archived: "text-neutral-500 border-neutral-200 bg-neutral-50",
};

function VoucherSwitch({
  storeId,
  status,
}: {
  storeId: string;
  status: VoucherStatus;
}) {
  const { mutate, isPending } = useSetVoucherStatus(storeId);
  const [confirmValue, setConfirmValue] = useState<boolean | null>(null);

  const apply = () => {
    if (confirmValue === null) return;
    mutate(confirmValue, {
      onSuccess: () =>
        toast.success(
          confirmValue
            ? "New offer system switched on"
            : "New offer system switched off",
        ),
      onError: (err) =>
        toast.error(offerErrorMessage(err, "Failed to change the switch")),
    });
    setConfirmValue(null);
  };

  return (
    <div className="bg-white rounded-xl border border-border shadow-sm px-5 py-4 flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-semibold text-neutral-800">
          New offer system for this store
        </p>
        <p className="text-xs text-neutral-500">
          {!status.service_configured
            ? "The voucher server is not configured on the backend."
            : status.synced
              ? "In sync with the voucher server."
              : "Waiting for the voucher server (about 30 seconds)."}
        </p>
        {status.last_error && (
          <p className="text-xs text-destructive">{status.last_error}</p>
        )}
      </div>
      <Switch
        aria-label="New offer system"
        checked={status.vouchers_enabled}
        disabled={isPending}
        onCheckedChange={setConfirmValue}
      />

      <AlertDialog
        open={confirmValue !== null}
        onOpenChange={(open) => !open && setConfirmValue(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Switch the new offer system {confirmValue ? "on" : "off"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmValue
                ? "Checkout will use offers and codes from here. Old coupon codes and old discounts of this store stop working."
                : "The store goes back to the old coupons and discounts. Offers and codes stop applying."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={apply}>
              Switch {confirmValue ? "on" : "off"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function OfferList({
  storeId,
  canEdit,
}: {
  storeId: string;
  canEdit: boolean;
}) {
  const [tab, setTab] = useState<Tab>("current");
  const [trigger, setTrigger] = useState<TriggerFilter>("all");
  // undefined = closed, null = new offer
  const [editingId, setEditingId] = useState<string | null | undefined>();
  const [codesFor, setCodesFor] = useState<Offer | null>(null);
  const [archiving, setArchiving] = useState<Offer | null>(null);

  const { data, error, isLoading, refetch } = useOffersList(
    storeId,
    tab === "archived" ? "archived" : undefined,
  );
  const { mutate: changeState, isPending } = useChangeOfferState(storeId);

  // Offers only carry ids, so look the names up on the menu.
  const { data: categories = [] } = useGetCategory(storeId);
  const { data: products = [] } = useGetProduct(storeId);
  const targetNames: TargetNames = {
    category: new Map(categories.map((c) => [c.id, c.name])),
    product: new Map(products.map((p) => [p.id, p.name])),
    variant: new Map(
      products.flatMap((p) =>
        (p.variants ?? []).map(
          (v) => [v.id!, `${p.name} — ${v.name}`] as const,
        ),
      ),
    ),
  };

  const offers = (data ?? []).filter(
    (o) => trigger === "all" || o.trigger === trigger,
  );

  const act = (offer: Offer, action: OfferAction) =>
    changeState(
      { offerId: offer.id, action },
      {
        onSuccess: () =>
          toast.success(
            `Offer ${{ pause: "paused", resume: "resumed", archive: "archived" }[action]}`,
          ),
        onError: (err) =>
          toast.error(offerErrorMessage(err, "Failed to update the offer")),
      },
    );

  return (
    <div className="bg-white rounded-xl border border-border shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-4 sm:px-5 py-4 border-b border-border">
        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
          <TabsList>
            <TabsTrigger value="current">Active & paused</TabsTrigger>
            <TabsTrigger value="archived">Archived</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-2">
          <select
            aria-label="Filter by type"
            value={trigger}
            onChange={(e) => setTrigger(e.target.value as TriggerFilter)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">All offers</option>
            <option value="auto">Automatic deals</option>
            <option value="code">Code offers</option>
          </select>
          {canEdit && (
            <Button onClick={() => setEditingId(null)}>
              <Plus size={16} /> New offer
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <Loader2 className="animate-spin text-primary mx-auto my-10" />
      ) : error ? (
        <div className="text-center py-10 space-y-2">
          <p className="text-sm text-destructive">
            {offerErrorMessage(error, "Failed to load offers")}
          </p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : offers.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-neutral-400 text-sm">
          <Tag size={24} className="opacity-20" />
          No offers found.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Name</TableHead>
                <TableHead>Offer</TableHead>
                <TableHead>Applies on</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Min order</TableHead>
                <TableHead>Campaign</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {offers.map((offer) => (
                <TableRow key={offer.id}>
                  <TableCell>
                    <span className="font-semibold text-neutral-800">
                      {offer.name}
                    </span>
                    {offer.label && (
                      <Badge variant="outline" className="ml-2 text-primary">
                        {offer.label}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-neutral-700">
                    {describeOffer(offer)}
                  </TableCell>
                  <TableCell className="text-xs text-neutral-600 whitespace-normal min-w-44 max-w-72">
                    <OfferTargets offer={offer} names={targetNames} />
                  </TableCell>
                  <TableCell className="text-neutral-500">
                    {offer.trigger === "code" ? (
                      <>
                        Code
                        <span className="block text-xs">
                          {(offer.max_uses_total ?? 0) > 0
                            ? "Personal"
                            : "Public"}
                        </span>
                      </>
                    ) : (
                      "Automatic"
                    )}
                  </TableCell>
                  <TableCell className="text-neutral-500">
                    {offer.min_spend_minor
                      ? formatEuro(offer.min_spend_minor)
                      : "—"}
                  </TableCell>
                  <TableCell className="text-xs text-neutral-500">
                    {offer.starts_at || offer.ends_at ? (
                      <>
                        {offer.starts_at && (
                          <div>From {formatDateTime(offer.starts_at)}</div>
                        )}
                        {offer.ends_at && (
                          <div>Until {formatDateTime(offer.ends_at)}</div>
                        )}
                      </>
                    ) : (
                      "No limit"
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={`capitalize ${STATUS_STYLES[offer.status]}`}
                    >
                      {offer.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {offer.trigger === "code" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setCodesFor(offer)}
                        >
                          <Ticket size={13} /> Codes
                        </Button>
                      )}
                      {canEdit && offer.status !== "archived" && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingId(offer.id)}
                          >
                            <Pencil size={13} /> Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() =>
                              act(
                                offer,
                                offer.status === "paused" ? "resume" : "pause",
                              )
                            }
                          >
                            {offer.status === "paused" ? (
                              <>
                                <Play size={13} /> Resume
                              </>
                            ) : (
                              <>
                                <Pause size={13} /> Pause
                              </>
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={isPending}
                            onClick={() => setArchiving(offer)}
                          >
                            <Archive size={13} /> Archive
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {editingId !== undefined && (
        <OfferForm
          storeId={storeId}
          offerId={editingId}
          onClose={() => setEditingId(undefined)}
        />
      )}
      {codesFor && (
        <OfferCodesDialog
          storeId={storeId}
          offer={codesFor}
          canEdit={canEdit}
          onClose={() => setCodesFor(null)}
        />
      )}

      <AlertDialog
        open={!!archiving}
        onOpenChange={(open) => !open && setArchiving(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive “{archiving?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This cannot be undone. The offer's codes stop working; its history
              is kept.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (archiving) act(archiving, "archive");
                setArchiving(null);
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function OffersPage() {
  const params = useParams();
  const { store_id, role_id } = useAdminStore();
  // The route wins: the global store_id lags one render behind in StoreLayout.
  const storeId = String(params.storeId ?? store_id ?? "");
  const role = Number(role_id);
  const canEdit = role === ADMIN_ROLE || role === OWNER_ROLE;

  const {
    data: status,
    error,
    isLoading,
    refetch,
  } = useVoucherStatus(storeId);

  if (isLoading)
    return <Loader2 className="animate-spin text-primary mx-auto my-10" />;

  if (!status)
    return (
      <div className="text-center py-10 space-y-2">
        <p className="text-sm text-destructive">
          {offerErrorMessage(error, "Could not check the offer system")}
        </p>
        <Button size="sm" variant="outline" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );

  return (
    <div key={storeId} className="space-y-4">
      {canEdit && <VoucherSwitch storeId={storeId} status={status} />}
      {status.vouchers_enabled ? (
        <OfferList storeId={storeId} canEdit={canEdit} />
      ) : (
        <p className="text-center py-10 text-sm text-neutral-500">
          Offers & Codes are not switched on for this store.
        </p>
      )}
    </div>
  );
}

export default OffersPage;
