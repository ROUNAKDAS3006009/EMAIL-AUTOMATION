import { Plan, type User } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { PLAN_LIMITS } from "@/lib/plans";

export class UsageLimitError extends Error {
  constructor(
    public readonly limit: number,
    public readonly currentCount: number,
    public readonly requestedCount: number,
  ) {
    super("Monthly plan limit exceeded.");
  }
}

export function getPlanLimit(plan: Plan) {
  return PLAN_LIMITS[plan];
}

export function getMonthlyUsageRemaining(user: Pick<User, "plan" | "monthlyEmailCount">) {
  return Math.max(0, getPlanLimit(user.plan) - user.monthlyEmailCount);
}

export function getCurrentUsageWindowStart() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
}

export async function ensureFreshMonthlyUsage(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    return null;
  }

  const currentWindowStart = getCurrentUsageWindowStart();

  if (user.usageResetAt >= currentWindowStart) {
    return user;
  }

  return prisma.user.update({
    where: { id: userId },
    data: {
      monthlyEmailCount: 0,
      usageResetAt: currentWindowStart,
    },
  });
}

export async function reserveMonthlyUsage(userId: string, requestedCount: number) {
  return prisma.$transaction(async (tx) => {
    const existingUser = await tx.user.findUnique({
      where: { id: userId },
    });

    if (!existingUser) {
      throw new Error("User not found.");
    }

    const currentWindowStart = getCurrentUsageWindowStart();
    const user =
      existingUser.usageResetAt < currentWindowStart
        ? await tx.user.update({
            where: { id: userId },
            data: {
              monthlyEmailCount: 0,
              usageResetAt: currentWindowStart,
            },
          })
        : existingUser;

    const planLimit = getPlanLimit(user.plan);

    if (user.monthlyEmailCount + requestedCount > planLimit) {
      throw new UsageLimitError(planLimit, user.monthlyEmailCount, requestedCount);
    }

    return tx.user.update({
      where: { id: userId },
      data: {
        monthlyEmailCount: {
          increment: requestedCount,
        },
      },
    });
  });
}

export async function releaseReservedUsage(
  userId: string,
  reservedCount: number,
  sentCount: number,
) {
  const unusedCount = Math.max(0, reservedCount - sentCount);

  if (unusedCount === 0) {
    return;
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      monthlyEmailCount: {
        decrement: unusedCount,
      },
    },
  });
}
