import { SITE } from '../config/site';

/**
 * Emits accurate structured data matching the site's real monetization model:
 * - paid / hybrid -> Product JSON-LD with exact two-decimal price Offer
 * - affiliate / ads / leadgen -> Free WebApplication JSON-LD (never emits a fake paid offer!)
 */
export function buildHomeJsonLd() {
  const isPaid = SITE.monetization === 'paid' || SITE.monetization === 'hybrid';

  if (isPaid) {
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: SITE.productName,
        description: SITE.description,
        image: `${SITE.url}/og-cover.png`,
        sku: `${SITE.slug.toUpperCase()}-PRO-LIFETIME`,
        brand: { '@type': 'Brand', name: SITE.name },
        offers: {
          '@type': 'Offer',
          price: SITE.priceUsd.toFixed(2),
          priceCurrency: 'USD',
          priceValidUntil: '2027-12-31',
          availability: 'https://schema.org/InStock',
          url: `${SITE.url}${SITE.primaryCtaHref}`,
          hasMerchantReturnPolicy: {
            '@type': 'MerchantReturnPolicy',
            applicableCountry: 'US',
            returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
            merchantReturnDays: 14,
            returnMethod: 'https://schema.org/ReturnByMail',
            returnFees: 'https://schema.org/FreeReturn',
          },
          shippingDetails: {
            '@type': 'OfferShippingDetails',
            shippingRate: { '@type': 'MonetaryAmount', value: '0', currency: 'USD' },
            shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'US' },
            deliveryTime: {
              '@type': 'ShippingDeliveryTime',
              handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 0, unitCode: 'DAY' },
              transitTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 0, unitCode: 'DAY' },
            },
          },
        },
      },
    ];
  }

  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: SITE.name,
      description: SITE.description,
      url: `${SITE.url}/`,
      image: `${SITE.url}/og-cover.png`,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Any (Browser-Based)',
      offers: {
        '@type': 'Offer',
        price: '0.00',
        priceCurrency: 'USD',
      },
    },
  ];
}
