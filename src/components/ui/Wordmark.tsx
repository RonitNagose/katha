import React from 'react';

interface WordmarkProps {
  variant?: 'dark' | 'light';
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg';
  hideSubtitleOnMobile?: boolean;
}

export const Wordmark: React.FC<WordmarkProps> = ({
  variant = 'dark',
  subtitle,
  size = 'md',
  hideSubtitleOnMobile = false,
}) => {
  const colorClass = variant === 'light' ? 'text-white' : 'text-[#111111]';
  const subColorClass = variant === 'light' ? 'text-white/70' : 'text-[#737373]';
  const sizeClass =
    size === 'lg'
      ? 'text-2xl tracking-[0.34em]'
      : size === 'sm'
        ? 'text-sm tracking-[0.26em]'
        : 'text-base tracking-[0.3em]';

  return (
    <div className="inline-flex flex-col leading-none select-none">
      <span className={`font-serif-editorial font-medium uppercase ${sizeClass} ${colorClass}`}>
        KATHA
      </span>
      {subtitle && (
        <span
          className={`mt-1 text-[10px] tracking-[0.22em] uppercase font-sans-ui ${subColorClass} ${
            hideSubtitleOnMobile ? 'hidden sm:block' : ''
          }`}
        >
          {subtitle}
        </span>
      )}
    </div>
  );
};
