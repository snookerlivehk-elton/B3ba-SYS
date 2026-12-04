import { PrismaClient, AppRole } from "@prisma/client";
import { hashSync } from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "demo-pass-change-me";

async function main() {
  const passwordHash = hashSync(DEMO_PASSWORD, 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@demo" },
    update: { role: AppRole.SYS_ADMIN, passwordHash, isActive: true, name: "系统管理员" },
    create: {
      email: "admin@demo",
      name: "系统管理员",
      role: AppRole.SYS_ADMIN,
      passwordHash,
    },
  });

  const userA = await prisma.user.upsert({
    where: { email: "user-a@demo" },
    update: { role: AppRole.USER, passwordHash, isActive: true, name: "业务用户 A" },
    create: {
      email: "user-a@demo",
      name: "业务用户 A",
      role: AppRole.USER,
      passwordHash,
    },
  });

  const userB = await prisma.user.upsert({
    where: { email: "user-b@demo" },
    update: { role: AppRole.USER, passwordHash, isActive: true, name: "业务用户 B" },
    create: {
      email: "user-b@demo",
      name: "业务用户 B",
      role: AppRole.USER,
      passwordHash,
    },
  });

  const userC = await prisma.user.upsert({
    where: { email: "user-c@demo" },
    update: { role: AppRole.USER, passwordHash, isActive: true, name: "业务用户 C" },
    create: {
      email: "user-c@demo",
      name: "业务用户 C",
      role: AppRole.USER,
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
    { code: "TT", labelZh: "电汇", labelEn: "Telegraphic Transfer", sortOrder: 1 },
    { code: "CASH", labelZh: "现金", labelEn: "Cash", sortOrder: 2 },
    { code: "PREPAID", labelZh: "预付", labelEn: "Prepaid", sortOrder: 3 },
    { code: "OA", labelZh: "记账/账期", labelEn: "Open Account", sortOrder: 4 },
    { code: "MIXED", labelZh: "混合（需备注）", labelEn: "Mixed", sortOrder: 5 },
  ];

  for (const t of tradeTerms) {
    await prisma.tradeTermDict.upsert({
      where: { code: t.code },
      update: { ...t, isActive: true },
      create: { ...t, isActive: true },
    });
  }

  console.log("Seeded users:", {
    admin: admin.email,
    userA: userA.email,
    userB: userB.email,
    userC: userC.email,
  });
  console.log("Demo password for all seed users:", DEMO_PASSWORD);
  console.log("Currencies: CNY, HKD, USD, USDT");
  console.log("Trade terms: LC, TT, CASH, PREPAID, OA, MIXED");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
