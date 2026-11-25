import { JWT } from "@auth/core/jwt";
import NextAuth, { type DefaultSession } from "next-auth";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import CredentialsProvider from "next-auth/providers/credentials";

// Extend session and JWT type declarations to include accessToken
declare module "next-auth" {
  interface Session {
    accessToken?: string;
    email?: string;
    error?: string;
    idToken?: unknown;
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
    idToken?: unknown;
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
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials.password) {
          return null;
        }

        const { username, password } = credentials;

        const DJANGO_API_HOST = process.env.DJANGO_API_HOST;
        const djangoResponse = await fetch(`${DJANGO_API_HOST}/auth/token/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password }),
        });

        if (!djangoResponse.ok) {
          return null;
        }

        const { access, refresh } = await djangoResponse.json();

        // The authorize function must return a user object that will be stored in the JWT
        // In a real app, you'd decode the 'access' JWT to get more user details.
        return {
          id: username, // Or a user ID from the token
          name: username,
          email: null, // Or email from the token
          accessToken: access,
          refreshToken: refresh,
        };
      },
    }),
    MicrosoftEntraID({
      clientId: process.env.NEXT_PUBLIC_AZURE_CLIENT_ID!,
      clientSecret: process.env.NEXT_PUBLIC_AZURE_CLIENT_SECRET!,
      issuer: `https://login.microsoftonline.com/${process.env.NEXT_PUBLIC_AZURE_TENANT_ID}/v2.0`,
      authorization: {
        params: {
          // Add any custom API scopes here if you are querying a custom API registration
          // scope: "openid profile email offline_access User.Read api://306152fc-5a06-4d78-92ee-99cced4218d2/access_as_user",
          scope: "openid profile email offline_access User.Read",
          // scope: "api://306152fc-5a06-4d78-92ee-99cced4218d2/access_as_user",
        },
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, account }) {
      // Initial sign in
      if (account && user) {
        token.id = user.id;
        token.name = user.name;
        token.email = user.email;

        if (account.provider === "microsoft-entra-id") {
          token.accessToken = account.access_token;
          token.expiresAt = account.expires_at
            ? account.expires_at * 1000
            : 0;
          token.idToken = account.id_token;
          token.refreshToken = account.refresh_token;
        } else if (account.provider === "credentials") {
          // The user object is from the authorize function
          token.accessToken = (user as any).accessToken;
          token.refreshToken = (user as any).refreshToken;
        }
        return token;
      }

      // Return previous token if the access token has not expired yet
      if (Date.now() < ((token.expiresAt as number) ?? 0)) {
        return token;
      }

      // Access token has expired, try to update it
      return await refreshAccessToken(token);
    },

    async session({ session, token }) {
      // Pass properties from the JWT token to the client-side session
      session.accessToken = token.accessToken;
      session.email = token.email;
      session.error = token.error;
      session.idToken = token.idToken;
      session.name = token.name;
      if (token.id) {
        session.user.id = token.id as string;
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
    };
  } catch (error) {
    console.error("Failed to refresh access token:", error);
    return {
      ...token,
      error: "RefreshAccessTokenError",
    };
  }
}
