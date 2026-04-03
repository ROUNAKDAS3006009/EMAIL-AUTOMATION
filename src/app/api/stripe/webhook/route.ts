import { Plan } from "@prisma/client";
import { NextResponse } from "next/server";
import Stripe from "stripe";

import { prisma } from "@/lib/prisma";
import { getStripeClient } from "@/lib/stripe";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const stripe = getStripeClient();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing Stripe signature." }, { status: 400 });
  }

  const body = await request.text();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET ?? "",
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid Stripe signature." },
      { status: 400 },
    );
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;

      if (session.mode === "subscription") {
        await upsertUserPlan({
          userId: session.metadata?.userId ?? session.client_reference_id ?? null,
          stripeCustomerId: resolveId(session.customer),
          stripeSubscriptionId: resolveId(session.subscription),
          plan: parsePlan(session.metadata?.plan),
        });
      }

      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      const isActive = ["active", "trialing", "past_due"].includes(subscription.status);

      await upsertUserPlan({
        userId: subscription.metadata.userId ?? null,
        stripeCustomerId: resolveId(subscription.customer),
        stripeSubscriptionId: isActive ? subscription.id : null,
        plan: isActive ? parsePlan(subscription.metadata.plan) : Plan.FREE,
      });
      break;
    }
    default:
      break;
  }

  return NextResponse.json({ received: true });
}

async function upsertUserPlan({
  userId,
  stripeCustomerId,
  stripeSubscriptionId,
  plan,
}: {
  userId: string | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  plan: Plan;
}) {
  const user =
    (userId
      ? await prisma.user.findUnique({
          where: { id: userId },
        })
      : null) ??
    (stripeCustomerId
      ? await prisma.user.findUnique({
          where: { stripeCustomerId },
        })
      : null);

  if (!user) {
    return;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      plan,
      stripeCustomerId: stripeCustomerId ?? user.stripeCustomerId,
      stripeSubscriptionId,
    },
  });
}

function resolveId(value: string | Stripe.Customer | Stripe.Subscription | Stripe.DeletedCustomer | null) {
  if (!value) {
    return null;
  }

  return typeof value === "string" ? value : value.id;
}

function parsePlan(value: string | undefined) {
  if (value === "PRO") {
    return Plan.PRO;
  }

  if (value === "SCALE") {
    return Plan.SCALE;
  }

  return Plan.FREE;
}
