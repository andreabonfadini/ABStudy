import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";

async function ensureUserFromOAuth(profile: {
  email: string;
  name?: string | null;
  image?: string | null;
}) {
  const { prisma } = await import("./prisma");
  const existing = await prisma.user.findUnique({ where: { email: profile.email } });

  if (existing) {
    return prisma.user.update({
      where: { id: existing.id },
      data: {
        name: existing.name ?? profile.name ?? undefined,
        image: existing.image ?? profile.image ?? undefined,
      },
    });
  }

  return prisma.user.create({
    data: {
      email: profile.email,
      name: profile.name ?? undefined,
      image: profile.image ?? undefined,
      settings: { create: {} },
    },
  });
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  pages: { signIn: "/login" },
  session: { strategy: "jwt" },
  providers: [
    Google,
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const email = credentials.email as string;
        const password = credentials.password as string;

        const { prisma } = await import("./prisma");
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user?.passwordHash) return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        return { id: user.id, email: user.email, name: user.name, image: user.image };
      },
    }),
  ],
  callbacks: {
    async signIn({
      user,
      account,
      profile,
    }: {
      user: { id?: string; email?: string | null; name?: string | null; image?: string | null };
      account?: { provider?: string } | null;
      profile?: { name?: string; picture?: string };
    }) {
      if (account?.provider === "google" && user.email) {
        const googleProfile = profile as { name?: string; picture?: string } | undefined;
        const dbUser = await ensureUserFromOAuth({
          email: user.email,
          name: user.name ?? googleProfile?.name,
          image: user.image ?? googleProfile?.picture,
        });
        user.id = dbUser.id;
      }
      return true;
    },
    jwt({
      token,
      user,
    }: {
      token: { id?: string; name?: string | null; picture?: string | null };
      user?: { id?: string; name?: string | null; image?: string | null };
    }) {
      if (user?.id) {
        token.id = user.id;
        token.name = user.name;
        token.picture = user.image;
      }
      return token;
    },
    session({
      session,
      token,
    }: {
      session: {
        user?: { id?: string; name?: string | null; image?: string | null };
      };
      token: { id?: string; name?: string | null; picture?: string | null };
    }) {
      if (session.user && token.id) {
        session.user.id = token.id;
        session.user.name = token.name ?? session.user.name;
        session.user.image = token.picture ?? session.user.image;
      }
      return session;
    },
  },
});
