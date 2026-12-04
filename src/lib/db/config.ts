export function isLoopback(host: string) {
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

export function databaseUrl(value = process.env.DATABASE_URL) {
  const url = URL.parse(value ?? "");
  if (
    !url ||
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname ||
    !url.username ||
    url.searchParams.has("host") ||
    url.pathname.length < 2 ||
    url.hash
  ) {
    throw new Error(
      "Configure DATABASE_URL com a conexão PostgreSQL do Dominar.",
    );
  }

  if (!isLoopback(url.hostname)) {
    url.searchParams.delete("uselibpqcompat");
    url.searchParams.set("sslmode", "verify-full");
  }

  return url.toString();
}
