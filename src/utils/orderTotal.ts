import type { Order } from "@/api/order";

type OrderAmounts = Partial<
  Pick<Order, "invoice" | "payment" | "gift_card_payment">
>;

// payment.amount is only the card/cash part. Released Gutschein money went
// back to the card, so it is no longer part of the payment.
const giftCardAmount = ({ gift_card_payment: gift }: OrderAmounts) =>
  gift && gift.status !== "released" ? Number(gift.amount) : 0;

/**
 * Order total: the invoice when it exists, else card/cash + Gutschein.
 * The backend only issues the invoice once the order is accepted.
 */
export const orderTotal = (order: OrderAmounts): number | null => {
  if (order.invoice?.total_amount != null)
    return Number(order.invoice.total_amount);
  if (order.payment?.amount == null) return null;
  return Number(order.payment.amount) + giftCardAmount(order);
};
