import NextAuth from "next-auth";
import { authOptions } from "@/infra/auth";

// Rutas de Auth.js: /api/auth/signin/google, /api/auth/callback/google, /api/auth/session...
const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
