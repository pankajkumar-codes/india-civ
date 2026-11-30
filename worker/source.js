// Shared by the Worker and the monitor tests: is a request from a person or from an automated client?

// Automated clients: their failures are kept in the logs but never become GitHub issues.
// "bot" only as its own word or a name ending ("Googlebot/2.1", "bingbot"); Cubot phones ("CUBOT_X30",
// "CUBOT NOTE 30") stay visitors.
const BOT_UA = /(?:^|[^a-z])bot\b|[a-z](?<!cu)bot\b|crawl|spider|slurp|curl|wget|python|httpx|aiohttp|go-http|node-fetch|axios|undici|okhttp|java\/|libwww|scrapy|headless|phantom|puppeteer|playwright|selenium|lighthouse|pagespeed|claude|anthropic|openai|gpt|perplexity|bytespider|facebookexternalhit|uptimerobot|pingdom|statuscake/i;
// Cloud and hosting networks (AWS, Google Cloud, Azure, DigitalOcean, OVH, Hetzner, Linode, Oracle, Alibaba,
// Tencent, Vultr): people do not browse from these; scripts and agents do. AS8075 is Azure but also Microsoft's
// office network, so Microsoft staff count as "cloud": their failures stay in the logs but never file an issue.
const CLOUD_ASN = new Set([16509, 14618, 8987, 15169, 396982, 19527, 8075, 14061, 16276, 24940, 63949, 31898, 45102, 132203, 20473]);

/** "visitor", "bot" (automated user-agent) or "cloud" (request from a cloud/hosting network). */
export function trafficSource(ua, asn) {
  if (!ua || BOT_UA.test(ua)) return "bot";
  if (CLOUD_ASN.has(Number(asn))) return "cloud";
  return "visitor";
}
