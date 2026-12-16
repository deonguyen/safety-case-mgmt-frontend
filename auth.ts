import { JWT } from "@auth/core/jwt";
import NextAuth, { type DefaultSession } from "next-auth";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import { ServiceProxy } from "./src/services/service-proxy";

// Extend session and JWT type declarations to include accessToken and user_id
declare module "next-auth" {
  interface Session {
    accessToken?: string;
    email?: string;
    error?: string;
    idToken?: string;
    name?: string;
    user_id?: number | string;
    user: { id?: string; user_id?: number | string } & DefaultSession["user"];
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
    user_id?: number | string;
  }
}

if (!process.env.AUTH_URL && process.env.NEXT_PUBLIC_AUTH_URL) {
  process.env.AUTH_URL = process.env.NEXT_PUBLIC_AUTH_URL;
}

// const ENTRA_API_SCOPE = "openid profile email offline_access api://0703cc04-4aae-486f-a0db-ca610521cf13/access_as_user";
const ENTRA_API_SCOPE = "openid profile email offline_access";

function decodeJwt(token?: string): Record<string, any> | null {
  if (!token) return null;
  try {
    const base64Url = token.split(".")[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = Buffer.from(base64, "base64").toString();
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  trustHost: true,
  secret: "DO_NOT_USE_THIS_SECRET_VALUE",
  providers: [
    MicrosoftEntraID({
      clientId: process.env.NEXT_PUBLIC_AZURE_CLIENT_ID!,
      clientSecret: process.env.NEXT_PUBLIC_AZURE_CLIENT_SECRET!,
      issuer: `https://login.microsoftonline.com/${process.env.NEXT_PUBLIC_AZURE_TENANT_ID}/v2.0`,
      authorization: {
        params: {
          scope: ENTRA_API_SCOPE,
        },
      },
    }),
  ],
  callbacks: {
    async jwt({ token, account, user, trigger, session }) {
      // Handle session update requests triggered from server or client
      if (trigger === "update" && session) {
        const updatedUserId =
          session.user_id ?? session.user?.user_id ?? session.user?.id;
        if (updatedUserId) {
          token.user_id = updatedUserId;
        }
      }

      // Initial sign-in: capture tokens from the OAuth provider account
      if (account) {
        const decoded =
          decodeJwt(account.access_token) || decodeJwt(account.id_token);
        const resolvedEmail =
          user?.email ||
          decoded?.email ||
          decoded?.preferred_username ||
          decoded?.upn;
        const resolvedName = user?.name || decoded?.name;

        token = {
          ...token,
          accessToken: account.access_token,
          expiresAt: account.expires_at ? account.expires_at * 1000 : 0,
          idToken: account.id_token,
          refreshToken: account.refresh_token,
          email: resolvedEmail ?? token.email,
          name: resolvedName ?? token.name,
          error: undefined,
        };

        // Fetch user profile from Django backend immediately once login is successful
        if (
          resolvedEmail &&
          process.env.DJANGO_API_HOST &&
          account.access_token
        ) {
          try {
            ServiceProxy.getUserProfile()
              .then((userProfile) => {
                if (userProfile?.user?.id) {
                  token.user_id = userProfile.user.id;
                }
              })
              .catch((error) => {
                console.error("Failed to fetch user profile on login:", error);
              });
          } catch (e) {
            console.error("Failed to fetch user profile on login:", e);
          }
        }
      }

      // Populate user_id if not yet present in JWT token
      if (!token.user_id) {
        const decoded =
          decodeJwt(token.accessToken) || decodeJwt(token.idToken);
        if (decoded?.user_id) {
          token.user_id = decoded.user_id;
        } else if (user?.id) {
          token.user_id = user.id;
        }

        // Fallback: fetch numeric user ID from Django by email
        const userEmail = token.email || user?.email;
        if (
          !token.user_id &&
          userEmail &&
          process.env.DJANGO_API_HOST &&
          token.accessToken
        ) {
          try {
            const res = await fetch(
              `${process.env.DJANGO_API_HOST}/users/get_user_by_email/?email=${encodeURIComponent(userEmail)}`,
              {
                headers: { Authorization: `Bearer ${token.accessToken}` },
                cache: "no-store",
              },
            );
            if (res.ok) {
              const userData = await res.json();
              if (userData?.id) {
                token.user_id = userData.id;
              }
            }
          } catch (e) {
            console.error("Failed to fetch user_id from backend:", e);
          }
        }
      }

      // If the token has already failed refresh, do not retry repeatedly
      if (token.error) {
        return token;
      }

      // Refresh token proactively 60 seconds before it expires
      const bufferMs = 60 * 1000;
      if (Date.now() < ((token.expiresAt as number) ?? 0) - bufferMs) {
        return token;
      }

      // If token expired, perform refresh token exchange
      return await refreshAccessToken(token);
    },

    async session({ session, token }) {
      // Expose accessToken and idToken to client/server session
      session.accessToken = token.error ? undefined : token.accessToken;
      session.email = token.email;
      session.error = token.error;
      session.idToken = token.error ? undefined : token.idToken;
      session.name = token.name;
      session.user_id = token.user_id;

      if (session.user) {
        session.user.id = token.user_id
          ? String(token.user_id)
          : (token.sub ?? session.user.id);
        session.user.user_id = token.user_id;
        session.user.email = token.email ?? session.user.email;
        session.user.name = token.name ?? session.user.name;
      }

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
        scope: ENTRA_API_SCOPE,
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
      expiresAt: Date.now() + Number(refreshedTokens.expires_in) * 1000,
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
