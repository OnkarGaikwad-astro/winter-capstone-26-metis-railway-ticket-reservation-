import React from "react";

export function VeloRailLogo({ className = "w-9 h-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="VeloRail"
    >
      <rect width="36" height="36" rx="9" fill="#0369A1" />
      {/* Simple flat 2D train body */}
      <rect x="10" y="7.5" width="16" height="15.5" rx="4" fill="#FFFFFF" />
      {/* Windshield */}
      <rect x="12.5" y="10" width="11" height="6" rx="1.5" fill="#0369A1" />
      {/* Headlights */}
      <circle cx="14" cy="19.5" r="1.4" fill="#F59E0B" />
      <circle cx="22" cy="19.5" r="1.4" fill="#F59E0B" />
      {/* Simple rail tracks */}
      <path d="M13 24.5L9.5 29.5" stroke="#BAE6FD" strokeWidth="2" strokeLinecap="round" />
      <path d="M23 24.5L26.5 29.5" stroke="#BAE6FD" strokeWidth="2" strokeLinecap="round" />
      <path d="M11.5 27.5H24.5" stroke="#BAE6FD" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
