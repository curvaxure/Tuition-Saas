// Canvas W-Site-Home: the public landing page.
import { Link } from 'expo-router';
import {
  Award,
  BookOpen,
  Building2,
  Check,
  CircleHelp,
  Clock,
  GraduationCap,
  IndianRupee,
  MessageCircle,
  Network,
  Palette,
  UserRound,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { getClientConfig } from '@/lib/clientConfig';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useTheme } from '@/theme/ThemeProvider';

import { HeroMock } from './HeroMock';
import {
  Band,
  Column,
  Columns,
  FaqItem,
  FeatureCard,
  IconTile,
  Kicker,
  Lead,
  PageTitle,
  SectionTitle,
  SiteCard,
  Tick,
  Wrap,
} from './parts';
import { SITE_ROUTES } from './routes';
import { SitePage } from './SitePage';

function SectionIntro({ kicker, title, lead }: { kicker?: string; title: string; lead?: string }) {
  return (
    <View className="gap-2.5 max-w-site-text">
      {kicker ? <Kicker>{kicker}</Kicker> : null}
      <SectionTitle>{title}</SectionTitle>
      {lead ? <Lead>{lead}</Lead> : null}
    </View>
  );
}

function Hero() {
  const { t } = useTranslation();
  const phone = useBreakpoint() === 'phone';
  return (
    <Wrap className={phone ? 'pb-12 pt-8' : 'pb-[72px] pt-12'}>
      <Columns min={340} gap={32} align="center">
        <Column min={340}>
          <View className="gap-5">
            <Kicker>{t('site.home.kicker')}</Kicker>
            <PageTitle>{t('site.home.title')}</PageTitle>
            <Lead>{t('site.home.lead')}</Lead>
            <View className="flex-row flex-wrap gap-3">
              <Link href={SITE_ROUTES.signup} asChild>
                <Button label={t('site.home.trialCta')} size="lg" />
              </Link>
              <Link href={SITE_ROUTES.demo} asChild>
                <Button label={t('site.home.demoCta')} size="lg" variant="outline" />
              </Link>
            </View>
            <Text variant="small" tone="muted">
              {t('site.home.noCard')}
            </Text>
          </View>
        </Column>
        <Column min={340}>
          <HeroMock />
        </Column>
      </Columns>
    </Wrap>
  );
}

function WhoItIsFor() {
  const { t } = useTranslation();
  const cards = [
    { icon: UserRound, title: 'solo', text: 'soloText', note: 'soloNote' },
    { icon: Building2, title: 'institute', text: 'instituteText', note: 'instituteNote' },
    { icon: Network, title: 'chain', text: 'chainText', note: 'chainNote' },
  ] as const;
  return (
    <Band tone="alt">
      <Wrap className="gap-7">
        <SectionIntro kicker={t('site.home.who.kicker')} title={t('site.home.who.title')} />
        <Columns>
          {cards.map((card) => (
            <Column key={card.title}>
              <SiteCard className="h-full">
                <View className="self-start">
                  <IconTile icon={card.icon} tone="y" />
                </View>
                <Text className="font-bold text-[20px] leading-[26px]">
                  {t(`site.home.who.${card.title}`)}
                </Text>
                <Text tone="secondary" className="text-site-body">
                  {t(`site.home.who.${card.text}`)}
                </Text>
                <Text variant="small" tone="muted" className="mt-auto">
                  {t(`site.home.who.${card.note}`)}
                </Text>
              </SiteCard>
            </Column>
          ))}
        </Columns>
      </Wrap>
    </Band>
  );
}

function Everything() {
  const { t } = useTranslation();
  const items = [
    { icon: Check, key: 'attendance' },
    { icon: Clock, key: 'timetable' },
    { icon: IndianRupee, key: 'fees' },
    { icon: BookOpen, key: 'content' },
    { icon: CircleHelp, key: 'doubts' },
    { icon: MessageCircle, key: 'chat' },
    { icon: Award, key: 'exams' },
    { icon: Palette, key: 'brand' },
  ] as const;
  return (
    <Band>
      <Wrap className="gap-7">
        <SectionIntro
          kicker={t('site.home.everything.kicker')}
          title={t('site.home.everything.title')}
          lead={t('site.home.everything.lead')}
        />
        <Columns>
          {items.map((item) => (
            <Column key={item.key} min={240}>
              <FeatureCard
                icon={item.icon}
                title={t(`site.home.everything.${item.key}`)}
                text={t(`site.home.everything.${item.key}Text`)}
              />
            </Column>
          ))}
        </Columns>
        <Link href={SITE_ROUTES.features} className="font-semibold text-[14px] text-accent">
          {t('site.home.everything.seeAll')}
        </Link>
      </Wrap>
    </Band>
  );
}

