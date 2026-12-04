import { compareSync, hashSync } from "bcryptjs";

export function hashPassword(plain: string): string {
  return hashSync(plain, 10);
}

export function verifyPassword(plain: string, passwordHash: string): boolean {
  return compareSync(plain, passwordHash);
}
