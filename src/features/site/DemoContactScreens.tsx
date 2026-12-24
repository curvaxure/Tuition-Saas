// Canvas W-Site-Demo and W-Site-Contact.
import { Mail, MapPin, Phone } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/components/ui';
import { useBreakpoint } from '@/lib/useBreakpoint';

import { ContactForm, DemoForm } from './LeadForms';
import { Column, Columns, IconTile, Kicker, Lead, PageTitle, SiteCard, Tick, Wrap } from './parts';
import { SitePage } from './SitePage';

function TwoColumns({ left, right }: { left: React.ReactNode; right: React.ReactNode }) {
  const phone = useBreakpoint() === 'phone';
  return (
    <Wrap className={phone ? 'pb-12 pt-8' : 'pb-[72px] pt-12'}>
      <Columns min={340} gap={32} align="start">
        <Column min={340}>{left}</Column>
        <Column min={340}>{right}</Column>
      </Columns>
    </Wrap>
  );
}

export function DemoScreen() {
  const { t } = useTranslation();
  return (
    <SitePage page="demo">
      <TwoColumns
        left={
          <View className="gap-4">
            <Kicker>{t('site.demo.kicker')}</Kicker>
            <PageTitle>{t('site.demo.title')}</PageTitle>
            <Lead>{t('site.demo.lead')}</Lead>
            <Tick>{t('site.demo.tick1')}</Tick>
            <Tick>{t('site.demo.tick2')}</Tick>
            <Tick>{t('site.demo.tick3')}</Tick>
          </View>
        }
        right={<DemoForm />}
      />
    </SitePage>
  );
}

function ContactLine({
  icon,
  tone,
  title,
  text,
}: {
  icon: typeof Phone;
  tone: 'y' | 'b' | 'n';
  title: string;
  text: string;
}) {
  return (
    <View className="flex-row items-center gap-3">
      <IconTile icon={icon} tone={tone} />
      <View className="flex-1">
        <Text className="font-bold">{title}</Text>
        <Text variant="small" tone="muted">
          {text}
        </Text>
      </View>
    </View>
  );
}

export function ContactScreen() {
  const { t } = useTranslation();
  return (
    <SitePage page="contact">
      <TwoColumns
        left={
          <View className="gap-[18px]">
            <Kicker>{t('site.contact.kicker')}</Kicker>
            <PageTitle>{t('site.contact.title')}</PageTitle>
            <Lead>{t('site.contact.lead')}</Lead>
            <SiteCard className="gap-3.5">
              <ContactLine
                icon={Phone}
                tone="y"
                title={t('site.contact.call')}
                text={t('site.contact.callText')}
              />
              <ContactLine
                icon={Mail}
                tone="b"
                title={t('site.contact.email')}
                text={t('site.contact.emailText')}
              />
              <ContactLine
                icon={MapPin}
                tone="n"
                title={t('site.contact.office')}
                text={t('site.contact.officeText')}
              />
            </SiteCard>
            <Text variant="small" tone="muted">
              {t('site.contact.customer')}
            </Text>
          </View>
        }
        right={<ContactForm />}
      />
    </SitePage>
  );
}
