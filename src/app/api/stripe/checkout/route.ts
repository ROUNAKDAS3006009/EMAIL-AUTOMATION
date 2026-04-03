import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { STRIPE_LOOKUP_KEYS } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { getStripeClient } from "@/lib/stripe";
import { stripeCheckoutSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const stripe = getStripeClient();
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const payload = stripeCheckoutSchema.safeParse(await request.json());

  if (!payload.success) {
    return NextResponse.json({ error: "Choose a valid plan." }, { status: 400 });
  }

  const price = await stripe.prices.list({
    lookup_keys: [STRIPE_LOOKUP_KEYS[payload.data.plan]],
    active: true,
    limit: 1,
  });

  if (!price.data[0]) {
    return NextResponse.json(
      {
        error:
          "Stripe price not found. Create an active recurring price with the documented lookup key.",
      },
      { status: 400 },
    );
  }

  let customerId = user.stripeCustomerId;

  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email,
      name: user.name ?? undefined,
      metadata: {
        userId: user.id,
      },
    });

    customerId = customer.id;

    await prisma.user.update({
      where: { id: user.id },
      data: {
        stripeCustomerId: customerId,
      },
    });
  }

  const origin = request.headers.get("origin") ?? new URL(request.url).origin;
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    client_reference_id: user.id,
    allow_promotion_codes: true,
    line_items: [
      {
        price: price.data[0].id,
        quantity: 1,
      },
    ],
    metadata: {
      userId: user.id,
      plan: payload.data.plan,
    },
    subscription_data: {
      metadata: {
        userId: user.id,
        plan: payload.data.plan,
      },
    },
    success_url: `${origin}/billing?success=1`,
    cancel_url: `${origin}/billing?canceled=1`,
  });

  return NextResponse.json({ url: session.url });
}
