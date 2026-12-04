import type { AppRole } from "@prisma/client";

export type TradingContext = {
  userId: string;
  email: string;
  name: string | null;
  role: AppRole;
  isSysAdmin: boolean;
  tradingActive: boolean;
};

export type SessionPayload = {
  userId: string;
  email: string;
  role: AppRole;
  name: string | null;
};
