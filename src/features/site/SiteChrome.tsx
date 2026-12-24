// Website header and footer (canvas W-Site-*: header.snav and footer.foot).
import { Link, type Href } from 'expo-router';
import { GraduationCap } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useTheme } from '@/theme/ThemeProvider';

import { Wrap } from './parts';
import { SITE_ROUTES, type SitePage } from './routes';

/** Canvas .logo: ink tile with a yellow cap, brand name in 800. */
export function SiteLogo({ inverse }: { inverse?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Link href={SITE_ROUTES.home} accessibilityLabel={t('site.nav.home')}>
      <View className="gap-2.5 flex-row items-center">
        <View
          aria-hidden
          className={cn(
            'h-9 w-9 items-center justify-center rounded-[10px]',
            inverse ? 'bg-accent' : 'bg-inverse',
          )}
        >
          <GraduationCap
            size={20}
            strokeWidth={2}
            color={inverse ? colors['--text-on-accent'] : colors['--accent-primary']}
          />
        </View>
        <Text
          tone={inverse ? 'onInverse' : 'primary'}
          className="font-extrabold text-[18px] leading-[24px]"
        >
          {t('site.brandName')}
        </Text>
      </View>
    </Link>
  );
}

function NavLink({ href, label, current }: { href: Href; label: string; current: boolean }) {
  return (
    <Link
      href={href}
      aria-current={current ? 'page' : undefined}
      className={cn(
        'py-1 font-semibold text-[15px] leading-[22px]',
        current ? 'border-b-2 border-accent text-primary' : 'text-secondary hover:text-primary',
      )}
    >
      {label}
    </Link>
  );
}

export function SiteHeader({ page }: { page?: SitePage }) {
  const { t } = useTranslation();
  const phone = useBreakpoint() === 'phone';
  return (
    <Wrap>
      <View
        accessibilityRole="header"
        className="flex-row flex-wrap items-center gap-x-6 gap-y-2 py-4"
      >
        <View className="mr-auto">
          <SiteLogo />
        </View>
        {phone ? null : (
          <View
            accessibilityRole="menubar"
            aria-label={t('site.nav.menu')}
            className="flex-row flex-wrap items-center gap-x-6 gap-y-2"
          >
            <NavLink
              href={SITE_ROUTES.features}
              label={t('site.nav.features')}
              current={page === 'features'}
            />
            <NavLink
              href={SITE_ROUTES.pricing}
              label={t('site.nav.pricing')}
              current={page === 'pricing'}
            />
            <NavLink href={SITE_ROUTES.demo} label={t('site.nav.demo')} current={page === 'demo'} />
            <NavLink
              href={SITE_ROUTES.contact}
              label={t('site.nav.contact')}
              current={page === 'contact'}
            />
            <NavLink href={SITE_ROUTES.signIn} label={t('site.nav.signIn')} current={false} />
          </View>
        )}
        <Link href={SITE_ROUTES.signup} asChild>
          <Button label={t('site.nav.startTrial')} size="sm" />
        </Link>
      </View>
    </Wrap>
  );
}

function FooterLink({ href, label }: { href: Href; label: string }) {
  return (
    <Link href={href} className="text-[14px] leading-[30px] text-secondary hover:text-primary">
      {label}
    </Link>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ flexGrow: 1, flexBasis: 180, minWidth: 0 }}>
      <Text className="font-bold text-[14px] leading-[30px]">{title}</Text>
      {children}
    </View>
  );
}

export function SiteFooter() {
  const { t } = useTranslation();
  return (
    <View className="border-t border-default pb-8 pt-12">
      <Wrap>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 24 }}>
          <View style={{ flexGrow: 1, flexBasis: 180, minWidth: 0 }} className="gap-2.5">
            <SiteLogo />
            <Text tone="muted" className="text-[14px] leading-[22px]">
              {t('site.brandLine')}
            </Text>
          </View>
          <FooterColumn title={t('site.footer.product')}>
            <FooterLink href={SITE_ROUTES.features} label={t('site.nav.features')} />
            <FooterLink href={SITE_ROUTES.pricing} label={t('site.nav.pricing')} />
            <FooterLink href={SITE_ROUTES.signup} label={t('site.nav.startTrial')} />
            <FooterLink href={SITE_ROUTES.signIn} label={t('site.nav.signIn')} />
          </FooterColumn>
          <FooterColumn title={t('site.footer.company')}>
            <FooterLink href={SITE_ROUTES.demo} label={t('site.nav.demo')} />
            <FooterLink href={SITE_ROUTES.contact} label={t('site.nav.contact')} />
          </FooterColumn>
          <FooterColumn title={t('site.footer.legal')}>
            <FooterLink href={SITE_ROUTES.terms} label={t('site.footer.terms')} />
            <FooterLink href={SITE_ROUTES.privacy} label={t('site.footer.privacy')} />
            <FooterLink href={SITE_ROUTES.refund} label={t('site.footer.refund')} />
          </FooterColumn>
        </View>
        <Text tone="muted" className="mt-7 text-[14px] leading-[22px]">
          {t('site.copyright')}
        </Text>
      </Wrap>
    </View>
  );
}
