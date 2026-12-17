import posthog from "posthog-js";
import { env } from "@/env";

if (env.NEXT_PUBLIC_POSTHOG_KEY) {
  posthog.init(env.NEXT_PUBLIC_POSTHOG_KEY, {
    api_host: env.NEXT_PUBLIC_POSTHOG_RUTA_PROXY,
    ui_host: env.NEXT_PUBLIC_POSTHOG_UI_HOST,
    defaults: "2026-08-30",
    capture_exceptions: true,
    autocapture: false,
    disable_session_recording: true,
    debug: process.env.NODE_ENV === "development"
  });
}
