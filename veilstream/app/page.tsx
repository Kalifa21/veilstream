"use client";

import dynamic from "next/dynamic";

const SpikeClient = dynamic(() => import("./spike-client").then((m) => m.SpikeClient), {
  ssr: false,
  loading: () => <p>Loading browser spike...</p>,
});

export default function Page() {
  return <SpikeClient />;
}
