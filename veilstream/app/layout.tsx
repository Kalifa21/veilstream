import type { ReactNode } from "react";

export const metadata = {
  title: "VeilStream Browser Spike (P0-6)",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          margin: "2rem",
          background: "#0A0B0F",
          color: "#F4F4F5",
        }}
      >
        {children}
      </body>
    </html>
  );
}
