import React from "react";

interface SurakshaLogoProps {
  variant?: "light" | "dark";
  compact?: boolean;
  subtitle?: string;
}

/**
 * Flat, geometric Suraksha Diagnostics mark & wordmark using explicit hex colors
 * so html2canvas exports crisp vector graphics with zero gradient/glow artifacts.
 */
export function SurakshaLogo({
  variant = "dark",
  compact = false,
  subtitle,
}: SurakshaLogoProps) {
  const primaryText = variant === "light" ? "#FFFFFF" : "#0A3F6B";
  const secondaryText = variant === "light" ? "#CBD5E1" : "#4B5565";
  const shieldFill = variant === "light" ? "#FFFFFF" : "#0A3F6B";
  const crossFill = variant === "light" ? "#0A3F6B" : "#FFFFFF";
  const pulseStroke = "#ED1C24";
  const markSize = compact ? 32 : 36;

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "12px",
      }}
    >
      <svg
        width={markSize}
        height={markSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Suraksha Diagnostics"
        style={{ flexShrink: 0 }}
      >
        <path
          d="M20 3L5.5 9V19.5C5.5 28.4 11.7 36 20 38.2C28.3 36 34.5 28.4 34.5 19.5V9L20 3Z"
          fill={shieldFill}
        />
        <rect x="17.5" y="11" width="5" height="13" rx="1" fill={crossFill} />
        <rect x="13.5" y="15" width="13" height="5" rx="1" fill={crossFill} />
        <path
          d="M10 27.5H15L17.2 24L19.8 30.5L22.5 25.5L24.5 27.5H30"
          stroke={pulseStroke}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div style={{ lineHeight: 1.2 }}>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: "6px",
            fontWeight: 600,
            fontSize: compact ? "16px" : "18px",
            color: primaryText,
            letterSpacing: "0em",
          }}
        >
          <span>Suraksha</span>
          <span style={{ color: variant === "light" ? "#FCA5A5" : "#ED1C24", fontWeight: 500 }}>
            Diagnostics
          </span>
        </div>
        {subtitle && (
          <div
            style={{
              fontSize: "12px",
              fontWeight: 400,
              color: secondaryText,
              marginTop: "2px",
            }}
          >
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}
