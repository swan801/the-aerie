import {
  createContext,
  useContext,
  type ReactNode,
} from 'react';

import {
  DEFAULT_BRANDING,
  type HouseBranding,
} from '../../branding.ts';

const BrandingContext =
  createContext<HouseBranding>(DEFAULT_BRANDING);

export function BrandingProvider({
  branding,
  children,
}: {
  branding?: Partial<HouseBranding> | null;
  children: ReactNode;
}) {
  const value: HouseBranding = {
    ...DEFAULT_BRANDING,
    ...branding,
  };

  return (
    <BrandingContext.Provider value={value}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding(): HouseBranding {
  return useContext(BrandingContext);
}
