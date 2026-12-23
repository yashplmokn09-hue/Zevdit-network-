import React from 'react';

export const BrandMark: React.FC<{ className?: string }> = ({ className = 'h-7 w-7' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="32" height="32" rx="8" className="fill-zinc-950 dark:fill-white" />
    <path
      d="M9 10H23L12.5 22H23"
      strokeWidth="2.8"
      strokeLinecap="square"
      strokeLinejoin="miter"
      className="stroke-white dark:stroke-zinc-950"
    />
    <path
      d="M21 7.5L24.5 11"
      strokeWidth="2"
      strokeLinecap="square"
      className="stroke-orange-500"
    />
  </svg>
);
