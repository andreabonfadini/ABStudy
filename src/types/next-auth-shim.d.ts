declare module "next-auth" {
  import type { NextAuthConfig, NextAuthResult } from "@auth/core/types";

  export default function NextAuth(
    config: NextAuthConfig
  ): NextAuthResult;
}

declare module "next-auth/jwt" {
  export function getToken(params: {
    req: import("next/server").NextRequest;
    secret?: string;
  }): Promise<Record<string, unknown> | null>;
}
