import { useRef, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import SearchableSelect from "@/components/SearchableSelect";
import { useGetCategory } from "@/hooks/useCategory";
import { useGetProduct } from "@/hooks/useProduct";
import { useOffer, useSaveOffer } from "@/hooks/useOffers";
import type {
  OfferAppliesTo,
  OfferBenefit,
  OfferDetail,
  OfferOrderType,
  OfferTrigger,
  TargetType,
} from "@/api/offers";
import {
  ALLOWED_APPLIES_TO,
  APPLIES_TO_LABELS,
  BENEFIT_LABELS,
  ORDER_TYPE_LABELS,
  WEEKDAYS,
  createKeyKeeper,
  emptyOfferForm,
  formToPayload,
  offerErrorMessage,
  offerToForm,
  type DateRow,
  type OfferFormState,
  type ScheduleRow,
  type TargetRow,
} from "@/utils/offers";

type StoreId = number | string;

const SELECT_CLS =
  "w-full h-9 px-3 text-sm rounded-md border border-input bg-white outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50";

const Field = ({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) => (
  <div className="space-y-1.5">
    <label className="text-sm font-medium">
      {label}
      {required && <span className="text-destructive ml-0.5">*</span>}
    </label>
    {children}
    {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
  </div>
);

const Section = ({
  title,
  hint,
  onAdd,
  children,
}: {
  title: string;
  hint?: string;
  onAdd?: () => void;
  children: React.ReactNode;
}) => (
  <section className="space-y-3 border-t border-border pt-4">
    <div className="flex items-start justify-between gap-3">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {onAdd && (
        <Button type="button" size="sm" variant="outline" onClick={onAdd}>
          <Plus size={14} /> Add
        </Button>
      )}
    </div>
    {children}
  </section>
);

const RemoveButton = ({ onClick }: { onClick: () => void }) => (
  <Button
    type="button"
    size="sm"
    variant="ghost"
    aria-label="Remove"
    onClick={onClick}
    className="h-9 w-9 p-0 text-destructive shrink-0"
  >
    <Trash2 size={14} />
  </Button>
);

/** Free text so that "24:00" can be entered, which a time input refuses. */
const TimeInput = (props: React.ComponentProps<typeof Input>) => (
  <Input
    placeholder="HH:MM"
    maxLength={5}
    inputMode="numeric"
    className="w-24"
    {...props}
  />
);

interface Choice {
  id: number;
  name: string;
}

function TargetFields({
  storeId,
  rows,
  isBxgy,
  onChange,
}: {
  storeId: StoreId;
  rows: TargetRow[];
  isBxgy: boolean;
  onChange: (rows: TargetRow[]) => void;
}) {
  const { data: categories = [] } = useGetCategory(storeId);
  const { data: products = [] } = useGetProduct(storeId);

  const choices: Record<TargetType, Choice[]> = {
    category: categories.map((c) => ({ id: c.id, name: c.name })),
    product: products.map((p) => ({ id: p.id, name: p.name })),
    variant: products.flatMap((p) =>
      (p.variants ?? [])
        .filter((v) => v.id != null)
        .map((v) => ({ id: v.id!, name: `${p.name} — ${v.name}` })),
    ),
  };

  const update = (index: number, patch: Partial<TargetRow>) =>
    onChange(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  return (
    <Section
      title="Which items"
      hint={`No included target = every item on the menu. Exclusions always win.${
        isBxgy ? " Without “Get” rows, the free items are the bought ones." : ""
      }`}
      onAdd={() =>
        onChange([
          ...rows,
          { type: "category", id: null, exclude: false, role: "buy" },
        ])
      }
    >
      {rows.map((row, index) => (
        <div key={index} className="flex flex-wrap items-start gap-2">
          <select
            aria-label="Include or exclude"
            className={`${SELECT_CLS} !w-28`}
            value={row.exclude ? "exclude" : "include"}
            onChange={(e) =>
              update(index, { exclude: e.target.value === "exclude" })
            }
          >
            <option value="include">Include</option>
            <option value="exclude">Exclude</option>
          </select>
          {isBxgy && (
            <select
              aria-label="Buy or get"
              className={`${SELECT_CLS} !w-20`}
              value={row.role}
              onChange={(e) =>
                update(index, { role: e.target.value as TargetRow["role"] })
              }
            >
              <option value="buy">Buy</option>
              <option value="get">Get</option>
            </select>
          )}
          <select
            aria-label="Target type"
            className={`${SELECT_CLS} !w-32`}
            value={row.type}
            onChange={(e) =>
              update(index, { type: e.target.value as TargetType, id: null })
            }
          >
            <option value="category">Category</option>
            <option value="product">Product</option>
            <option value="variant">Variant</option>
          </select>
          <div
            className="flex-1 min-w-44"
            // Enter in the search box would otherwise submit the whole offer.
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          >
            <SearchableSelect<Choice>
              options={choices[row.type]}
              value={row.id}
              onChange={(v) =>
                update(index, { id: v == null ? null : Number(v) })
              }
              placeholder={
                // A saved id that is no longer on the menu stays in the offer.
                row.id != null &&
                !choices[row.type].some((c) => c.id === row.id)
                  ? `#${row.id}`
                  : `Select ${row.type}...`
              }
            />
          </div>
          <RemoveButton
            onClick={() => onChange(rows.filter((_, i) => i !== index))}
          />
        </div>
      ))}
    </Section>
  );
}

function ScheduleFields({
  rows,
  onChange,
}: {
  rows: ScheduleRow[];
  onChange: (rows: ScheduleRow[]) => void;
}) {
  const update = (index: number, patch: Partial<ScheduleRow>) =>
    onChange(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  return (
    <Section
      title="Weekly times"
      hint="Restaurant time (Europe/Berlin). An end before the start runs past midnight. None = any time."
      onAdd={() =>
        onChange([...rows, { days: [], start: "17:00", end: "19:00" }])
      }
    >
      {rows.map((row, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1">
            {WEEKDAYS.map((day, d) => {
              const on = row.days.includes(d);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    update(index, {
                      days: on
                        ? row.days.filter((x) => x !== d)
                        : [...row.days, d],
                    })
                  }
                  className={`h-8 w-10 rounded-md border text-xs font-medium cursor-pointer ${
                    on
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-input text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
          <TimeInput
            aria-label="Start time"
            value={row.start}
            onChange={(e) => update(index, { start: e.target.value })}
          />
          <span className="text-muted-foreground">–</span>
          <TimeInput
            aria-label="End time"
            value={row.end}
            onChange={(e) => update(index, { end: e.target.value })}
          />
          <RemoveButton
            onClick={() => onChange(rows.filter((_, i) => i !== index))}
          />
        </div>
      ))}
    </Section>
  );
}

function DateFields({
  rows,
  onChange,
}: {
  rows: DateRow[];
  onChange: (rows: DateRow[]) => void;
}) {
  const update = (index: number, patch: Partial<DateRow>) =>
    onChange(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  return (
    <Section
      title="Special dates"
      hint="“Not on” blocks a day. “Only on” limits the offer to those days and ignores the weekly times. Leave times empty for the whole day."
      onAdd={() =>
        onChange([
          ...rows,
          { date: "", mode: "exclude", start: "", end: "" },
        ])
      }
    >
      {rows.map((row, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Date mode"
            className={`${SELECT_CLS} !w-28`}
            value={row.mode}
            onChange={(e) =>
              update(index, { mode: e.target.value as DateRow["mode"] })
            }
          >
            <option value="exclude">Not on</option>
            <option value="include">Only on</option>
          </select>
          <Input
            type="date"
            aria-label="Date"
            className="w-40"
            value={row.date}
            onChange={(e) => update(index, { date: e.target.value })}
          />
          <TimeInput
            aria-label="Start time"
            value={row.start}
            onChange={(e) => update(index, { start: e.target.value })}
          />
          <span className="text-muted-foreground">–</span>
          <TimeInput
            aria-label="End time"
            value={row.end}
            onChange={(e) => update(index, { end: e.target.value })}
          />
          <RemoveButton
            onClick={() => onChange(rows.filter((_, i) => i !== index))}
          />
        </div>
      ))}
    </Section>
  );
}

function FormBody({
  storeId,
  offer,
  onClose,
}: {
  storeId: StoreId;
  offer?: OfferDetail;
  onClose: () => void;
}) {
  const [form, setForm] = useState<OfferFormState>(() =>
    offer ? offerToForm(offer) : emptyOfferForm(),
  );
  const [error, setError] = useState("");
  const keys = useRef(createKeyKeeper());
  const { mutate: save, isPending } = useSaveOffer(storeId);

  const set = <K extends keyof OfferFormState>(
    key: K,
    value: OfferFormState[K],
  ) => setForm((f) => ({ ...f, [key]: value }));

  const changeBenefit = (benefit: OfferBenefit) =>
    setForm((f) => ({
      ...f,
      benefit,
      appliesTo: ALLOWED_APPLIES_TO[benefit].includes(f.appliesTo)
        ? f.appliesTo
        : ALLOWED_APPLIES_TO[benefit][0],
    }));

  const toggleOrderType = (type: OfferOrderType) =>
    set(
      "orderTypes",
      form.orderTypes.includes(type)
        ? form.orderTypes.filter((t) => t !== type)
        : [...form.orderTypes, type],
    );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = formToPayload(form);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setError("");
    save(
      {
        offerId: offer?.id,
        payload: result.payload,
        idempotencyKey: keys.current.keyFor(result.payload),
      },
      {
        onSuccess: () => {
          toast.success(offer ? "Offer updated" : "Offer created");
          if (!offer && result.payload.trigger === "code")
            toast.info("Now add codes with the “Codes” button.");
          onClose();
        },
        onError: (err) =>
          setError(offerErrorMessage(err, "Failed to save the offer")),
      },
    );
  };

  const { benefit, appliesTo, trigger } = form;
  const isBxgy = benefit === "buy_x_get_y";
  const triggerLocked = !!offer && offer.usage.codes > 0;

  return (
    <>
      <div className="flex-1 overflow-y-auto px-6 py-5">
        <form
          id="offer-form"
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Name"
              required
              hint="Shown on receipts and in the cart."
            >
              <Input
                value={form.name}
                maxLength={120}
                placeholder="Pizza Happy Hour"
                onChange={(e) => set("name", e.target.value)}
              />
            </Field>
            <Field label="Badge label" hint="Short text on the menu.">
              <Input
                value={form.label}
                maxLength={40}
                placeholder="-20%"
                onChange={(e) => set("label", e.target.value)}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field
                label="Description"
                hint={`Shown to customers with the offer. Optional. ${form.description.length}/500`}
              >
                <Textarea
                  rows={3}
                  value={form.description}
                  maxLength={500}
                  placeholder="Buy any 2 pizzas, the cheapest third one is free. Mon–Thu only."
                  onChange={(e) => set("description", e.target.value)}
                />
              </Field>
            </div>
            <Field
              label="How it applies"
              hint={
                triggerLocked
                  ? "Cannot change: this offer already has codes."
                  : undefined
              }
            >
              <select
                className={SELECT_CLS}
                value={trigger}
                disabled={triggerLocked}
                onChange={(e) =>
                  set("trigger", e.target.value as OfferTrigger)
                }
              >
                <option value="auto">Automatically</option>
                <option value="code">Only with a code</option>
              </select>
            </Field>
            <Field label="Benefit">
              <select
                className={SELECT_CLS}
                value={benefit}
                onChange={(e) =>
                  changeBenefit(e.target.value as OfferBenefit)
                }
              >
                {Object.entries(BENEFIT_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Applies to">
              <select
                className={SELECT_CLS}
                value={appliesTo}
                disabled={ALLOWED_APPLIES_TO[benefit].length === 1}
                onChange={(e) =>
                  set("appliesTo", e.target.value as OfferAppliesTo)
                }
              >
                {ALLOWED_APPLIES_TO[benefit].map((value) => (
                  <option key={value} value={value}>
                    {APPLIES_TO_LABELS[value]}
                  </option>
                ))}
              </select>
            </Field>
            {benefit !== "free_delivery" && (
              <Field
                required
                label={
                  benefit === "percent"
                    ? "Percent off"
                    : benefit === "fixed_off"
                      ? "Amount off (€)"
                      : benefit === "fixed_price"
                        ? "New price (€)"
                        : "Percent off the “get” items"
                }
                hint={isBxgy ? "100 = free, 50 = half price." : undefined}
              >
                <Input
                  inputMode="decimal"
                  value={form.value}
                  onChange={(e) => set("value", e.target.value)}
                />
              </Field>
            )}
            {isBxgy && (
              <>
                <Field label="Buy quantity" required>
                  <Input
                    inputMode="numeric"
                    value={form.buyQty}
                    onChange={(e) => set("buyQty", e.target.value)}
                  />
                </Field>
                <Field label="Get quantity" required>
                  <Input
                    inputMode="numeric"
                    value={form.getQty}
                    onChange={(e) => set("getQty", e.target.value)}
                  />
                </Field>
                <Field label="Times per order" hint="Empty = unlimited.">
                  <Input
                    inputMode="numeric"
                    value={form.maxApplications}
                    onChange={(e) => set("maxApplications", e.target.value)}
                  />
                </Field>
              </>
            )}
            <Field label="Minimum order value (€)" hint="Empty = none.">
              <Input
                inputMode="decimal"
                value={form.minSpend}
                onChange={(e) => set("minSpend", e.target.value)}
              />
            </Field>
            {benefit === "percent" && (
              <Field
                label="Maximum discount (€)"
                required={appliesTo === "cart"}
              >
                <Input
                  inputMode="decimal"
                  value={form.maxDiscount}
                  onChange={(e) => set("maxDiscount", e.target.value)}
                />
              </Field>
            )}
            {trigger === "code" && (
              <>
                <Field label="Total uses" hint="Empty = unlimited.">
                  <Input
                    inputMode="numeric"
                    value={form.maxUsesTotal}
                    onChange={(e) => set("maxUsesTotal", e.target.value)}
                  />
                </Field>
                <Field
                  label="Uses per customer"
                  hint="If set, guests cannot use this offer."
                >
                  <Input
                    inputMode="numeric"
                    value={form.maxUsesPerCustomer}
                    onChange={(e) =>
                      set("maxUsesPerCustomer", e.target.value)
                    }
                  />
                </Field>
              </>
            )}
            <Field label="Starts" hint="Restaurant time. Optional.">
              <Input
                type="datetime-local"
                value={form.startsAt}
                onChange={(e) => set("startsAt", e.target.value)}
              />
            </Field>
            <Field label="Ends" hint="Restaurant time. Optional.">
              <Input
                type="datetime-local"
                value={form.endsAt}
                onChange={(e) => set("endsAt", e.target.value)}
              />
            </Field>
            <Field
              label="Priority"
              hint="-1000 to 1000. Higher wins between equal offers."
            >
              <Input
                inputMode="numeric"
                value={form.priority}
                onChange={(e) => set("priority", e.target.value)}
              />
            </Field>
            <Field label="Order types" hint="None ticked = all order types.">
              <div className="flex flex-wrap gap-4 pt-1">
                {Object.entries(ORDER_TYPE_LABELS).map(([value, label]) => (
                  <label
                    key={value}
                    className="flex items-center gap-1.5 text-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      className="accent-primary h-4 w-4"
                      checked={form.orderTypes.includes(
                        value as OfferOrderType,
                      )}
                      onChange={() =>
                        toggleOrderType(value as OfferOrderType)
                      }
                    />
                    {label}
                  </label>
                ))}
              </div>
            </Field>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={form.combinable}
              onCheckedChange={(v) => set("combinable", v)}
            />
            Can be combined with codes and other deals
          </label>

          {appliesTo === "item" && (
            <TargetFields
              storeId={storeId}
              rows={form.targets}
              isBxgy={isBxgy}
              onChange={(rows) => set("targets", rows)}
            />
          )}
          <ScheduleFields
            rows={form.schedules}
            onChange={(rows) => set("schedules", rows)}
          />
          <DateFields
            rows={form.dates}
            onChange={(rows) => set("dates", rows)}
          />
        </form>
      </div>

      <div className="flex-shrink-0 border-t px-6 py-3 space-y-2">
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="offer-form" disabled={isPending}>
            {isPending && <Loader2 className="animate-spin" size={14} />}
            {offer ? "Save changes" : "Create offer"}
          </Button>
        </div>
      </div>
    </>
  );
}

/**
 * Create (`offerId` null) or edit. Mount only while open so state starts fresh.
 * Editing loads the offer first, because the update replaces it completely.
 */
function OfferForm({
  storeId,
  offerId,
  onClose,
}: {
  storeId: StoreId;
  offerId: string | null;
  onClose: () => void;
}) {
  const { data: offer, error } = useOffer(storeId, offerId);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        // An accidental outside click must not throw away a half-built offer.
        onInteractOutside={(e) => e.preventDefault()}
        className="sm:max-w-2xl w-[calc(100%-2rem)] max-h-[90vh] p-0 flex flex-col gap-0 rounded-xl overflow-hidden"
      >
        <div className="flex-shrink-0 px-6 py-4 border-b">
          <DialogTitle className="text-base font-semibold">
            {offerId ? "Edit offer" : "New offer"}
          </DialogTitle>
        </div>
        {!offerId ? (
          <FormBody storeId={storeId} onClose={onClose} />
        ) : offer ? (
          <FormBody storeId={storeId} offer={offer} onClose={onClose} />
        ) : error ? (
          <p className="px-6 py-8 text-sm text-destructive">
            {offerErrorMessage(error, "Failed to load the offer")}
          </p>
        ) : (
          <Loader2 className="animate-spin text-primary mx-auto my-10" />
        )}
      </DialogContent>
    </Dialog>
  );
}

export default OfferForm;
