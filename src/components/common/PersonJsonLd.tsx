import { memo } from 'react';
import { Helmet } from 'react-helmet-async';

/** schema.org Person data for search engines. Only facts already shown on the page. */
const PersonJsonLd = memo(function PersonJsonLd({ sameAs }: { sameAs: string[] }) {
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Phạm Công Tuấn',
    alternateName: 'tuanpc',
    jobTitle: 'Java Web Developer',
    url: window.location.origin,
    sameAs: sameAs.filter(Boolean),
  };
  return (
    <Helmet>
      <script type="application/ld+json">{JSON.stringify(person)}</script>
    </Helmet>
  );
});

export default PersonJsonLd;
