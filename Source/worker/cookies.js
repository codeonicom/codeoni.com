// Reading a cookie from a request.

/*
 * The value of the first cookie with this name that passes the check, or null.
 * A cookie of that name whose value fails the check is skipped, so a later one
 * with the same name can still be found. Without a check, any value that is not empty passes.
 */
export function cookieValue(request, name, isAcceptable = Boolean) {
  const cookies = request.headers.get('Cookie') || '';
  for (const cookie of cookies.split(';')) {
    const [cookieName, value] = cookie.trim().split('=');
    if (cookieName === name && isAcceptable(value)) return value;
  }
  return null;
}
