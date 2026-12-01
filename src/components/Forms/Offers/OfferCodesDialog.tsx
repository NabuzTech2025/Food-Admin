import { Fragment, useRef, useState } from "react";
import { Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useCreateOfferCodes,
  useOffer,
  useOfferCode,
  useOfferCodes,
  useRevokeOfferCode,
} from "@/hooks/useOffers";
import type { Offer, OfferCode } from "@/api/offers";
import {
  codeFormToPayload,
  createKeyKeeper,
  emptyCodeForm,
  formatDateTime,
  offerErrorMessage,
  type CodeFormState,
} from "@/utils/offers";

type StoreId = number | string;

const PAGE_SIZE = 100;

const SELECT_CLS =
  "w-full h-9 px-3 text-sm rounded-md border border-input bg-white outline-none focus:border-primary focus:ring-1 focus:ring-primary";

const copyText = async (text: string, message: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(message);
  } catch {
    toast.error("Could not copy to the clipboard");
  }
};

const Field = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <label className="block space-y-1 text-sm font-medium">
    <span>{label}</span>
    {children}
  </label>
);

function CreateCodes({
  storeId,
  offerId,
}: {
  storeId: StoreId;
  offerId: string;
}) {
  const [form, setForm] = useState<CodeFormState>(emptyCodeForm);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<OfferCode[]>([]);
  const keys = useRef(createKeyKeeper());
  const { mutate: create, isPending } = useCreateOfferCodes(storeId, offerId);

  const set = <K extends keyof CodeFormState>(
    key: K,
    value: CodeFormState[K],
  ) => setForm((f) => ({ ...f, [key]: value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = codeFormToPayload(form);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setError("");
    create(
      {
        payload: result.payload,
        idempotencyKey: keys.current.keyFor(result.payload),
      },
      {
        onSuccess: ({ codes }) => {
          toast.success(
            codes.length === 1
              ? `Code ${codes[0].code} created`
              : `${codes.length} codes created`,
          );
          // The next submit is a new action, even with the same settings.
          keys.current.reset();
          setCreated(codes);
          setForm((f) => ({ ...emptyCodeForm(), mode: f.mode }));
        },
        onError: (err) =>
          setError(offerErrorMessage(err, "Failed to create codes")),
      },
    );
  };

  const { mode } = form;
  // Personal codes need their customer next to them, or they can't be sent out.
  const createdLines = created.map((c) =>
    c.customer_ref ? `${c.customer_ref}\t${c.code}` : c.code,
  );

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-lg border border-border p-4 space-y-3"
    >
      <h3 className="text-sm font-semibold">Add codes</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Type">
          <select
            className={SELECT_CLS}
            value={mode}
            onChange={(e) => {
              set("mode", e.target.value as CodeFormState["mode"]);
              setError("");
            }}
          >
            <option value="shared">One public code for everyone</option>
            <option value="bulk">Many random one-time codes</option>
            <option value="personal">One code per customer</option>
            <option value="import">Import existing codes</option>
          </select>
        </Field>

        {mode === "shared" && (
          <>
            <Field label="Code (empty = generate)">
              <Input
                className="uppercase"
                maxLength={32}
                placeholder="SUMMER5"
                value={form.code}
                onChange={(e) => set("code", e.target.value)}
              />
            </Field>
            <Field label="Maximum uses (empty = unlimited)">
              <Input
                inputMode="numeric"
                value={form.maxUses}
                onChange={(e) => set("maxUses", e.target.value)}
              />
            </Field>
          </>
        )}
        {mode === "bulk" && (
          <Field label="Number of codes (max 5000)">
            <Input
              inputMode="numeric"
              value={form.count}
              onChange={(e) => set("count", e.target.value)}
            />
          </Field>
        )}
        {(mode === "bulk" || mode === "personal") && (
          <Field label="Uses per code">
            <Input
              inputMode="numeric"
              value={form.maxUsesEach}
              onChange={(e) => set("maxUsesEach", e.target.value)}
            />
          </Field>
        )}
        {mode !== "import" && (
          <Field label="Expires (restaurant time, optional)">
            <Input
              type="datetime-local"
              value={form.expiresAt}
              onChange={(e) => set("expiresAt", e.target.value)}
            />
          </Field>
        )}
      </div>

      {mode === "personal" && (
        <Field label="Customer user ids (comma or line separated)">
          <Textarea
            rows={3}
            placeholder="881, 882"
            value={form.customers}
            onChange={(e) => set("customers", e.target.value)}
          />
        </Field>
      )}
      {mode === "import" && (
        <Field label="One code per line: CODE, max uses, customer id (last two optional)">
          <Textarea
            rows={5}
            placeholder={"PIZZA2026, 100\nWELCOME-AB12, , 9"}
            value={form.importText}
            onChange={(e) => set("importText", e.target.value)}
          />
        </Field>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending && <Loader2 className="animate-spin" size={14} />}
          Create
        </Button>
        {created.length > 0 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              copyText(
                createdLines.join("\n"),
                `${created.length} codes copied`,
              )
            }
          >
            <Copy size={14} /> Copy {created.length} new code
            {created.length === 1 ? "" : "s"}
          </Button>
        )}
      </div>
      {created.length > 0 && (
        <pre
          aria-label="New codes"
          className="max-h-40 overflow-auto rounded-md bg-muted/50 p-3 text-xs [tab-size:16]"
        >
          {createdLines.join("\n")}
        </pre>
      )}
    </form>
  );
}

