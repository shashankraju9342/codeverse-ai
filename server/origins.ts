const appOrigin = new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").origin;
const networkOrigin =
  process.env.NODE_ENV === "development" && process.env.LOCAL_NETWORK_ORIGIN
    ? new URL(process.env.LOCAL_NETWORK_ORIGIN).origin
    : undefined;

// Browsers treat localhost and 127.0.0.1 as separate origins, even on the same port.
const localOrigins: string[] = [];
if (process.env.NODE_ENV === "development") {
  const localURL = new URL(appOrigin);
  if (["localhost", "127.0.0.1"].includes(localURL.hostname)) {
    for (const hostname of ["localhost", "127.0.0.1"]) {
      localURL.hostname = hostname;
      localOrigins.push(localURL.origin);
    }
  }
}

export const trustedOrigins = [
  ...new Set([appOrigin, ...localOrigins, ...(networkOrigin ? [networkOrigin] : [])]),
];
export const authBaseURL = networkOrigin ?? appOrigin;
