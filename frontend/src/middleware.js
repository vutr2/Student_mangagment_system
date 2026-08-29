import { NextResponse } from 'next/server';

const ROLE_HOME = {
  admin: '/admin',
  teacher: '/teacher',
  parent: '/parent',
  student: '/student',
};

export function middleware(request) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get('session')?.value;

  // Unauthenticated → redirect to login
  const PROTECTED_PREFIXES = ['/admin', '/teacher', '/parent', '/student'];
  const isProtected = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));
  if (isProtected && !token) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (token) {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));

      // Profile incomplete → force to /complete-profile (even after re-opening app)
      if (payload.profile_completed === false && !pathname.startsWith('/complete-profile')) {
        return NextResponse.redirect(new URL('/complete-profile', request.url));
      }

      // Already logged in + profile done → skip login/complete-profile pages
      if (pathname === '/login' || pathname.startsWith('/complete-profile')) {
        if (payload.profile_completed !== false) {
          const home = ROLE_HOME[payload.role] ?? '/';
          return NextResponse.redirect(new URL(home, request.url));
        }
      }
    } catch {
      // Malformed token → let it through, cookie will be ignored by API
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/teacher/:path*',
    '/parent/:path*',
    '/student/:path*',
    '/login',
    '/complete-profile',
  ],
};
