import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { DealCreateForm } from "@/components/deals/DealCreateForm";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import {
  customerDisplayLabel,
  supplyDisplayLabel,
} from "@/lib/trading/dealLabels";

export default async function NewDealPage({
  searchParams,
}: {
  searchParams: Promise<{ supplyId?: string; customerId?: string }>;
}) {
  const ctx = await requireTradingContext();
  if (!canEditRecords(ctx)) {
    redirect("/");
  }

  const sp = await searchParams;
  const supplyId = sp.supplyId?.trim() || "";
  const customerId = sp.customerId?.trim() || "";

  if (!supplyId && !customerId) {
    notFound();
  }

  /** Quick pair create from 推荐匹配 — both sides fixed. */
  if (supplyId && customerId) {
    const [supply, lead] = await Promise.all([
      prisma.supplyOffer.findUnique({
        where: { id: supplyId },
        select: {
          id: true,
          title: true,
          brand: true,
          model: true,
          listingCode: true,
          party: { select: { name: true } },
        },
      }),
      prisma.customerLead.findUnique({
        where: { id: customerId },
        select: {
          id: true,
          title: true,
          companyName: true,
          contactName: true,
          party: { select: { name: true } },
        },
      }),
    ]);
    if (!supply || !lead) notFound();

    const supplyLabel = supplyDisplayLabel(supply);
    const customerLabel = customerDisplayLabel(lead);
    const supplyMeta = [
      supply.party.name,
      supply.listingCode?.trim() || null,
    ].filter(Boolean);
    const customerMeta = [
      lead.party.name,
      lead.contactName?.trim() || null,
    ].filter(Boolean);

    return (
      <ShellPage
        title="新建洽谈"
        description={`货「${supplyLabel}」× 客「${customerLabel}」`}
      >
        <Link href={`/supplies/${supply.id}`} className="party-back">
          ← 返回货源
        </Link>
        <DealCreateForm
          mode="pair"
          fixedSupply={{
            id: supply.id,
            label: supplyLabel,
            meta: supplyMeta.length > 0 ? supplyMeta.join(" · ") : undefined,
          }}
          fixedCustomer={{
            id: lead.id,
            label: customerLabel,
            meta:
              customerMeta.length > 0 ? customerMeta.join(" · ") : undefined,
          }}
          fromCustomerId={lead.id}
        />
      </ShellPage>
    );
  }

  if (supplyId) {
    const supply = await prisma.supplyOffer.findUnique({
      where: { id: supplyId },
      select: {
        id: true,
        title: true,
        brand: true,
        model: true,
        listingCode: true,
        party: { select: { name: true } },
      },
    });
    if (!supply) notFound();

    const supplyLabel = supplyDisplayLabel(supply);
    const metaParts = [
      supply.party.name,
      supply.listingCode?.trim() || null,
    ].filter(Boolean);

    return (
      <ShellPage title="新建洽谈" description={`从货源「${supplyLabel}」`}>
        <Link href={`/supplies/${supply.id}`} className="party-back">
          ← 返回货源
        </Link>
        <DealCreateForm
          mode="from-supply"
          fixedSupply={{
            id: supply.id,
            label: supplyLabel,
            meta: metaParts.length > 0 ? metaParts.join(" · ") : undefined,
          }}
        />
      </ShellPage>
    );
  }

  const lead = await prisma.customerLead.findUnique({
    where: { id: customerId },
    select: {
      id: true,
      title: true,
      companyName: true,
      contactName: true,
      party: { select: { name: true } },
    },
  });
  if (!lead) notFound();

  const customerLabel = customerDisplayLabel(lead);
  const metaParts = [lead.party.name, lead.contactName?.trim() || null].filter(
    Boolean,
  );

  return (
    <ShellPage title="新建洽谈" description={`从客源「${customerLabel}」`}>
      <Link href={`/customers/${lead.id}`} className="party-back">
        ← 返回客源
      </Link>
      <DealCreateForm
        mode="from-customer"
        fromCustomerId={lead.id}
        fixedCustomer={{
          id: lead.id,
          label: customerLabel,
          meta: metaParts.length > 0 ? metaParts.join(" · ") : undefined,
        }}
      />
    </ShellPage>
  );
}
