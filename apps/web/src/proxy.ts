import { NextResponse, type NextRequest } from 'next/server';

// Sends /api to the backend. The address is read at run time, so one image works in every environment.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  return NextResponse.rewrite(new URL(pathname + search, process.env.API_URL ?? 'http://127.0.0.1:4000'));
}

export const config = { matcher: '/api/:path*' };
