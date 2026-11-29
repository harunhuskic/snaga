import { z } from "zod";
import { extractRecipe, safeRecipeUrl } from "../src/recipe-import";

// Edge functions are bundled, so the shared parser in ../src resolves without Node ESM extension rules.
export const config = { runtime: "edge" };

const limit = 2 * 1024 * 1024;
const dohAnswer = z.object({ Answer: z.array(z.object({ type: z.number(), data: z.string() })).optional() });

const privateV6 = (ip: string) => {
  const v = ip.toLowerCase();
  if (v === "::" || v === "::1" || /^f[cd]/.test(v) || /^fe[89ab]/.test(v) || v.startsWith("ff")) return true;
  const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  return mapped ? isPrivateV4(mapped[1]) : false;
};
function isPrivateV4(ip: string) {
  try {
    safeRecipeUrl(`https://${ip}/`);
    return false;
  } catch {
    return true;
  }
}
/** Resolve the host over DNS-over-HTTPS and refuse names that point into private networks (fails closed). */
async function assertPublicDns(host: string, signal: AbortSignal) {
  for (const type of ["A", "AAAA"] as const) {
    const response = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`, {
      signal,
      headers: { Accept: "application/dns-json" },
    });
    if (!response.ok) throw new Error("Could not verify the recipe website's address.");
    const answers = dohAnswer.parse(await response.json()).Answer ?? [];
    for (const { type: rr, data } of answers) {
      if ((rr === 1 && isPrivateV4(data)) || (rr === 28 && privateV6(data))) throw new Error("Private addresses are not allowed.");
    }
  }
}

export async function GET(request: Request): Promise<Response> {
  const incoming = new URL(request.url);
  const origin = request.headers.get("origin");
  const headers = { "Cache-Control": "no-store", "Vary": "Origin", "X-Content-Type-Options": "nosniff" };
  if (origin && origin !== incoming.origin) return Response.json({ error: "Cross-origin requests are not allowed." }, { status: 403, headers });
  if (request.headers.get("sec-fetch-site") === "cross-site") return Response.json({ error: "Cross-site requests are not allowed." }, { status: 403, headers });
  try {
    const raw = incoming.searchParams.get("url");
    if (!raw || raw.length > 2048) throw new Error("Provide a recipe link up to 2,048 characters.");
    let url = safeRecipeUrl(raw);
    const signal = AbortSignal.timeout(5000);
    // shortcut: DNS is checked via DNS-over-HTTPS before each request, but a rebinding race between that lookup and fetch remains; use a DNS-pinned Node fetch if this ever handles untrusted bulk traffic.
    for (let redirects = 0; redirects <= 3; redirects++) {
      await assertPublicDns(url.hostname, signal);
      const response = await fetch(url, { signal, redirect: "manual", headers: { Accept: "text/html, application/xhtml+xml", "Accept-Encoding": "identity" } });
      if (response.status >= 300 && response.status < 400) {
        await response.body?.cancel();
        const location = response.headers.get("location");
        if (!location || redirects === 3) throw new Error("Too many redirects or missing destination.");
        url = safeRecipeUrl(new URL(location, url).href);
        continue;
      }
      if (!response.ok) { await response.body?.cancel(); throw new Error("The recipe website could not be loaded."); }
      if (!response.headers.get("content-type")?.toLowerCase().includes("html")) { await response.body?.cancel(); throw new Error("The link must point to an HTML recipe page."); }
      if (Number(response.headers.get("content-length")) > limit) { await response.body?.cancel(); throw new Error("Recipe page is larger than 2 MB."); }
      if (!response.body) throw new Error("The recipe page is empty.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let bytes = 0, html = "";
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          bytes += chunk.value.byteLength;
          if (bytes > limit) throw new Error("Recipe page is larger than 2 MB.");
          html += decoder.decode(chunk.value, { stream: true });
        }
        html += decoder.decode();
      } finally { await reader.cancel(); }
      const recipe = extractRecipe(html);
      if (!recipe) throw new Error("No supported Recipe JSON-LD found. Enter the recipe manually.");
      return Response.json(recipe, { headers });
    }
    throw new Error("The recipe could not be loaded.");
  } catch (cause) {
    const timeout = cause instanceof Error && (cause.name === "TimeoutError" || cause.name === "AbortError");
    return Response.json({ error: timeout ? "Recipe import timed out after 5 seconds." : cause instanceof Error && !(cause instanceof TypeError) ? cause.message : "Recipe import failed. Check the link or enter ingredients manually." }, { status: timeout ? 504 : 400, headers });
  }
}
