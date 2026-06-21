// Receives Stripe events and keeps each profile's `plan` in sync with their
// subscription. Uses the service-role client because it runs without a user
// session. The webhook route is excluded from auth middleware.
import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe/client";
import { createAdminClient } from "@/lib/supabase/server";
import { planFromPriceId } from "@/lib/plans";
import type Stripe from "stripe";

export async function POST(req: Request) {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature")!;

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    return NextResponse.json(
      { error: `Webhook signature failed: ${(err as Error).message}` },
      { status: 400 }
    );
  }

  const admin = createAdminClient();

  async function setPlanForCustomer(customerId: string, plan: "free" | "pro" | "agency", subId?: string) {
    await admin
      .from("profiles")
      .update({ plan, stripe_subscription_id: subId ?? null })
      .eq("stripe_customer_id", customerId);
  }

  switch (event.type) {
    case "checkout.session.completed":
    case "customer.subscription.created":
    case "customer.subscription.updated": {
      const sub =
        event.type === "checkout.session.completed"
          ? await stripe.subscriptions.retrieve(
              (event.data.object as Stripe.Checkout.Session).subscription as string
            )
          : (event.data.object as Stripe.Subscription);

      const customerId = sub.customer as string;
      const active = sub.status === "active" || sub.status === "trialing";
      const priceId = sub.items.data[0]?.price.id ?? "";
      const tier = planFromPriceId(priceId);

      await setPlanForCustomer(
        customerId,
        active && tier ? tier : "free",
        sub.id
      );
      break;
    }

    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      await setPlanForCustomer(sub.customer as string, "free");
      break;
    }
  }

  return NextResponse.json({ received: true });
}
