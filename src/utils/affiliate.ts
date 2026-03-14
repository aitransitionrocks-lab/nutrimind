/**
 * Generates an Amazon.de affiliate link for a given ASIN.
 * Uses NEXT_PUBLIC_AMAZON_ASSOCIATE_TAG env var or falls back to "nutrimind-20".
 */
export function generateAmazonAffiliateLink(asin: string): string {
  const tag =
    process.env.NEXT_PUBLIC_AMAZON_ASSOCIATE_TAG || 'nutrimind-20';
  return `https://www.amazon.de/dp/${asin}/ref=nosim?tag=${tag}`;
}
