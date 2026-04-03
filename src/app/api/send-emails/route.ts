import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/current-user";
import { personalizeText, normalizeTemplateField, renderEmailHtml } from "@/lib/personalization";
import { reserveMonthlyUsage, releaseReservedUsage, UsageLimitError } from "@/lib/plan";
import { prisma } from "@/lib/prisma";
import { getResendClient, resendFromEmail } from "@/lib/resend";
import { getErrorMessage, sleep } from "@/lib/utils";
import { sendCampaignSchema } from "@/lib/validation";

const BATCH_SIZE = 12;
const BATCH_DELAY_MS = 350;

type DeliveryStatus = {
  contactId: string;
  email: string;
  name: string | null;
  status: "sent" | "failed";
  message?: string;
  emailId?: string | null;
};

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const parsedPayload = sendCampaignSchema.safeParse(await request.json());

  if (!parsedPayload.success) {
    return NextResponse.json({ error: "Invalid campaign payload." }, { status: 400 });
  }

  const subject = normalizeTemplateField(parsedPayload.data.subject);
  const body = normalizeTemplateField(parsedPayload.data.body);

  if (!subject || !body) {
    return NextResponse.json({ error: "Template subject and body are required." }, { status: 400 });
  }

  const contacts = await prisma.contact.findMany({
    where: {
      userId: user.id,
      id: {
        in: parsedPayload.data.contactIds,
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  if (contacts.length === 0) {
    return NextResponse.json({ error: "Select at least one contact." }, { status: 400 });
  }

  try {
    await reserveMonthlyUsage(user.id, contacts.length);
  } catch (error) {
    if (error instanceof UsageLimitError) {
      return NextResponse.json(
        {
          error: `This send would exceed your monthly cap of ${error.limit} emails.`,
          limit: error.limit,
          currentCount: error.currentCount,
          requestedCount: error.requestedCount,
        },
        { status: 403 },
      );
    }

    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }

  const campaign = await prisma.campaign.create({
    data: {
      userId: user.id,
      subject,
      body,
      sentCount: 0,
      failedCount: 0,
    },
  });

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const statuses: DeliveryStatus[] = [];
      let sentCount = 0;
      let failedCount = 0;

      const sendChunk = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
      };

      sendChunk({
        type: "start",
        campaignId: campaign.id,
        total: contacts.length,
      });

      try {
        const resend = getResendClient();

        for (let index = 0; index < contacts.length; index += BATCH_SIZE) {
          const batch = contacts.slice(index, index + BATCH_SIZE);

          const batchStatuses = await Promise.all(
            batch.map(async (contact) => {
              const personalizedSubject = personalizeText(subject, contact, {
                sender_name: user.name ?? "The Instant Campaign Sender team",
              });
              const personalizedBody = personalizeText(body, contact, {
                sender_name: user.name ?? "The Instant Campaign Sender team",
              });

              try {
                const { data, error } = await resend.emails.send({
                  from: resendFromEmail,
                  to: contact.email,
                  subject: personalizedSubject,
                  text: personalizedBody,
                  html: renderEmailHtml(personalizedBody),
                });

                if (error) {
                  throw new Error(error.message);
                }

                sentCount += 1;

                return {
                  contactId: contact.id,
                  email: contact.email,
                  name: contact.name,
                  status: "sent" as const,
                  emailId: data?.id ?? null,
                };
              } catch (error) {
                failedCount += 1;

                return {
                  contactId: contact.id,
                  email: contact.email,
                  name: contact.name,
                  status: "failed" as const,
                  message: getErrorMessage(error),
                };
              }
            }),
          );

          statuses.push(...batchStatuses);

          await prisma.campaign.update({
            where: { id: campaign.id },
            data: {
              sentCount,
              failedCount,
            },
          });

          sendChunk({
            type: "progress",
            campaignId: campaign.id,
            processed: Math.min(index + batch.length, contacts.length),
            total: contacts.length,
            sentCount,
            failedCount,
            batchStatuses,
          });

          if (index + batch.length < contacts.length) {
            await sleep(BATCH_DELAY_MS);
          }
        }

        await releaseReservedUsage(user.id, contacts.length, sentCount);

        sendChunk({
          type: "done",
          campaignId: campaign.id,
          total: contacts.length,
          sentCount,
          failedCount,
          statuses,
        });
      } catch (error) {
        await prisma.campaign.update({
          where: { id: campaign.id },
          data: {
            sentCount,
            failedCount,
          },
        });
        await releaseReservedUsage(user.id, contacts.length, sentCount);

        sendChunk({
          type: "error",
          campaignId: campaign.id,
          total: contacts.length,
          sentCount,
          failedCount,
          statuses,
          message: getErrorMessage(error),
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/x-ndjson; charset=utf-8",
    },
  });
}
