import React from "react";

export const BAYRAK_RENKLERI = [
  { value: 10, label: "Kırmızı", color: "#dc2626" },
  { value: 20, label: "Turuncu", color: "#f97316" },
  { value: 30, label: "Mavi", color: "#2563eb" },
  { value: 40, label: "Yeşil", color: "#16a34a" },
  { value: 0, label: "Bayraksız", color: "#a1a1aa" },
];

export function BayrakIcon({ renk = 0, size = 16 }) {
  const item =
    BAYRAK_RENKLERI.find((x) => x.value === renk) ?? BAYRAK_RENKLERI[4];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={item.label}
    >
      <title>{item.label}</title>
      <path
        d="M5 21V3"
        stroke={item.color}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M5 4h14l-3 5 3 5H5z"
        fill={renk ? item.color : "none"}
        stroke={item.color}
        strokeWidth="2"
      />
    </svg>
  );
}

export function YaziciIcon({ aktif = true, size = 16 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={aktif ? "#16a34a" : "#a1a1aa"}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={aktif ? "Çıktı alındı" : "Çıktı alınmadı"}
    >
      <title>{aktif ? "Çıktı alındı" : "Çıktı alınmadı"}</title>
      <path d="M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v7H6z" />
      <path d="M17 12h1" />
    </svg>
  );
}
