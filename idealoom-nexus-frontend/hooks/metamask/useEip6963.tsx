"use client";

import { useState, useEffect } from "react";
import { EIP6963ProviderDetail } from "./Eip6963Types";

export function useEip6963() {
  const [providers, setProviders] = useState<Map<string, EIP6963ProviderDetail>>(new Map());

  useEffect(() => {
    function handleAnnouncement(event: Event) {
      const customEvent = event as CustomEvent<EIP6963ProviderDetail>;
      const { info, provider } = customEvent.detail;

      setProviders((prev) => {
        const updated = new Map(prev);
        updated.set(info.uuid, { info, provider });
        return updated;
      });
    }

    // Listen for provider announcements
    window.addEventListener("eip6963:announceProvider", handleAnnouncement);

    // Request providers to announce themselves
    window.dispatchEvent(new Event("eip6963:requestProvider"));

    return () => {
      window.removeEventListener("eip6963:announceProvider", handleAnnouncement);
    };
  }, []);

  return Array.from(providers.values());
}

