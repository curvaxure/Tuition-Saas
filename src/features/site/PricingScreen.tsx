// Canvas W-Site-Pricing: plans with a monthly / yearly toggle, compare table,
// add-on card and billing questions.
import { useQuery } from '@tanstack/react-query';
import { Link } from 'expo-router';
import { Check, PackagePlus, Star } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import { Button, Icon, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { getPublicPlans, type PublicPlan } from '@/services/siteApi';

import {
  Band,
  Column,
  Columns,
  FaqItem,
  IconTile,
  Kicker,
  Lead,
  PageTitle,
  SectionTitle,
  SiteCard,
  Tick,
  Wrap,
} from './parts';
import { compareCell, planFacts, yearlySavingPct } from './planFacts';
import { COMPARE, PLANS, type CompareCell, type Plan } from './plans';
import { SITE_ROUTES } from './routes';
import { SitePage } from './SitePage';

/** Canvas .seg: two-part switch. */
function PeriodSwitch({
  yearly,
  savePct,
  onChange,
}: {
  yearly: boolean;
  savePct: number | null;
  onChange: (v: boolean) => void;
}) {
  const { t } = useTranslation();
  const options = [
    { value: false, label: t('site.pricing.monthly') },
    {
      value: true,
      label:
        savePct === null
          ? t('site.pricing.yearly')
          : t('site.pricing.yearlySave', { pct: savePct }),
    },
  ];
  return (
    <View
      accessibilityRole="radiogroup"
      aria-label={t('site.pricing.period')}
      className="w-seg max-w-full flex-row gap-1 rounded-xl bg-subtle p-1"
    >
      {options.map((option) => {
        const on = option.value === yearly;
        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="button"
            aria-pressed={on}
            onPress={() => onChange(option.value)}
            className={cn(
              'h-9 flex-1 items-center justify-center rounded-lg px-1.5',
              on && 'bg-surface shadow-sm',
            )}
          >
            <Text
              tone={on ? 'primary' : 'muted'}
              numberOfLines={1}
              className="font-semibold text-label"
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function usePublicPlans() {
  return useQuery({
    queryKey: ['site', 'plans'],
    queryFn: getPublicPlans,
    staleTime: 10 * 60 * 1000,
  });
}

function PlanCard({ plan, row, yearly }: { plan: Plan; row?: PublicPlan; yearly: boolean }) {
  const { t } = useTranslation();
  const facts = planFacts(t, plan, row, yearly);
  return (
    <SiteCard emphasis={plan.popular} className="gap-3.5">
      {plan.popular ? (
        <View className="flex-row items-center gap-1.5">
          <Icon icon={Star} size={16} tone="accent" />
          <Text tone="accent" className="font-semibold text-label">
            {t('site.pricing.popular')}
          </Text>
        </View>
      ) : (
        <Text variant="caption"> </Text>
      )}
      <View>
        <Text className="font-bold text-plan">{facts.name}</Text>
        <Text variant="small" tone="muted">
          {facts.audience}
        </Text>
      </View>
      {facts.custom ? (
        <View className="gap-0.5">
          <Text variant="display" className="font-bold">
            {t('site.pricing.talk')}
          </Text>
          <Text variant="small" tone="muted">
            {t('site.pricing.talkNote')}
          </Text>
        </View>
      ) : (
        <View className="gap-0.5">
          <View className="flex-row flex-wrap items-baseline gap-1.5">
            <Text className="font-bold text-price tracking-h2">{facts.price}</Text>
            <Text variant="small" tone="muted">
              {yearly ? t('site.pricing.perYear') : t('site.pricing.perMonth')}
            </Text>
          </View>
          <Text variant="small" tone="muted">
            {yearly ? t('site.pricing.billedYearly') : t('site.pricing.billedMonthly')}
          </Text>
        </View>
      )}
      <View className="gap-0.5 rounded-card bg-accent-soft p-3">
        <Text className="font-bold">{facts.limit}</Text>
        <Text variant="small" tone="secondary">
          {facts.limitNote}
        </Text>
      </View>
      {facts.custom ? (
        <Link href={SITE_ROUTES.demo} asChild>
          <Button label={t('site.pricing.talkSales')} variant="ink" fullWidth />
        </Link>
      ) : (
        <Link href={SITE_ROUTES.signup} asChild>
          <Button
            label={t('site.pricing.trial')}
            variant={plan.popular ? 'primary' : 'outline'}
            fullWidth
          />
        </Link>
      )}
      <View className="gap-2">
        {plan.ticks.map((tick) => (
          <Tick key={tick}>{t(`site.pricing.ticks.${tick}`)}</Tick>
        ))}
      </View>
    </SiteCard>
  );
}

function Cell({ cell }: { cell: CompareCell }) {
  const { t } = useTranslation();
  switch (cell.kind) {
    case 'text':
      return <Text>{cell.value}</Text>;
    case 'word':
      return <Text>{t(`site.pricing.compare.${cell.key}`)}</Text>;
    case 'yes':
      return (
        <View accessible accessibilityLabel={t('site.pricing.compare.included')}>
          <Icon icon={Check} size={16} tone="success" />
        </View>
      );
    case 'no':
      return (
        <Text variant="small" tone="muted">
          {t('site.pricing.compare.notIncluded')}
        </Text>
      );
  }
}

function CompareTable({ rows }: { rows: (PublicPlan | undefined)[] }) {
  const { t } = useTranslation();
  const heads = [
    t('site.pricing.compare.feature'),
    ...PLANS.map((plan, i) => rows[i]?.name.trim() || t(`site.pricing.plans.${plan.key}.name`)),
  ];
  return (
    <SiteCard padded="none">
      <ScrollView horizontal contentContainerClassName="min-w-full">
        <View accessibilityRole="table" style={{ minWidth: 760, flex: 1 }}>
          <View accessibilityRole="row" className="flex-row border-b border-default">
            {heads.map((head, i) => (
              <View key={head} style={{ flex: i === 0 ? 1.6 : 1 }} className="px-3.5 py-2.5">
                <Text
                  accessibilityRole="columnheader"
                  tone="muted"
                  className="font-bold text-caption uppercase tracking-eyebrow"
                >
                  {head}
                </Text>
              </View>
            ))}
          </View>
          {COMPARE.map((row) => (
            <View
              key={row.key}
              accessibilityRole="row"
              className="flex-row border-b border-default"
            >
              <View style={{ flex: 1.6 }} className="justify-center px-3.5 py-3">
                <Text className="font-semibold">{t(`site.pricing.compare.${row.key}`)}</Text>
              </View>
              {row.cells.map((cell, i) => (
                <View key={i} style={{ flex: 1 }} className="justify-center px-3.5 py-3">
                  <Cell cell={compareCell(row.key, cell, PLANS[i]!, rows[i])} />
                </View>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </SiteCard>
  );
}

export function PricingScreen() {
  const { t } = useTranslation();
  const [yearly, setYearly] = useState(false);
  const { data: publicPlans = [] } = usePublicPlans();
  const rows = PLANS.map((plan) => publicPlans.find((p) => p.code === plan.key));
  const savePct = yearlySavingPct(rows);
  return (
    <SitePage page="pricing">
      <Wrap className="items-center gap-5 pb-6 pt-12">
        <Kicker>{t('site.pricing.kicker')}</Kicker>
        <PageTitle center>{t('site.pricing.title')}</PageTitle>
        <View className="max-w-site-copy">
          <Lead center>{t('site.pricing.lead')}</Lead>
        </View>
        <PeriodSwitch yearly={yearly} savePct={savePct} onChange={setYearly} />
        <Text variant="small" tone="muted" className="text-center">
          {savePct === null
            ? t('site.pricing.gstNote')
            : t('site.pricing.yearlyNote', { pct: savePct })}
        </Text>
      </Wrap>
      <Wrap className="pb-14 pt-4">
        <Columns align="start">
          {PLANS.map((plan, i) => (
            <Column key={plan.key}>
              <PlanCard plan={plan} row={rows[i]} yearly={yearly} />
            </Column>
          ))}
        </Columns>
      </Wrap>
      <Band tone="alt">
        <Wrap className="gap-5">
          <SectionTitle>{t('site.pricing.compare.title')}</SectionTitle>
          <CompareTable rows={rows} />
          <SiteCard className="flex-row flex-wrap items-center gap-3.5">
            <IconTile icon={PackagePlus} tone="y" />
            <View style={{ flexGrow: 1, flexBasis: 240 }}>
              <Text className="font-bold">{t('site.pricing.addon.title')}</Text>
              <Text variant="small" tone="muted">
                {t('site.pricing.addon.text')}
              </Text>
            </View>
            <Link href={SITE_ROUTES.contact} asChild>
              <Button label={t('site.pricing.addon.cta')} variant="outline" />
            </Link>
          </SiteCard>
        </Wrap>
      </Band>
      <Band>
        <Wrap className="max-w-site-narrow gap-4">
          <SectionTitle>{t('site.pricing.faq.title')}</SectionTitle>
          {(['1', '2', '3', '4'] as const).map((n) => (
            <FaqItem
              key={n}
              question={t(`site.pricing.faq.q${n}`)}
              answer={t(`site.pricing.faq.a${n}`)}
            />
          ))}
        </Wrap>
      </Band>
    </SitePage>
  );
}
