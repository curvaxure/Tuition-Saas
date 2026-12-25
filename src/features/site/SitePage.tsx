import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { SiteFooter, SiteHeader } from './SiteChrome';
import type { SitePage as SitePageName } from './routes';

/** A website page: header, the page's sections, footer, all scrolling. */
export function SitePage({ page, children }: { page: SitePageName; children: ReactNode }) {
  return (
    <ScrollView className="flex-1 bg-base" contentContainerClassName="min-h-full">
      <SiteHeader page={page} />
      <View accessibilityRole="main" className="flex-1">
        {children}
      </View>
      <SiteFooter />
    </ScrollView>
  );
}
