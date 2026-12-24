// Canvas W-Site-Legal: terms, privacy and refund, one tab each. Each tab has
// its own address (/terms, /privacy, /refund) so footer links land on it.
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';

import { SectionTitle, SiteCard, Wrap } from './parts';
import { SITE_ROUTES, type LegalTab } from './routes';
import { SitePage } from './SitePage';

const TABS: LegalTab[] = ['terms', 'privacy', 'refund'];
const SECTIONS: Record<LegalTab, number> = { terms: 6, privacy: 6, refund: 5 };

export function LegalScreen({ tab }: { tab: LegalTab }) {
  const { t } = useTranslation();
  const phone = useBreakpoint() === 'phone';
  const titles: Record<LegalTab, string> = {
    terms: t('site.footer.terms'),
    privacy: t('site.footer.privacy'),
    refund: t('site.footer.refund'),
  };
  const sections = Array.from({ length: SECTIONS[tab] }, (_, i) => i + 1);

  return (
    <SitePage page="legal">
      <Wrap className={cn('max-w-site-legal', phone ? 'pb-12 pt-8' : 'pb-[72px] pt-12')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 40, alignItems: 'flex-start' }}>
          <View style={{ flexGrow: 1, flexBasis: 240, minWidth: 0 }}>
            <SiteCard className="gap-1.5 p-3">
              <View
                accessibilityRole="tablist"
                aria-label={t('site.legal.nav')}
                className="gap-1.5"
              >
                {TABS.map((key) => {
                  const on = key === tab;
                  return (
                    <Pressable
                      key={key}
                      accessibilityRole="tab"
                      aria-selected={on}
                      onPress={() => router.replace(SITE_ROUTES[key])}
                      className={cn(
                        'min-h-11 justify-center rounded-lg px-3',
                        on ? 'bg-accent' : 'hover:bg-subtle',
                      )}
                    >
                      <Text
                        tone={on ? 'onAccent' : 'secondary'}
                        className="font-semibold text-[14px] leading-[20px]"
                      >
                        {titles[key]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </SiteCard>
          </View>
          <View style={{ flexGrow: 2, flexBasis: 480, minWidth: 0 }} className="gap-[22px]">
            <SectionTitle>{t(`site.legal.${tab}.title`)}</SectionTitle>
            <Text variant="small" tone="muted">
              {t('site.legal.updated')}
            </Text>
            {sections.map((n) => (
              <View key={n} className="gap-1.5">
                <Text
                  accessibilityRole="header"
                  aria-level={3}
                  className="font-bold text-[19px] leading-[26px]"
                >
                  {t(`site.legal.${tab}.s${n}` as 'site.legal.terms.s1')}
                </Text>
                <Text tone="secondary" className="text-site-body">
                  {t(`site.legal.${tab}.p${n}` as 'site.legal.terms.p1')}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </Wrap>
    </SitePage>
  );
}
