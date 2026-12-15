const token = (import.meta.env.VITE_LOGO_DEV_TOKEN as string | undefined) || '';

export const LogoService = {
  async getLogoUrl(name: string): Promise<string> {
    try {
      if (!token) return `https://unavatar.io/${encodeURIComponent(name)}`;
      const domain = await this.searchDomain(name);
      const guess = `${name.toLowerCase().trim().replace(/[^a-z0-9]/g, '')}.com`;
      return `https://img.logo.dev/${domain ?? guess}?token=${token}`;
    } catch (e) {
      console.error('Error in LogoService:', e);
      return `https://unavatar.io/${encodeURIComponent(name)}`;
    }
  },
  async searchDomain(name: string): Promise<string | null> {
    try {
      const res = await fetch(`https://api.logo.dev/search?q=${encodeURIComponent(name)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return null;
      const json = await res.json();
      return Array.isArray(json) && json.length > 0 ? json[0].domain : null;
    } catch {
      return null;
    }
  },
};
