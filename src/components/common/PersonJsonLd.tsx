import { memo } from 'react';
import { Helmet } from 'react-helmet-async';
import { SKILL_GROUPS } from '~alias~/lib/profile';

// Every technology listed in the skills section, once each
const KNOWS_ABOUT = [...new Set(SKILL_GROUPS.flatMap((group) => group.items))];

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
