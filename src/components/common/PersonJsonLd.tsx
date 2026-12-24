import { memo } from 'react';
import { Helmet } from 'react-helmet-async';
import { ALSO_USED, JAVA_STACK } from '~alias~/lib/profile';

// The Java stack plus the other tools the skills section lists, once each
const KNOWS_ABOUT = [...new Set([...JAVA_STACK, ...ALSO_USED])];

/** schema.org Person data for search engines. Only facts already shown on the page. */
const PersonJsonLd = memo(function PersonJsonLd({ sameAs }: { sameAs: string[] }) {
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Phạm Công Tuấn',
    alternateName: 'tuanpc',
    jobTitle: 'Java Web Developer',
    knowsAbout: KNOWS_ABOUT,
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
