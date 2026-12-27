async function postForm(url, key, body, fetchImpl) {
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      "Auth-Key": key,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

export async function lookupUrlhaus(url, key, fetchImpl = fetch) {
  const data = await postForm("https://urlhaus-api.abuse.ch/v1/url/", key, { url }, fetchImpl);
  if (data.query_status === "no_results") return false;
  if (data.query_status === "ok") return true;
  throw new Error("urlhaus");
}

export async function lookupBazaar(hash, key, fetchImpl = fetch) {
  const data = await postForm(
    "https://mb-api.abuse.ch/api/v1/",
    key,
    { query: "get_info", hash },
    fetchImpl,
  );
  if (data.query_status === "hash_not_found") return false;
  if (data.query_status === "ok") return true;
  throw new Error("bazaar");
}

export async function lookupSafeBrowsing(url, key, fetchImpl = fetch) {
  const endpoint = `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(key)}`;
  const response = await fetchImpl(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client: { clientId: "cek-dulu", clientVersion: "0.1" },
      threatInfo: {
        threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
        platformTypes: ["ANY_PLATFORM"],
        threatEntryTypes: ["URL"],
        threatEntries: [{ url }],
      },
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(String(response.status));
  const data = await response.json();
  return Array.isArray(data.matches) && data.matches.length > 0;
}

export async function askUrlLists(url, env = process.env, fetchImpl = fetch) {
  const jobs = [];
  if (env.URLHAUS_AUTH_KEY) jobs.push(lookupUrlhaus(url, env.URLHAUS_AUTH_KEY, fetchImpl));
  if (env.SAFE_BROWSING_KEY) jobs.push(lookupSafeBrowsing(url, env.SAFE_BROWSING_KEY, fetchImpl));
  return settle(jobs);
}

export async function askHashList(hash, env = process.env, fetchImpl = fetch) {
  const jobs = [];
  if (env.MALWAREBAZAAR_AUTH_KEY) jobs.push(lookupBazaar(hash, env.MALWAREBAZAAR_AUTH_KEY, fetchImpl));
  return settle(jobs);
}

async function settle(jobs) {
  if (jobs.length === 0) return { checked: false, hit: false };
  const results = await Promise.allSettled(jobs);
  const fulfilled = results.filter((result) => result.status === "fulfilled");
  if (fulfilled.some((result) => result.value === true)) return { checked: true, hit: true };
  if (fulfilled.length < jobs.length) return { checked: false, hit: false };
  return { checked: true, hit: false };
}
