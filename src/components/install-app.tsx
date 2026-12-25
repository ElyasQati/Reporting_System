"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useI18n } from "./providers";
import { Button, IconButton } from "./ui";
import { CloseIcon } from "./icons";

type InstallPrompt = Event & {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
};

type InstallNavigator = Navigator & {
  standalone?: boolean;
  install?: () => Promise<unknown>;
};

const dismissedKey = "report-desk-install-dismissed";

export function InstallApp() {
  const { t } = useI18n();
  const [prompt, setPrompt] = useState<InstallPrompt>();
  const [mode, setMode] = useState<"native" | "ios" | "safari">();
  const [dismissed, setDismissed] = useState(false);
  const [instructions, setInstructions] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const browser = navigator as InstallNavigator;
    if ("serviceWorker" in browser)
      void browser.serviceWorker.register("/sw.js").catch(() => {});
    if (browser.standalone || matchMedia("(display-mode: standalone)").matches)
      return;

    try {
      if (sessionStorage.getItem(dismissedKey)) return;
    } catch {
      // Storage can be disabled in private browsing.
    }
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
      setMode("native");
    };
    const onInstalled = () => setDismissed(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    const ios =
      /iPhone|iPad|iPod/.test(browser.userAgent) ||
      (browser.platform === "MacIntel" && browser.maxTouchPoints > 1);
    const timer = window.setTimeout(() => {
      if (ios) setMode("ios");
      else if (typeof browser.install === "function") setMode("native");
      else if (browser.vendor === "Apple Computer, Inc.") setMode("safari");
    }, 650);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(dismissedKey, "1");
    } catch {
      // Dismissal still applies to the current page.
    }
  };

  const install = async () => {
    if (installing) return;
    if (mode !== "native") {
      setInstructions(true);
      return;
    }
    setInstalling(true);
    try {
      if (prompt) await prompt.prompt();
      else await (navigator as InstallNavigator).install?.();
      dismiss();
    } catch {
      setInstructions(true);
    } finally {
      setInstalling(false);
    }
  };

  if (!mode || dismissed) return null;
  return (
    <aside className="install-prompt" aria-label={t("installTitle")}>
      <Image
        src="/app-icon-192.png"
        alt=""
        width={48}
        height={48}
        unoptimized
      />
      <div className="install-copy">
        <strong>{t("installTitle")}</strong>
        <p>
          {t(
            instructions
              ? mode === "ios"
                ? "installIos"
                : mode === "safari"
                  ? "installSafari"
                  : "installFromMenu"
              : "installHint",
          )}
        </p>
        {!instructions && (
          <Button
            type="button"
            variant="primary"
            disabled={installing}
            onClick={() => void install()}
          >
            {t("installApp")}
          </Button>
        )}
      </div>
      <IconButton label={t("close")} onClick={dismiss}>
        <CloseIcon />
      </IconButton>
    </aside>
  );
}
