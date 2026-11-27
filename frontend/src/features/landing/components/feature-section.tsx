import type { LucideIcon } from 'lucide-react';
import {
  BacklogIcon,
  BoardIcon,
  CalendarIcon,
  RocketIcon,
  SparklesIcon,
  StatusIcon,
} from '../../../assets/icons';
import { useTranslation, type TranslationKey } from '../../../i18n';

interface Feature {
  icon: LucideIcon;
  title: TranslationKey;
  body: TranslationKey;
}

const features: Feature[] = [
  { icon: BacklogIcon, title: 'landing.feature1Title', body: 'landing.feature1Body' },
  { icon: SparklesIcon, title: 'landing.feature2Title', body: 'landing.feature2Body' },
  { icon: BoardIcon, title: 'landing.feature3Title', body: 'landing.feature3Body' },
  { icon: StatusIcon, title: 'landing.feature4Title', body: 'landing.feature4Body' },
  { icon: CalendarIcon, title: 'landing.feature5Title', body: 'landing.feature5Body' },
  { icon: RocketIcon, title: 'landing.feature6Title', body: 'landing.feature6Body' },
];

export function FeatureSection() {
  const { t } = useTranslation();

  return (
    <section
      id="features"
      className="scroll-mt-20 border-t border-border/70 bg-background py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
            {t('landing.featuresEyebrow')}
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-[2.15rem]">
            {t('landing.featuresTitle')}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {t('landing.featuresDescription')}
          </p>
        </div>

        <ul className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <li
                key={feature.title}
                className="group relative overflow-hidden rounded-xl border border-border bg-card p-5 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_14px_34px_-20px_rgba(9,30,66,0.45)]"
              >
                <span className="grid size-9 place-items-center rounded-lg bg-secondary text-secondary-foreground transition-colors group-hover:bg-primary/10 group-hover:text-primary">
                  <Icon width={18} height={18} />
                </span>
                <h3 className="mt-4 font-display text-[15px] font-semibold tracking-tight text-foreground">
                  {t(feature.title)}
                </h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                  {t(feature.body)}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
