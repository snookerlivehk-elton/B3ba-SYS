import {
  AppRole,
  CustomerStatus,
  PrismaClient,
  SupplyStatus,
} from "@prisma/client";
import { hashSync } from "bcryptjs";
import { DEFAULT_DOC_TEMPLATES } from "../src/lib/trading/docTemplates";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "demo-pass-change-me";

async function main() {
  const passwordHash = hashSync(DEMO_PASSWORD, 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@demo" },
    update: {
      role: AppRole.SYS_ADMIN,
      passwordHash,
      isActive: true,
      canEdit: true,
      name: "系统管理员",
    },
    create: {
      email: "admin@demo",
      name: "系统管理员",
      role: AppRole.SYS_ADMIN,
      canEdit: true,
      passwordHash,
    },
  });

  const userA = await prisma.user.upsert({
    where: { email: "user-a@demo" },
    update: {
      role: AppRole.USER,
      passwordHash,
      isActive: true,
      canEdit: true,
      name: "业务用户 A",
    },
    create: {
      email: "user-a@demo",
      name: "业务用户 A",
      role: AppRole.USER,
      canEdit: true,
      passwordHash,
    },
  });

  const userB = await prisma.user.upsert({
    where: { email: "user-b@demo" },
    update: {
      role: AppRole.USER,
      passwordHash,
      isActive: true,
      canEdit: true,
      name: "业务用户 B",
    },
    create: {
      email: "user-b@demo",
      name: "业务用户 B",
      role: AppRole.USER,
      canEdit: true,
      passwordHash,
    },
  });

  const userC = await prisma.user.upsert({
    where: { email: "user-c@demo" },
    update: {
      role: AppRole.USER,
      passwordHash,
      isActive: true,
      canEdit: false,
      name: "业务用户 C（唯读）",
    },
    create: {
      email: "user-c@demo",
      name: "业务用户 C（唯读）",
      role: AppRole.USER,
      canEdit: false,
      passwordHash,
    },
  });

  const currencies = [
    { code: "CNY", labelZh: "人民币", labelEn: "Chinese Yuan", sortOrder: 0 },
    { code: "HKD", labelZh: "港币", labelEn: "Hong Kong Dollar", sortOrder: 1 },
    { code: "USD", labelZh: "美元", labelEn: "US Dollar", sortOrder: 2 },
    { code: "USDT", labelZh: "USDT", labelEn: "Tether USD", sortOrder: 3 },
  ];

  for (const c of currencies) {
    await prisma.currencyDict.upsert({
      where: { code: c.code },
      update: { ...c, isActive: true },
      create: { ...c, isActive: true },
    });
  }

  const tradeTerms = [
    { code: "LC", labelZh: "信用证", labelEn: "Letter of Credit", sortOrder: 0 },
    {
      code: "SBLC",
      labelZh: "备用信用证",
      labelEn: "Standby Letter of Credit",
      sortOrder: 1,
    },
    { code: "TT", labelZh: "电汇", labelEn: "Telegraphic Transfer", sortOrder: 2 },
    { code: "COD", labelZh: "货到付款", labelEn: "Cash on Delivery", sortOrder: 3 },
    { code: "预付", labelZh: "预付", labelEn: "Prepaid", sortOrder: 4 },
    { code: "共管", labelZh: "共管", labelEn: "Escrow / Joint Control", sortOrder: 5 },
    { code: "本票", labelZh: "本票", labelEn: "Promissory Note", sortOrder: 6 },
    { code: "USDT", labelZh: "USDT", labelEn: "Tether USD", sortOrder: 7 },
  ];

  for (const t of tradeTerms) {
    await prisma.tradeTermDict.upsert({
      where: { code: t.code },
      update: { ...t, isActive: true },
      create: { ...t, isActive: true },
    });
  }

  // Deactivate legacy stub terms (WeChat/Alipay-era / old cash-OA set)
  await prisma.tradeTermDict.updateMany({
    where: { code: { in: ["CASH", "PREPAID", "OA", "MIXED"] } },
    data: { isActive: false },
  });

  const partySupplier = await prisma.party.upsert({
    where: { id: "00000000-0000-4000-8000-000000000001" },
    update: {
      role: null,
      name: "诚渊供应链",
      contactName: "王经理",
      contactPhone: "+852-90001111",
      contactEmail: "wang@chengyuan.example",
      remarks: "主要货源联络",
      createdByUserId: admin.id,
    },
    create: {
      id: "00000000-0000-4000-8000-000000000001",
      recordCode: "C00001",
      name: "诚渊供应链",
      contactName: "王经理",
      contactPhone: "+852-90001111",
      contactEmail: "wang@chengyuan.example",
      remarks: "主要货源联络",
      createdByUserId: admin.id,
    },
  });

  const partyIntermediary = await prisma.party.upsert({
    where: { id: "00000000-0000-4000-8000-000000000002" },
    update: {
      role: null,
      name: "星河贸易",
      contactName: "李经理",
      contactPhone: "+86-13900000000",
      contactEmail: "li@xinghe.example",
      remarks: null,
      createdByUserId: userA.id,
    },
    create: {
      id: "00000000-0000-4000-8000-000000000002",
      recordCode: "C00002",
      name: "星河贸易",
      contactName: "李经理",
      contactPhone: "+86-13900000000",
      contactEmail: "li@xinghe.example",
      createdByUserId: userA.id,
    },
  });

  async function ensurePartyCreatedLog(args: {
    partyId: string;
    actorUserId: string;
    actorName: string;
    partyName: string;
  }) {
    const existing = await prisma.tradingTimelineEntry.findFirst({
      where: {
        partyId: args.partyId,
        eventType: "CREATED",
        voided: false,
      },
    });
    if (existing) return;
    const createdAt = new Date();
    await prisma.tradingTimelineEntry.create({
      data: {
        subjectType: "PARTY",
        partyId: args.partyId,
        eventType: "CREATED",
        actorUserId: args.actorUserId,
        title: `建立联络人「${args.partyName}」`,
        diff: {
          name: args.partyName,
          createdBy: args.actorName,
        },
        createdAt,
      },
    });
    await prisma.party.update({
      where: { id: args.partyId },
      data: { lastTimelineAt: createdAt },
    });
  }

  await ensurePartyCreatedLog({
    partyId: partySupplier.id,
    actorUserId: admin.id,
    actorName: admin.name || admin.email,
    partyName: partySupplier.name,
  });
  await ensurePartyCreatedLog({
    partyId: partyIntermediary.id,
    actorUserId: userA.id,
    actorName: userA.name || userA.email,
    partyName: partyIntermediary.name,
  });

  const supplyHot = await prisma.supplyOffer.upsert({
    where: { id: "00000000-0000-4000-8000-000000000101" },
    update: {
      partyId: partySupplier.id,
      createdByUserId: userA.id,
      status: SupplyStatus.HOT,
      packageTag: "SPOT",
      title: "现货 · NVIDIA H100-80G 3T · 国内/香港 · 18 万 CNY",
      brand: "NVIDIA",
      model: "H100-80G",
      nicLabel: "3T",
      quantityAvailable: 8,
      moq: 1,
      tradeLocations: ["国内", "香港"],
      paymentMethods: ["TT", "LC"],
      currency: "CNY",
      costMin: 16,
      costMax: 17,
      quoteMin: 18,
      quoteMax: 18,
      offlineCollect: false,
      templateNote: "可验货 · 现货优先",
      isIncomplete: false,
      missingFields: [],
    },
    create: {
      id: "00000000-0000-4000-8000-000000000101",
      recordCode: "S00001",
      partyId: partySupplier.id,
      createdByUserId: userA.id,
      status: SupplyStatus.HOT,
      packageTag: "SPOT",
      title: "现货 · NVIDIA H100-80G 3T · 国内/香港 · 18 万 CNY",
      brand: "NVIDIA",
      model: "H100-80G",
      nicLabel: "3T",
      quantityAvailable: 8,
      moq: 1,
      tradeLocations: ["国内", "香港"],
      paymentMethods: ["TT", "LC"],
      currency: "CNY",
      costMin: 16,
      costMax: 17,
      quoteMin: 18,
      quoteMax: 18,
      offlineCollect: false,
      templateNote: "可验货 · 现货优先",
      isIncomplete: false,
      missingFields: [],
      packages: {
        create: {
          label: "现货",
          moq: 1,
          unitPriceAmount: 18,
          unitPriceQuote: 18,
          currency: "CNY",
          paymentMethod: "TT",
          sortOrder: 0,
        },
      },
    },
  });

  const supplyIncomplete = await prisma.supplyOffer.upsert({
    where: { id: "00000000-0000-4000-8000-000000000102" },
    update: {
      partyId: partyIntermediary.id,
      createdByUserId: userB.id,
      status: SupplyStatus.CURRENT,
      packageTag: "SPOT",
      title: "现货 · A100-40G · 国内",
      brand: null,
      model: "A100-40G",
      nicLabel: null,
      quantityAvailable: 2,
      moq: null,
      tradeLocations: ["国内"],
      paymentMethods: [],
      currency: "CNY",
      costMin: null,
      costMax: null,
      quoteMin: null,
      quoteMax: null,
      offlineCollect: false,
      isIncomplete: true,
      missingFields: [
        "nicLabel",
        "paymentMethods",
        "costMin",
        "quoteMin",
        "templateNote",
      ],
    },
    create: {
      id: "00000000-0000-4000-8000-000000000102",
      recordCode: "S00002",
      partyId: partyIntermediary.id,
      createdByUserId: userB.id,
      status: SupplyStatus.CURRENT,
      packageTag: "SPOT",
      title: "现货 · A100-40G · 国内",
      model: "A100-40G",
      quantityAvailable: 2,
      tradeLocations: ["国内"],
      currency: "CNY",
      offlineCollect: false,
      isIncomplete: true,
      missingFields: [
        "nicLabel",
        "paymentMethods",
        "costMin",
        "quoteMin",
        "templateNote",
      ],
    },
  });

  async function ensureSupplyCreatedLog(args: {
    supplyOfferId: string;
    actorUserId: string;
    actorName: string;
    title: string;
    statusLabel: string;
    partyName: string;
    isIncomplete: boolean;
  }) {
    const existing = await prisma.tradingTimelineEntry.findFirst({
      where: {
        supplyOfferId: args.supplyOfferId,
        eventType: "CREATED",
        voided: false,
      },
    });
    if (existing) return;
    const createdAt = new Date();
    await prisma.tradingTimelineEntry.create({
      data: {
        subjectType: "SUPPLY_OFFER",
        supplyOfferId: args.supplyOfferId,
        eventType: "CREATED",
        actorUserId: args.actorUserId,
        title: `建立货源「${args.title}」（${args.statusLabel} · ${args.partyName}）`,
        diff: {
          title: args.title,
          statusLabel: args.statusLabel,
          partyName: args.partyName,
          isIncomplete: args.isIncomplete,
          createdBy: args.actorName,
        },
        createdAt,
      },
    });
    await prisma.supplyOffer.update({
      where: { id: args.supplyOfferId },
      data: { lastTimelineAt: createdAt },
    });
  }

  await ensureSupplyCreatedLog({
    supplyOfferId: supplyHot.id,
    actorUserId: userA.id,
    actorName: userA.name || userA.email,
    title: supplyHot.title || "（无标题）",
    statusLabel: "热门",
    partyName: partySupplier.name,
    isIncomplete: false,
  });
  await ensureSupplyCreatedLog({
    supplyOfferId: supplyIncomplete.id,
    actorUserId: userB.id,
    actorName: userB.name || userB.email,
    title: supplyIncomplete.title || "（无标题）",
    statusLabel: "在售",
    partyName: partyIntermediary.name,
    isIncomplete: true,
  });

  // Ensure hot offer has a package even on update path
  const hotPkg = await prisma.supplyPricePackage.findFirst({
    where: { supplyOfferId: supplyHot.id },
  });
  if (!hotPkg) {
    await prisma.supplyPricePackage.create({
      data: {
        supplyOfferId: supplyHot.id,
        label: "现货",
        moq: 1,
        unitPriceAmount: 180000,
        currency: "CNY",
        sortOrder: 0,
      },
    });
  }

  console.log("Seeded users:", {
    admin: admin.email,
    userA: userA.email,
    userB: userB.email,
    userC: `${userC.email} (canEdit=false)`,
  });
  console.log("Seeded parties:", {
    partyA: partySupplier.name,
    partyB: partyIntermediary.name,
  });
  const customerReal = await prisma.customerLead.upsert({
    where: { id: "00000000-0000-4000-8000-000000000201" },
    update: {
      partyId: partyIntermediary.id,
      createdByUserId: userA.id,
      status: CustomerStatus.REAL,
      packageTag: "SPOT",
      title: "现货 · NVIDIA H100-80G 3T · 香港",
      tradeLocations: ["香港"],
      brand: "NVIDIA",
      model: "H100-80G",
      nicLabel: "3T",
      paymentMethods: ["TT"],
      currency: "CNY",
      needsOfflineCollect: false,
      templateNote: "实客 · 可验货",
      companyName: "星河科技",
      contactName: "陈总",
      contactPhone: "+86-13800001111",
      isIncomplete: false,
      missingFields: [],
    },
    create: {
      id: "00000000-0000-4000-8000-000000000201",
      recordCode: "D00001",
      partyId: partyIntermediary.id,
      createdByUserId: userA.id,
      status: CustomerStatus.REAL,
      packageTag: "SPOT",
      title: "现货 · NVIDIA H100-80G 3T · 香港",
      tradeLocations: ["香港"],
      brand: "NVIDIA",
      model: "H100-80G",
      nicLabel: "3T",
      paymentMethods: ["TT"],
      currency: "CNY",
      needsOfflineCollect: false,
      templateNote: "实客 · 可验货",
      companyName: "星河科技",
      contactName: "陈总",
      contactPhone: "+86-13800001111",
      isIncomplete: false,
      missingFields: [],
    },
  });

  const customerIncomplete = await prisma.customerLead.upsert({
    where: { id: "00000000-0000-4000-8000-000000000202" },
    update: {
      partyId: partySupplier.id,
      createdByUserId: userB.id,
      status: CustomerStatus.GENERAL,
      packageTag: "FORWARD",
      title: "期货 · 国内",
      tradeLocations: ["国内"],
      brand: null,
      model: null,
      nicLabel: null,
      paymentMethods: [],
      currency: "CNY",
      needsOfflineCollect: false,
      templateNote: null,
      isIncomplete: true,
      missingFields: [
        "brandOrModel",
        "nicLabel",
        "paymentMethods",
        "templateNote",
      ],
    },
    create: {
      id: "00000000-0000-4000-8000-000000000202",
      recordCode: "D00002",
      partyId: partySupplier.id,
      createdByUserId: userB.id,
      status: CustomerStatus.GENERAL,
      packageTag: "FORWARD",
      title: "期货 · 国内",
      tradeLocations: ["国内"],
      currency: "CNY",
      needsOfflineCollect: false,
      isIncomplete: true,
      missingFields: [
        "brandOrModel",
        "nicLabel",
        "paymentMethods",
        "templateNote",
      ],
    },
  });

  async function ensureCustomerCreatedLog(args: {
    customerLeadId: string;
    actorUserId: string;
    actorName: string;
    title: string;
    statusLabel: string;
    partyName: string;
    isIncomplete: boolean;
  }) {
    const existing = await prisma.tradingTimelineEntry.findFirst({
      where: {
        customerLeadId: args.customerLeadId,
        eventType: "CREATED",
        voided: false,
      },
    });
    if (existing) return;
    const createdAt = new Date();
    await prisma.tradingTimelineEntry.create({
      data: {
        subjectType: "CUSTOMER_LEAD",
        customerLeadId: args.customerLeadId,
        eventType: "CREATED",
        actorUserId: args.actorUserId,
        title: `建立客源「${args.title}」（${args.statusLabel} · ${args.partyName}）`,
        diff: {
          title: args.title,
          statusLabel: args.statusLabel,
          partyName: args.partyName,
          isIncomplete: args.isIncomplete,
          createdBy: args.actorName,
        },
        createdAt,
      },
    });
    await prisma.customerLead.update({
      where: { id: args.customerLeadId },
      data: { lastTimelineAt: createdAt },
    });
  }

  await ensureCustomerCreatedLog({
    customerLeadId: customerReal.id,
    actorUserId: userA.id,
    actorName: userA.name || userA.email,
    title: customerReal.title,
    statusLabel: "实客",
    partyName: partyIntermediary.name,
    isIncomplete: false,
  });
  await ensureCustomerCreatedLog({
    customerLeadId: customerIncomplete.id,
    actorUserId: userB.id,
    actorName: userB.name || userB.email,
    title: customerIncomplete.title,
    statusLabel: "一般",
    partyName: partySupplier.name,
    isIncomplete: true,
  });

  for (const t of DEFAULT_DOC_TEMPLATES) {
    await prisma.docTemplate.upsert({
      where: { code: t.code },
      update: {
        nameZh: t.nameZh,
        description: t.description,
        systemPrompt: t.systemPrompt,
        outlineHint: t.outlineHint,
        sortOrder: t.sortOrder,
        isActive: true,
      },
      create: {
        code: t.code,
        nameZh: t.nameZh,
        description: t.description,
        systemPrompt: t.systemPrompt,
        outlineHint: t.outlineHint,
        sortOrder: t.sortOrder,
        isActive: true,
      },
    });
  }

  // Keep RecordCodeCounter ahead of every assigned code (seed + any prior rows).
  async function syncRecordCodeCounter(
    id: "supply" | "customer" | "party",
    prefix: "S" | "D" | "C",
    codes: string[],
  ) {
    let max = 0;
    for (const code of codes) {
      const m = code.match(new RegExp(`^${prefix}(\\d+)$`, "i"));
      if (m) max = Math.max(max, Number.parseInt(m[1], 10));
    }
    const nextValue = max + 1;
    const existing = await prisma.recordCodeCounter.findUnique({ where: { id } });
    await prisma.recordCodeCounter.upsert({
      where: { id },
      create: { id, nextValue },
      update: {
        nextValue: Math.max(existing?.nextValue ?? 1, nextValue),
      },
    });
  }

  const [allParties, allSupplies, allCustomers] = await Promise.all([
    prisma.party.findMany({ select: { recordCode: true } }),
    prisma.supplyOffer.findMany({ select: { recordCode: true } }),
    prisma.customerLead.findMany({ select: { recordCode: true } }),
  ]);
  await syncRecordCodeCounter(
    "party",
    "C",
    allParties.map((r) => r.recordCode),
  );
  await syncRecordCodeCounter(
    "supply",
    "S",
    allSupplies.map((r) => r.recordCode),
  );
  await syncRecordCodeCounter(
    "customer",
    "D",
    allCustomers.map((r) => r.recordCode),
  );

  console.log("Seeded supplies:", {
    hot: supplyHot.title,
    incomplete: supplyIncomplete.id,
  });
  console.log("Seeded customers:", {
    real: customerReal.title,
    incomplete: customerIncomplete.id,
  });
  console.log(
    "Seeded doc templates:",
    DEFAULT_DOC_TEMPLATES.map((t) => t.code).join(", "),
  );
  console.log("Demo password for all seed users:", DEMO_PASSWORD);
  console.log("Currencies: CNY, HKD, USD, USDT");
  console.log(
    "Trade terms: LC, SBLC, TT, COD, 预付, 共管, 本票, USDT",
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
