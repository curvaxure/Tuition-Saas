// Canvas W-Site-Features.
import { Link } from 'expo-router';
import { Building2, GraduationCap, MessageCircle, UserRound } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Text } from '@/components/ui';

import {
  Band,
  Column,
  Columns,
  IconTile,
  Kicker,
  Lead,
  PageTitle,
  SectionTitle,
  SiteCard,
  Wrap,
} from './parts';
import { SITE_ROUTES } from './routes';
import { SitePage } from './SitePage';

const GROUPS = [
  {
    key: 'owner',
    icon: Building2,
    tone: 'y',
    band: 'base',
    items: ['Branches', 'Classes', 'Fees', 'Pay', 'Reports', 'Audit'],
  },
  {
    key: 'teachers',
    icon: GraduationCap,
    tone: 'b',
    band: 'alt',
    items: ['Today', 'Content', 'Quizzes', 'Marks'],
  },
  {
    key: 'students',
    icon: UserRound,
    tone: 'p',
    band: 'base',
    items: ['Home', 'Classroom', 'Doubts', 'Fees'],
  },
  {
    key: 'everyone',
    icon: MessageCircle,
    tone: 'g',
    band: 'alt',
    items: ['Chat', 'Notifications', 'Devices', 'Brand'],
  },
] as const;

export function FeaturesScreen() {
  const { t } = useTranslation();
  const text = (key: string) => t(`site.features.${key}` as 'site.features.title');
  return (
    <SitePage page="features">
      <Wrap className="max-w-site-intro gap-4 pb-10 pt-12">
        <Kicker>{t('site.features.kicker')}</Kicker>
        <PageTitle>{t('site.features.title')}</PageTitle>
        <Lead>{t('site.features.lead')}</Lead>
        <View className="flex-row flex-wrap gap-2">
          <Link href={SITE_ROUTES.signup} asChild>
            <Button label={t('site.features.trial')} />
          </Link>
          <Link href={SITE_ROUTES.pricing} asChild>
            <Button label={t('site.features.pricing')} variant="outline" />
          </Link>
        </View>
      </Wrap>
      {GROUPS.map((group) => (
        <Band key={group.key} tone={group.band}>
          <Wrap className="gap-[22px]">
            <View className="flex-row items-center gap-3.5">
              <IconTile icon={group.icon} tone={group.tone} />
              <SectionTitle>{text(group.key)}</SectionTitle>
            </View>
            <Columns>
              {group.items.map((item) => (
                <Column key={item}>
                  <SiteCard className="h-full gap-1.5">
                    <Text className="font-bold text-site-body">{text(`${group.key}${item}`)}</Text>
                    <Text tone="secondary">{text(`${group.key}${item}Text`)}</Text>
                  </SiteCard>
                </Column>
              ))}
            </Columns>
          </Wrap>
        </Band>
      ))}
    </SitePage>
  );
}
