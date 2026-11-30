// Pure helpers for Offers & Codes: unit conversion, restaurant time, form
// state <-> API payload, and the validation the backend would answer with 422.
import type {
  CreateCodesPayload,
  DateMode,
  Offer,
  OfferAppliesTo,
  OfferBenefit,
  OfferOrderType,
  OfferPayload,
  OfferTrigger,
  TargetRole,
  TargetType,
} from "@/api/offers";

export const RESTAURANT_TZ = "Europe/Berlin";
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const BENEFIT_LABELS: Record<OfferBenefit, string> = {
  percent: "Percentage off",
  fixed_off: "Amount off",
  fixed_price: "Fixed price",
  free_delivery: "Free delivery",
  buy_x_get_y: "Buy X get Y",
};

export const APPLIES_TO_LABELS: Record<OfferAppliesTo, string> = {
  item: "Menu items",
  cart: "Whole cart",
  delivery: "Delivery fee",
};

export const ORDER_TYPE_LABELS: Record<OfferOrderType, string> = {
  delivery: "Delivery",
  collection: "Collection",
  dine_in: "Dine-in",
};

export const ALLOWED_APPLIES_TO: Record<OfferBenefit, OfferAppliesTo[]> = {
  percent: ["item", "cart"],
  fixed_off: ["item", "cart"],
  fixed_price: ["item"],
  free_delivery: ["delivery"],
  buy_x_get_y: ["item"],
};

/** Benefits whose `value` is entered as a percentage (sent as basis points). */
export const isPercentValue = (benefit: OfferBenefit) =>
  benefit === "percent" || benefit === "buy_x_get_y";

// ─── Numbers ───────────────────────────────────────────────────────────

/** "5,5" / "5.50" -> 550. Euros -> cents and percent -> basis points alike. */
export const toHundredths = (input: string): number | null => {
  const text = input.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  return Math.round(Number(text) * 100);
};

export const fromHundredths = (value: number | null | undefined) =>
  value == null ? "" : String(value / 100);

const toInt = (input: string): number | null =>
  /^-?\d+$/.test(input.trim()) ? Number(input.trim()) : null;

export const formatEuro = (cents: number) => `€${(cents / 100).toFixed(2)}`;

// ─── Restaurant time ───────────────────────────────────────────────────

const berlinParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: RESTAURANT_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const berlinWall = (ms: number) => {
  const p = Object.fromEntries(
    berlinParts.formatToParts(ms).map((part) => [part.type, part.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};

/** Unix seconds -> value for <input type="datetime-local"> in restaurant time. */
export const unixToLocalInput = (seconds: number | null | undefined) =>
  seconds == null ? "" : berlinWall(seconds * 1000);

/** datetime-local value (restaurant time) -> ISO UTC, summer time handled. */
export const localInputToIso = (local: string): string | null => {
  if (!local) return null;
  const wanted = Date.parse(`${local.slice(0, 16)}:00Z`);
  if (Number.isNaN(wanted)) return null;
  const offsetAt = (ms: number) =>
    Date.parse(`${berlinWall(ms)}:00Z`) - Math.floor(ms / 60_000) * 60_000;
  const guess = wanted - offsetAt(wanted);
  const utc = wanted - offsetAt(guess);
  return new Date(utc).toISOString().replace(".000Z", "Z");
};

export const formatDateTime = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString("en-GB", {
    timeZone: RESTAURANT_TZ,
    dateStyle: "medium",
    timeStyle: "short",
  });

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const isStartTime = (t: string) => TIME_RE.test(t);
const isEndTime = (t: string) => TIME_RE.test(t) || t === "24:00";

// ─── Form state ────────────────────────────────────────────────────────

export interface TargetRow {
  type: TargetType;
  id: number | null;
  exclude: boolean;
  role: TargetRole;
}

export interface ScheduleRow {
  days: number[];
  start: string;
  end: string;
}

export interface DateRow {
  date: string;
  mode: DateMode;
  start: string;
  end: string;
}

export interface OfferFormState {
  name: string;
  label: string;
  description: string;
  trigger: OfferTrigger;
  benefit: OfferBenefit;
  appliesTo: OfferAppliesTo;
  value: string; // euros or percent, as typed
  minSpend: string;
  maxDiscount: string;
  priority: string;
  combinable: boolean;
  orderTypes: OfferOrderType[]; // empty = all
  startsAt: string;
  endsAt: string;
  maxUsesTotal: string;
  maxUsesPerCustomer: string;
  buyQty: string;
  getQty: string;
  maxApplications: string;
  targets: TargetRow[];
  schedules: ScheduleRow[];
  dates: DateRow[];
}

export const emptyOfferForm = (): OfferFormState => ({
  name: "",
  label: "",
  description: "",
  trigger: "auto",
  benefit: "percent",
  appliesTo: "item",
  value: "",
  minSpend: "",
  maxDiscount: "",
  priority: "0",
  combinable: true,
  orderTypes: [],
  startsAt: "",
  endsAt: "",
  maxUsesTotal: "",
  maxUsesPerCustomer: "",
  buyQty: "1",
  getQty: "1",
  maxApplications: "",
  targets: [],
  schedules: [],
  dates: [],
});

const numberText = (n: number | null | undefined) =>
  n == null ? "" : String(n);

export const offerToForm = (offer: Offer): OfferFormState => {
  // One form row per time window, with all the weekdays that share it.
  const windows = new Map<string, ScheduleRow>();
  for (const s of offer.schedules ?? []) {
    const key = `${s.start}-${s.end}`;
    const row = windows.get(key) ?? { days: [], start: s.start, end: s.end };
    row.days.push(s.day);
    windows.set(key, row);
  }

  return {
    name: offer.name,
    label: offer.label ?? "",
    description: offer.description ?? "",
    trigger: offer.trigger,
    benefit: offer.benefit,
    appliesTo: offer.applies_to,
    value:
      offer.benefit === "free_delivery" ? "" : fromHundredths(offer.value),
    minSpend: offer.min_spend_minor
      ? fromHundredths(offer.min_spend_minor)
      : "",
    maxDiscount: fromHundredths(offer.max_discount_minor),
    priority: String(offer.priority ?? 0),
    combinable: offer.combinable ?? true,
    orderTypes: offer.order_types ?? [],
    startsAt: unixToLocalInput(offer.starts_at),
    endsAt: unixToLocalInput(offer.ends_at),
    maxUsesTotal: numberText(offer.max_uses_total),
    maxUsesPerCustomer: numberText(offer.max_uses_per_customer),
    buyQty: numberText(offer.buy_qty) || "1",
    getQty: numberText(offer.get_qty) || "1",
    maxApplications: numberText(offer.max_applications),
    targets: (offer.targets ?? []).map((t) => ({
      type: t.type,
      id: t.id,
      exclude: !!t.exclude,
      role: t.role ?? "buy",
    })),
    schedules: [...windows.values()],
    dates: (offer.dates ?? []).map((d) => ({
      date: d.date,
      mode: d.mode,
      start: d.start ?? "",
      end: d.end ?? "",
    })),
  };
};

/** Returns the request body, or the first problem to show the user. */
export const formToPayload = (
  form: OfferFormState,
  now: number = Date.now(),
): { payload: OfferPayload } | { error: string } => {
  const { benefit, appliesTo, trigger } = form;
  const fail = (error: string) => ({ error });

  const name = form.name.trim();
  if (!name) return fail("Name is required.");
  if (name.length > 120) return fail("Name can have at most 120 characters.");
  const label = form.label.trim();
  if (label.length > 40)
    return fail("Badge label can have at most 40 characters.");
  const description = form.description.trim();
  if (description.length > 500)
    return fail("Description can have at most 500 characters.");

  if (!ALLOWED_APPLIES_TO[benefit].includes(appliesTo))
    return fail(
      `${BENEFIT_LABELS[benefit]} cannot apply to ${APPLIES_TO_LABELS[appliesTo].toLowerCase()}.`,
    );

  let value = 0;
  if (benefit !== "free_delivery") {
    const parsed = toHundredths(form.value);
    if (parsed == null || parsed <= 0)
      return fail("Enter a value above 0 (at most 2 decimals).");
    if (isPercentValue(benefit) && parsed > 10_000)
      return fail("A percentage cannot be more than 100.");
    value = parsed;
  }

  let minSpend = 0;
  if (form.minSpend.trim()) {
    const parsed = toHundredths(form.minSpend);
    if (parsed == null) return fail("Minimum order value is not a valid amount.");
    minSpend = parsed;
  }

  let maxDiscount: number | null = null;
  if (benefit === "percent") {
    if (form.maxDiscount.trim()) {
      maxDiscount = toHundredths(form.maxDiscount);
      if (maxDiscount == null || maxDiscount <= 0)
        return fail("Maximum discount must be an amount above 0.");
    } else if (appliesTo === "cart") {
      return fail("A percentage on the whole cart needs a maximum discount.");
    }
  }

  const priority = form.priority.trim() ? toInt(form.priority) : 0;
  if (priority == null || priority < -1000 || priority > 1000)
    return fail("Priority must be a whole number from -1000 to 1000.");

  // Optional whole number within a range; blank = null.
  let rangeError = "";
  const optionalInt = (
    input: string,
    title: string,
    max: number = Number.MAX_SAFE_INTEGER,
  ) => {
    if (!input.trim()) return null;
    const n = toInt(input);
    if (n == null || n < 1 || n > max) {
      rangeError ||=
        max === Number.MAX_SAFE_INTEGER
          ? `${title} must be a whole number above 0.`
          : `${title} must be a whole number from 1 to ${max}.`;
      return null;
    }
    return n;
  };

  const isCode = trigger === "code";
  const isBxgy = benefit === "buy_x_get_y";
  const maxUsesTotal = isCode
    ? optionalInt(form.maxUsesTotal, "Total uses")
    : null;
  const maxUsesPerCustomer = isCode
    ? optionalInt(form.maxUsesPerCustomer, "Uses per customer")
    : null;
  const buyQty = isBxgy ? optionalInt(form.buyQty, "Buy quantity", 100) : null;
  const getQty = isBxgy ? optionalInt(form.getQty, "Get quantity", 100) : null;
  const maxApplications = isBxgy
    ? optionalInt(form.maxApplications, "Times per order", 1000)
    : null;
  if (rangeError) return fail(rangeError);
  if (isBxgy && (buyQty == null || getQty == null))
    return fail("Buy and get quantities are required.");

  const startsAt = localInputToIso(form.startsAt);
  const endsAt = localInputToIso(form.endsAt);
  if (startsAt && endsAt && Date.parse(startsAt) >= Date.parse(endsAt))
    return fail("The campaign must start before it ends.");
  if (endsAt && Date.parse(endsAt) <= now)
    return fail("The campaign end must be in the future.");

  const targetRows = appliesTo === "item" ? form.targets : [];
  if (targetRows.some((t) => t.id == null))
    return fail("Choose an item for every target, or remove the empty row.");
  if (targetRows.length > 500) return fail("At most 500 targets are allowed.");
  if (benefit === "fixed_price" && !targetRows.some((t) => !t.exclude))
    return fail("A fixed price needs at least one included target.");

  const schedules: OfferPayload["schedules"] = [];
  for (const row of form.schedules) {
    if (row.days.length === 0)
      return fail("Choose at least one weekday for every time window.");
    if (!isStartTime(row.start) || !isEndTime(row.end))
      return fail("Weekly times must be HH:MM (the end may be 24:00).");
    if (row.start === row.end)
      return fail("A time window cannot start and end at the same time.");
    for (const day of [...row.days].sort((a, b) => a - b))
      schedules.push({ day, start: row.start, end: row.end });
  }
  if (schedules.length > 50)
    return fail("At most 50 weekly time windows are allowed.");

  const dates: OfferPayload["dates"] = [];
  const seenDates = new Set<string>();
  for (const row of form.dates) {
    if (!row.date) return fail("Choose a day for every special date.");
    if (seenDates.has(row.date))
      return fail(`The date ${row.date} is listed twice.`);
    seenDates.add(row.date);
    if (!row.start && !row.end) {
      dates.push({ date: row.date, mode: row.mode });
      continue;
    }
    if (!isStartTime(row.start) || !isEndTime(row.end))
      return fail(
        "Special date times need both a start and an end (HH:MM), or neither.",
      );
    if (row.start === row.end)
      return fail("A special date cannot start and end at the same time.");
    dates.push({
      date: row.date,
      mode: row.mode,
      start: row.start,
      end: row.end,
    });
  }
  if (dates.length > 366) return fail("At most 366 special dates are allowed.");

  return {
    payload: {
      name,
      label: label || null,
      // Always sent: the update replaces the offer, and "" is rejected.
      description: description || null,
      trigger,
      benefit,
      value,
      applies_to: appliesTo,
      min_spend_minor: minSpend,
      max_discount_minor: maxDiscount,
      priority,
      combinable: form.combinable,
      order_types: form.orderTypes.length ? form.orderTypes : null,
      starts_at: startsAt,
      ends_at: endsAt,
      max_uses_total: maxUsesTotal,
      max_uses_per_customer: maxUsesPerCustomer,
      buy_qty: buyQty,
      get_qty: getQty,
      max_applications: maxApplications,
      targets: targetRows.map((t) => ({
        type: t.type,
        id: t.id!,
        exclude: t.exclude,
        role: isBxgy ? t.role : "buy",
      })),
      schedules,
      dates,
    },
  };
};

/** One-line description of what an offer gives. */
export const describeOffer = (offer: Offer) => {
  const percent = `${offer.value / 100}%`;
  const where = APPLIES_TO_LABELS[offer.applies_to].toLowerCase();
  switch (offer.benefit) {
    case "percent":
      return `${percent} off ${where}`;
    case "fixed_off":
      return `${formatEuro(offer.value)} off ${where}`;
    case "fixed_price":
      return `Items for ${formatEuro(offer.value)}`;
    case "free_delivery":
      return "Free delivery";
    case "buy_x_get_y":
      return `Buy ${offer.buy_qty} get ${offer.get_qty} ${
        offer.value === 10_000 ? "free" : `at ${percent} off`
      }`;
  }
};

// ─── Codes ─────────────────────────────────────────────────────────────

const CODE_RE = /^[A-Z0-9-]{3,32}$/;
const CODE_RULE = "Codes are 3–32 characters: A–Z, 0–9 and “-”.";

/** "881" or "user-881" -> "user-881". */
const toCustomerRef = (input: string) => {
  const match = input.trim().match(/^(?:user-)?(\d+)$/i);
  return match ? `user-${match[1]}` : null;
};

export interface CodeFormState {
  mode: CreateCodesPayload["mode"];
  code: string;
  maxUses: string;
  count: string;
  maxUsesEach: string;
  expiresAt: string;
  customers: string;
  importText: string;
}

export const emptyCodeForm = (): CodeFormState => ({
  mode: "shared",
  code: "",
  maxUses: "",
  count: "100",
  maxUsesEach: "1",
  expiresAt: "",
  customers: "",
  importText: "",
});

export const codeFormToPayload = (
  form: CodeFormState,
  now: number = Date.now(),
): { payload: CreateCodesPayload } | { error: string } => {
  const fail = (error: string) => ({ error });
  const positive = (input: string) => {
    const n = toInt(input);
    return n != null && n >= 1 ? n : null;
  };

  const expiresAt = localInputToIso(form.expiresAt);
  const usesExpiry = form.mode === "shared" || form.mode === "bulk";
  if (usesExpiry && expiresAt && Date.parse(expiresAt) <= now)
    return fail("The expiry must be in the future.");
  const expiry = expiresAt ? { expires_at: expiresAt } : {};

  if (form.mode === "shared") {
    const code = form.code.trim().toUpperCase();
    if (code && !CODE_RE.test(code)) return fail(CODE_RULE);
    const maxUses = form.maxUses.trim() ? positive(form.maxUses) : null;
    if (form.maxUses.trim() && maxUses == null)
      return fail("Maximum uses must be a whole number above 0.");
    return {
      payload: {
        mode: "shared",
        ...(code ? { code } : {}),
        max_uses: maxUses,
        ...expiry,
      },
    };
  }

  if (form.mode === "import") {
    const codes: { code: string; max_uses?: number; customer_ref?: string }[] =
      [];
    const seen = new Set<string>();
    const lines = form.importText.split("\n").map((l) => l.trim());
    for (const [index, line] of lines.entries()) {
      if (!line) continue;
      const at = `Line ${index + 1}: `;
      const [rawCode, rawUses = "", rawCustomer = ""] = line
        .split(/[,;\t]/)
        .map((part) => part.trim());
      const code = rawCode.toUpperCase();
      if (!CODE_RE.test(code)) return fail(at + CODE_RULE);
      if (seen.has(code)) return fail(`${at}${code} is listed twice.`);
      seen.add(code);
      const entry: (typeof codes)[number] = { code };
      if (rawUses) {
        const uses = positive(rawUses);
        if (uses == null) return fail(`${at}uses must be a whole number.`);
        entry.max_uses = uses;
      }
      if (rawCustomer) {
        const ref = toCustomerRef(rawCustomer);
        if (!ref) return fail(`${at}customer must be a user id.`);
        entry.customer_ref = ref;
      }
      codes.push(entry);
    }
    if (codes.length === 0) return fail("Enter at least one code.");
    if (codes.length > 5000) return fail("At most 5000 codes per import.");
    return { payload: { mode: "import", codes } };
  }

  const maxUsesEach = positive(form.maxUsesEach);
  if (maxUsesEach == null)
    return fail("Uses per code must be a whole number above 0.");

  if (form.mode === "bulk") {
    const count = positive(form.count);
    if (count == null || count > 5000)
      return fail("Number of codes must be from 1 to 5000.");
    return {
      payload: {
        mode: "bulk",
        count,
        max_uses_each: maxUsesEach,
        ...expiry,
      },
    };
  }

  const entries = form.customers.split(/[\s,;]+/).filter(Boolean);
  if (entries.length === 0) return fail("Enter at least one customer id.");
  const refs = new Set<string>();
  for (const entry of entries) {
    const ref = toCustomerRef(entry);
    if (!ref) return fail(`“${entry}” is not a user id.`);
    refs.add(ref);
  }
  if (refs.size > 5000) return fail("At most 5000 customers per call.");
  return {
    payload: {
      mode: "personal",
      customer_refs: [...refs],
      max_uses_each: maxUsesEach,
    },
  };
};

// ─── Errors & retries ──────────────────────────────────────────────────

/** `detail` is a string, or for 422 a list whose first `msg` should be shown. */
export const offerErrorMessage = (
  error: unknown,
  fallback = "Something went wrong",
): string => {
  const response = (
    error as { response?: { status?: number; data?: { detail?: unknown } } }
  )?.response;
  const detail = response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && typeof detail[0]?.msg === "string")
    return detail[0].msg.replace(/^Value error,\s*/, "");
  if (response?.status === 502 || response?.status === 503)
    return "Voucher service unavailable, try again shortly.";
  return fallback;
};

const newKey = () =>
  // randomUUID only exists on https / localhost.
  crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");

/**
 * Idempotency-Key per user action: retrying the same body reuses the key,
 * a changed body gets a new one (same key + different body is a 409).
 */
export const createKeyKeeper = () => {
  let last: { body: string; key: string } | null = null;
  return {
    keyFor(body: unknown) {
      const text = JSON.stringify(body);
      if (last?.body !== text) last = { body: text, key: newKey() };
      return last.key;
    },
    reset() {
      last = null;
    },
  };
};
