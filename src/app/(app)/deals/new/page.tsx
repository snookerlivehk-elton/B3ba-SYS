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

  if (supplyId && customerId) {
    notFound();
  }

  if (supplyId) {
    const supply = await prisma.supplyOffer.findUnique({
      where: { id: supplyId },
      select: { id: true, title: true, brand: true, model: true },
    });
    if (!supply) notFound();

    const customers = await prisma.customerLead.findMany({
      orderBy: [{ updatedAt: "desc" }],
      select: { id: true, title: true, companyName: true, status: true },
      take: 200,
    });

    const supplyLabel = supplyDisplayLabel(supply);

    return (
      <ShellPage title="新建洽谈" description={`从货源「${supplyLabel}」`}>
        <Link href={`/supplies/${supply.id}`} className="party-back">
          ← 返回货源
        </Link>
        <DealCreateForm
          mode="from-supply"
          fixedSupplyId={supply.id}
          supplies={[{ id: supply.id, label: supplyLabel }]}
          customers={customers.map((c) => ({
            id: c.id,
            label: customerDisplayLabel(c),
          }))}
        />
      </ShellPage>
    );
  }

  const lead = await prisma.customerLead.findUnique({
    where: { id: customerId },
    select: { id: true, title: true, companyName: true },
  });
  if (!lead) notFound();

  const supplies = await prisma.supplyOffer.findMany({
    orderBy: [{ updatedAt: "desc" }],
    select: { id: true, title: true, brand: true, model: true },
    take: 200,
  });
  const customers = await prisma.customerLead.findMany({
    orderBy: [{ updatedAt: "desc" }],
    select: { id: true, title: true, companyName: true },
    take: 200,
  });

  const customerLabel = customerDisplayLabel(lead);

  return (
    <ShellPage title="新建洽谈" description={`从客源「${customerLabel}」`}>
      <Link href={`/customers/${lead.id}`} className="party-back">
        ← 返回客源
      </Link>
      <DealCreateForm
        mode="from-customer"
        fixedCustomerId={lead.id}
        supplies={supplies.map((s) => ({
          id: s.id,
          label: supplyDisplayLabel(s),
        }))}
        customers={customers.map((c) => ({
          id: c.id,
          label: customerDisplayLabel(c),
        }))}
      />
    </ShellPage>
  );
}
