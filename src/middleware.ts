import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Beschermt organisator-routes en houdt de Supabase-sessie vers.
 * Scorekeeper-routes (/team/...) en API-routes zijn vrij toegankelijk;
 * het geheime token in de URL is daar de autorisatie.
 */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: { name: string; value: string; options: CookieOptions }[]
        ) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pad = request.nextUrl.pathname;
  const isOrganisatorRoute = pad === "/" || pad.startsWith("/tochten");
  if (isOrganisatorRoute && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    return NextResponse.redirect(loginUrl);
  }
  if (pad === "/login" && user) {
    const appUrl = request.nextUrl.clone();
    appUrl.pathname = "/tochten";
    return NextResponse.redirect(appUrl);
  }

  return response;
}

export const config = {
  matcher: ["/", "/login", "/tochten/:path*"],
};
