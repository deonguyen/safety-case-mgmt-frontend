import { JWT } from "@auth/core/jwt";
import NextAuth, { type DefaultSession } from "next-auth";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";

// Extend session and JWT type declarations to include accessToken
declare module "next-auth" {
  interface Session {
    accessToken?: string;
    email?: string;
    error?: string;
    idToken?: string;
    name?: string;
    user: { id?: string } & DefaultSession["user"];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    accessToken?: string;
    email?: string;
    error?: string;
    expiresAt?: number;
    idToken?: string;
    name?: string;
    refreshToken?: string;
  }
}

if (!process.env.AUTH_URL && process.env.NEXT_PUBLIC_AUTH_URL) {
  process.env.AUTH_URL = process.env.NEXT_PUBLIC_AUTH_URL;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: "DO_NOT_USE_THIS_SECRET_VALUE",
  providers: [
    MicrosoftEntraID({
      clientId: process.env.NEXT_PUBLIC_AZURE_CLIENT_ID!,
      clientSecret: process.env.NEXT_PUBLIC_AZURE_CLIENT_SECRET!,
      issuer: `https://login.microsoftonline.com/${process.env.NEXT_PUBLIC_AZURE_TENANT_ID}/v2.0`,
      authorization: {
        params: {
          // Add any custom API scopes here if you are querying a custom API registration
          // scope: "openid profile email offline_access User.Read api://306152fc-5a06-4d78-92ee-99cced4218d2/access_as_user",
          // scope: "openid profile email offline_access User.Read api://0703cc04-4aae-486f-a0db-ca610521cf13/.default",
          scope: "openid profile email offline_access api://0703cc04-4aae-486f-a0db-ca610521cf13/access_as_user",
        },
      },
    }),
  ],
  callbacks: {
    async jwt({ token, account }) {
      // Initial sign-in: capture tokens from the OAuth provider account
      if (account) {
        return {
          ...token,
          accessToken: account.access_token,
          expiresAt: account.expires_at ? account.expires_at * 1000 : 0,
          idToken: account.id_token,
          refreshToken: account.refresh_token,
          error: undefined,
        };
      }

      // If token is still valid, return it as-is
      if (Date.now() < ((token.expiresAt as number) ?? 0)) {
        return token;
      }

      // If token expired, perform refresh token exchange
      return await refreshAccessToken(token);
    },

    async session({ session, token }) {
      // Expose accessToken and idToken to client/server session
      session.accessToken = token.accessToken;
      session.email = token.email;
      session.error = token.error;
      session.idToken = token.idToken;
      session.name = token.name;

      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
});

/**
 * Handles silent token refresh when accessToken has expired
 */
async function refreshAccessToken(token: JWT) {
  if (!token.refreshToken) {
    return {
      ...token,
      error: "RefreshAccessTokenError",
    };
  }

  try {
    const tenantId = process.env.NEXT_PUBLIC_AZURE_TENANT_ID;
    const url = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.NEXT_PUBLIC_AZURE_CLIENT_ID!,
        client_secret: process.env.NEXT_PUBLIC_AZURE_CLIENT_SECRET!,
        grant_type: "refresh_token",
        refresh_token: token.refreshToken,
        scope: "openid profile email offline_access User.Read",
      }),
    });

    const refreshedTokens = await response.json();

    if (!response.ok) {
      throw refreshedTokens;
    }

    return {
      ...token,
      accessToken: refreshedTokens.access_token,
      idToken: refreshedTokens.id_token ?? token.idToken,
      expiresAt: Date.now() + refreshedTokens.expires_in * 1000,
      refreshToken: refreshedTokens.refresh_token ?? token.refreshToken,
      error: undefined,
    };
  } catch (error) {
    console.error("Failed to refresh access token:", error);
    return {
      ...token,
      error: "RefreshAccessTokenError",
    };
  }
}