function CodeHistory({
  storeId,
  codeId,
}: {
  storeId: StoreId;
  codeId: string;
}) {
  const { data, error, isLoading } = useOfferCode(storeId, codeId);

  if (isLoading)
    return <Loader2 className="animate-spin text-primary" size={16} />;
  if (error)
    return (
      <p className="text-xs text-destructive">
        {offerErrorMessage(error, "Failed to load the history")}
      </p>
    );
  return (
    <ul className="text-xs text-muted-foreground space-y-0.5">
      {data?.events.map((event, i) => (
        <li key={i}>
          <span className="font-medium text-foreground">{event.action}</span>
          {" · "}
          {formatDateTime(event.at)}
          {event.actor ? ` · ${event.actor}` : ""}
        </li>
      ))}
    </ul>
  );
}

function CodeList({
  storeId,
  offerId,
  canEdit,
}: {
  storeId: StoreId;
  offerId: string;
  canEdit: boolean;
}) {
  const [page, setPage] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const { data, error, isLoading } = useOfferCodes(
    storeId,
    offerId,
    PAGE_SIZE,
    page * PAGE_SIZE,
  );
  const { mutate: revoke, isPending: isRevoking } = useRevokeOfferCode(storeId);

  const handleRevoke = (code: OfferCode) =>
    revoke(code.id, {
      onSuccess: () => toast.success(`Code ${code.code} revoked`),
      onError: (err) =>
        toast.error(offerErrorMessage(err, "Failed to revoke the code")),
      onSettled: () => setConfirmId(null),
    });

  if (isLoading)
    return <Loader2 className="animate-spin text-primary mx-auto my-6" />;
  if (error)
    return (
      <p className="text-sm text-destructive">
        {offerErrorMessage(error, "Failed to load codes")}
      </p>
    );
  if (!data || data.total === 0)
    return <p className="text-sm text-muted-foreground">No codes yet.</p>;

  const pages = Math.ceil(data.total / PAGE_SIZE);

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Code</TableHead>
              <TableHead>Kind</TableHead>
              <TableHead>Max uses</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead>State</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.codes.map((code) => (
              <Fragment key={code.id}>
                <TableRow>
                  <TableCell className="font-mono font-semibold">
                    {code.code}
                    {code.customer_ref && (
                      <span className="block font-sans text-xs font-normal text-muted-foreground">
                        {code.customer_ref}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="capitalize">{code.kind}</TableCell>
                  <TableCell>{code.max_uses ?? "Unlimited"}</TableCell>
                  <TableCell>
                    {code.expires_at ? formatDateTime(code.expires_at) : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {code.is_active ? "Active" : "Revoked"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Copy ${code.code}`}
                        onClick={() => copyText(code.code, "Code copied")}
                      >
                        <Copy size={14} />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setOpenId(openId === code.id ? null : code.id)
                        }
                      >
                        History
                      </Button>
                      {canEdit && code.is_active && (
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={isRevoking}
                          // Revoking is permanent, so it takes a second click.
                          onClick={() =>
                            confirmId === code.id
                              ? handleRevoke(code)
                              : setConfirmId(code.id)
                          }
                        >
                          {confirmId === code.id ? "Confirm" : "Revoke"}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
                {openId === code.id && (
                  <TableRow>
                    <TableCell colSpan={6} className="bg-muted/30">
                      <CodeHistory storeId={storeId} codeId={code.id} />
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{data.total} codes</span>
        {pages > 1 && (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <span>
              Page {page + 1} of {pages}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={page + 1 >= pages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Usage counts and codes of one code offer. Mount only while open. */
function OfferCodesDialog({
  storeId,
  offer,
  canEdit,
  onClose,
}: {
  storeId: StoreId;
  offer: Offer;
  canEdit: boolean;
  onClose: () => void;
}) {
  const { data: detail } = useOffer(storeId, offer.id);
  const usage = detail?.usage;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        className="sm:max-w-3xl w-[calc(100%-2rem)] max-h-[90vh] p-0 flex flex-col gap-0 rounded-xl overflow-hidden"
      >
        <div className="flex-shrink-0 px-6 py-4 border-b">
          <DialogTitle className="text-base font-semibold">
            Codes — {offer.name}
          </DialogTitle>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            {(
              [
                ["Redeemed", usage?.redeemed],
                ["Held at checkout", usage?.held],
                ["Codes", usage?.codes],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-lg border border-border p-3">
                <p className="text-xl font-semibold">{value ?? "—"}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
          {canEdit && offer.status !== "archived" && (
            <CreateCodes storeId={storeId} offerId={offer.id} />
          )}
          <CodeList storeId={storeId} offerId={offer.id} canEdit={canEdit} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default OfferCodesDialog;
