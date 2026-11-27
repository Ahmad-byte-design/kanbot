import { useTranslation } from '../../../i18n';
import { AiSpotlight } from '../components/ai-spotlight';
import { FeatureSection } from '../components/feature-section';
import { FinalCta } from '../components/final-cta';
import { HowItWorks } from '../components/how-it-works';
import { LandingFooter } from '../components/landing-footer';
import { LandingHeader } from '../components/landing-header';
import { LandingHero } from '../components/landing-hero';

/** Public marketing page at `/`. Signed-in visitors get workspace links. */
export function LandingPage() {
  const { t } = useTranslation();

  return (
    <div className="min-h-svh bg-background">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        {t('landing.skip')}
      </a>

      <LandingHeader />

      <main id="main">
        <LandingHero />
        <FeatureSection />
        <HowItWorks />
        <AiSpotlight />
        <FinalCta />
      </main>

      <LandingFooter />
    </div>
  );
}
