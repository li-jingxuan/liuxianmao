import type { ReactNode } from "react";
import { GuitarAdvancedShell } from "../../components/guitar-advanced/guitar-advanced-shell";

import {
  GUITAR_ADVANCED_DATA,
  GUITAR_ADVANCED_EXAM,
} from "../../data/guitar-advanced";
import { GuitarAdvancedProviders } from "./providers";

const GuitarAdvancedLayout = ({ children }: { children: ReactNode }) => (
  <GuitarAdvancedProviders>
    <GuitarAdvancedShell
      data={GUITAR_ADVANCED_DATA}
      exam={GUITAR_ADVANCED_EXAM}
    >
      {children}
    </GuitarAdvancedShell>
  </GuitarAdvancedProviders>
);

export default GuitarAdvancedLayout;
