import type { CustomerStatus, PartyRole, SupplyStatus } from "@prisma/client";

export const SUPPLY_STATUS_LABELS: Record<SupplyStatus, string> = {
  CURRENT: "在售",
  HOT: "热门",
  SOLD: "已售",
  CLOSED: "封存",
};

export const CUSTOMER_STATUS_LABELS: Record<CustomerStatus, string> = {
  REAL: "实客",
  GENERAL: "一般",
  ARCHIVED: "封存",
};

export const PARTY_ROLE_LABELS: Record<PartyRole, string> = {
  SUPPLIER: "供货商",
  INTERMEDIARY: "中介人",
};
