// Shared by the Worker and the monitor tests: is a request from a person or from an automated client?

// Automated clients: their failures are kept in the logs but never become GitHub issues.
const BOT_UA = /bot|crawl|spider|slurp|curl|wget|python|httpx|aiohttp|go-http|node-fetch|axios|undici|okhttp|java\/|libwww|scrapy|headless|phantom|puppeteer|playwright|selenium|lighthouse|pagespeed|claude|anthropic|openai|gpt|perplexity|bytespider|facebookexternalhit|preview|uptime|monitor/i;
// Cloud and hosting networks (AWS, Google Cloud, Azure, DigitalOcean, OVH, Hetzner, Linode, Oracle, Alibaba,
// Tencent, Vultr): people do not browse from these; scripts and agents do.
const CLOUD_ASN = new Set([16509, 14618, 8987, 15169, 396982, 19527, 8075, 14061, 16276, 24940, 63949, 31898, 45102, 132203, 20473]);

/** "visitor", "bot" (automated user-agent) or "cloud" (request from a cloud/hosting network). */
export function trafficSource(ua, asn) {
  if (!ua || BOT_UA.test(ua)) return "bot";
  if (CLOUD_ASN.has(Number(asn))) return "cloud";
  return "visitor";
}