function HowItWorks() {
  const { t } = useTranslation();
  const steps = ['one', 'two', 'three'] as const;
  return (
    <Band tone="alt">
      <Wrap className="gap-7">
        <SectionIntro kicker={t('site.home.how.kicker')} title={t('site.home.how.title')} />
        <Columns>
          {steps.map((step, i) => (
            <Column key={step}>
              <SiteCard className="h-full">
                <View className="h-10 w-10 items-center justify-center rounded-full bg-accent">
                  <Text tone="onAccent" className="font-bold text-[18px] leading-[24px]">
                    {String(i + 1)}
                  </Text>
                </View>
                <Text className="font-bold text-[18px] leading-[24px]">
                  {t(`site.home.how.${step}`)}
                </Text>
                <Text tone="secondary" className="text-site-body">
                  {t(`site.home.how.${step}Text`)}
                </Text>
              </SiteCard>
            </Column>
          ))}
        </Columns>
      </Wrap>
    </Band>
  );
}

function YourBrand() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const domain = getClientConfig().appDomain;
  const swatches = ['#2F4FD8', '#FFDA08', '#1B7F45', '#6B3FD1'];
  return (
    <Band>
      <Wrap>
        <Columns min={340} gap={32} align="center">
          <Column min={340}>
            <View className="gap-3.5">
              <Kicker>{t('site.home.brand.kicker')}</Kicker>
              <SectionTitle>{t('site.home.brand.title')}</SectionTitle>
              <Lead>{t('site.home.brand.lead', { domain })}</Lead>
              <Tick>{t('site.home.brand.tick1')}</Tick>
              <Tick>{t('site.home.brand.tick2')}</Tick>
              <Tick>{t('site.home.brand.tick3')}</Tick>
            </View>
          </Column>
          <Column min={340}>
            <View aria-hidden importantForAccessibility="no-hide-descendants">
              <SiteCard className="gap-4">
                <View className="flex-row items-center gap-2">
                  <View
                    className="h-10 w-10 items-center justify-center rounded-lg"
                    style={{ backgroundColor: swatches[0] }}
                  >
                    <GraduationCap size={20} color="#FFFFFF" strokeWidth={2} />
                  </View>
                  <View>
                    <Text className="font-bold">{t('site.home.brand.sample')}</Text>
                    <Text variant="caption" tone="muted">
                      {t('site.home.brand.sampleAddress', { domain })}
                    </Text>
                  </View>
                </View>
                <View className="flex-row gap-2">
                  {swatches.map((c) => (
                    <View key={c} className="h-8 w-8 rounded-full" style={{ backgroundColor: c }} />
                  ))}
                </View>
                <View
                  className="min-h-12 items-center justify-center rounded-xl"
                  style={{ backgroundColor: swatches[0] }}
                >
                  <Text className="font-bold" style={{ color: colors['--bg-base'] }}>
                    {t('site.home.brand.sampleButton')}
                  </Text>
                </View>
              </SiteCard>
            </View>
          </Column>
        </Columns>
      </Wrap>
    </Band>
  );
}

function PricingTeaser() {
  const { t } = useTranslation();
  return (
    <Band tone="alt">
      <Wrap className="items-center gap-5">
        <Kicker>{t('site.home.pricing.kicker')}</Kicker>
        <SectionTitle center>{t('site.home.pricing.title')}</SectionTitle>
        <View className="max-w-[640px]">
          <Lead center>{t('site.home.pricing.lead')}</Lead>
        </View>
        <Link href={SITE_ROUTES.pricing} asChild>
          <Button label={t('site.home.pricing.cta')} size="lg" variant="ink" align="center" />
        </Link>
      </Wrap>
    </Band>
  );
}

function Faq() {
  const { t } = useTranslation();
  const items = ['1', '2', '3', '4'] as const;
  return (
    <Band>
      <Wrap className="max-w-site-narrow gap-5">
        <SectionTitle>{t('site.home.faq.title')}</SectionTitle>
        {items.map((n) => (
          <FaqItem key={n} question={t(`site.home.faq.q${n}`)} answer={t(`site.home.faq.a${n}`)} />
        ))}
      </Wrap>
    </Band>
  );
}

function FinalCta() {
  const { t } = useTranslation();
  return (
    <Band tone="ink">
      <Wrap className="items-center gap-[18px]">
        <SectionTitle center inverse>
          {t('site.home.final.title')}
        </SectionTitle>
        <Lead center inverse>
          {t('site.home.final.lead')}
        </Lead>
        <View className="flex-row flex-wrap justify-center gap-2">
          <Link href={SITE_ROUTES.signup} asChild>
            <Button label={t('site.home.final.trial')} size="lg" />
          </Link>
          <Link href={SITE_ROUTES.demo} asChild>
            <Button label={t('site.home.final.demo')} size="lg" variant="inverseOutline" />
          </Link>
        </View>
      </Wrap>
    </Band>
  );
}

export function LandingScreen() {
  return (
    <SitePage page="home">
      <Hero />
      <WhoItIsFor />
      <Everything />
      <HowItWorks />
      <YourBrand />
      <PricingTeaser />
      <Faq />
      <FinalCta />
    </SitePage>
  );
}
