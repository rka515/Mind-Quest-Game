import React from 'react';
import { NoxMascot } from './NoxMascot';

export const LoadingScreen: React.FC<{ label?: string }> = ({
  label = 'Calibrating the Secret Vault…',
}) => {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-4 text-center">
      <NoxMascot mood="idle" size="md" />
      <p className="font-display text-base font-semibold text-[var(--accent-gold)]">{label}</p>
    </div>
  );
};
