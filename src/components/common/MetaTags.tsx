import { memo } from 'react';
import { Helmet } from 'react-helmet-async';
import { ENV_VARS } from '~alias~/lib/constants';
import { useLanguageContext } from '~alias~/contexts/LanguageContext';

interface MetaTagsProps {
  title: string;
  description: string;
  keywords?: string;
  canonicalUrl?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogType?: string;
  ogImage?: string;
  twitterCard?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  twitterImage?: string;
}

/**
 * Reusable SEO MetaTags component
 * Optimized with memo to prevent unnecessary re-renders
 */
const MetaTags = memo(function MetaTags({
  title,
  description,
  keywords,
  canonicalUrl,
  ogTitle,
  ogDescription,
  ogType = 'website',
  ogImage,
  twitterCard = 'summary_large_image',
  twitterTitle,
  twitterDescription,
  twitterImage,
}: MetaTagsProps) {
  const { language } = useLanguageContext();
  const origin = typeof window !== 'undefined' ? window.location.origin : ENV_VARS.SITE_URL;
  const canonical = canonicalUrl || (typeof window !== 'undefined' ? window.location.href : '');
  // Default share image: the configured one, else the committed 1200x630 /og.png
  const defaultImage = ENV_VARS.OG_IMAGE_URL || (origin ? `${origin}/og.png` : '');
  const image = ogImage || defaultImage;
  const cardImage = twitterImage || image;

  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      {keywords && <meta name="keywords" content={keywords} />}
      {canonical && <link rel="canonical" href={canonical} />}
      {ogTitle && <meta property="og:title" content={ogTitle} />}
      {ogDescription && <meta property="og:description" content={ogDescription} />}
      {ogType && <meta property="og:type" content={ogType} />}
      <meta property="og:locale" content={language === 'en' ? 'en_US' : 'vi_VN'} />
      <meta property="og:locale:alternate" content={language === 'en' ? 'vi_VN' : 'en_US'} />
      {image && <meta property="og:image" content={image} />}
      {twitterCard && <meta name="twitter:card" content={twitterCard} />}
      {twitterTitle && <meta name="twitter:title" content={twitterTitle} />}
      {twitterDescription && <meta name="twitter:description" content={twitterDescription} />}
      {cardImage && <meta name="twitter:image" content={cardImage} />}
    </Helmet>
  );
});

export default MetaTags;
