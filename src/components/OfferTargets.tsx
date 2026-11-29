import type { Offer, OfferTarget, TargetType } from "@/api/offers";
import { APPLIES_TO_LABELS } from "@/utils/offers";

export type TargetNames = Record<TargetType, Map<number, string>>;

const TYPE_LABELS: Record<TargetType, string> = {
  category: "Category",
  product: "Product",
  variant: "Variant",
};

const MAX_SHOWN = 3;

function TargetLine({
  title,
  targets,
  names,
}: {
  title?: string;
  targets: OfferTarget[];
  names: TargetNames;
}) {
  const label = (t: OfferTarget) =>
    `${TYPE_LABELS[t.type]}: ${names[t.type].get(t.id) ?? `#${t.id}`}`;
  const hidden = targets.slice(MAX_SHOWN);

  return (
    <div>
      {title && <span className="font-semibold">{title} </span>}
      {targets.slice(0, MAX_SHOWN).map(label).join(", ")}
      {hidden.length > 0 && (
        <span
          className="text-primary cursor-help"
          title={hidden.map(label).join("\n")}
        >
          {" "}
          +{hidden.length} more
        </span>
      )}
    </div>
  );
}

/** Which categories / products / variants an offer applies to. */
function OfferTargets({
  offer,
  names,
}: {
  offer: Offer;
  names: TargetNames;
}) {
  if (offer.applies_to !== "item")
    return <>{APPLIES_TO_LABELS[offer.applies_to]}</>;

  const targets = offer.targets ?? [];
  const included = targets.filter((t) => !t.exclude);
  const excluded = targets.filter((t) => t.exclude);
  const isBxgy = offer.benefit === "buy_x_get_y";
  const get = isBxgy ? included.filter((t) => t.role === "get") : [];
  const buy = included.filter((t) => !get.includes(t));

  return (
    <div className="space-y-0.5">
      {buy.length > 0 ? (
        <TargetLine
          title={get.length ? "Buy:" : undefined}
          targets={buy}
          names={names}
        />
      ) : (
        // No included target means the whole menu.
        <div>{get.length ? "Buy: all menu items" : "All menu items"}</div>
      )}
      {get.length > 0 && (
        <TargetLine title="Get:" targets={get} names={names} />
      )}
      {excluded.length > 0 && (
        <TargetLine title="Except:" targets={excluded} names={names} />
      )}
    </div>
  );
}

export default OfferTargets;
