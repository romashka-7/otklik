const TOKEN_KEY = 'access_token'

export const tokenStorage = {
  get(): string | null {
    const row = document.cookie.split("; ").find((item) => item.startsWith(`${TOKEN_KEY}=`));

    return row ? decodeURIComponent(row.slice(TOKEN_KEY.length + 1)) : null;
  },

  set(token: string | null, maxAgeSeconds: number) {
    const secure = location.protocol === "https:" ? "; Secure" : "";

    document.cookie = `${TOKEN_KEY}=${token}; Max-Age=${maxAgeSeconds}; Path=/; SameSite=Strict${secure}`
  },

  clear() {
    document.cookie = `${TOKEN_KEY}=; Max-Age=0; Path=/`;
  }
}
