import { supabase } from "@/integrations/supabase/client";

/**
 * Clé publique VAPID (non secrète) : identifie l'Espace des 2 Rives auprès des
 * services de notifications. La clé privée correspondante est uniquement dans
 * les secrets Supabase (VAPID_PRIVATE_KEY).
 */
export const VAPID_PUBLIC_KEY = "BKBqb4qdCIIAryZOU1lTHUz2yQFL6-pwKpeE6761QKOr36p5O3rduMqud1Nxf2uOhZVIgCV5qHIZxRbhICaFph0";

export type PushState =
  | "unsupported"     // navigateur sans notifications push
  | "ios-install"     // iPhone : il faut d'abord ajouter l'application à l'écran d'accueil
  | "denied"          // l'utilisateur a bloqué les notifications
  | "off"             // possible, pas encore activé
  | "on";             // activé sur cet appareil

const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const urlBase64ToUint8Array = (base64: string) => {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
};

const registration = async () => {
  const existing = await navigator.serviceWorker.getRegistration();
  return existing ?? navigator.serviceWorker.register("/sw.js");
};

export const getPushState = async (): Promise<PushState> => {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return "unsupported";
  if (!("PushManager" in window) || !("Notification" in window)) {
    return isIos() && !isStandalone() ? "ios-install" : "unsupported";
  }
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
};

/** Demande l'autorisation, abonne l'appareil et l'enregistre pour l'utilisateur connecté. */
export const enablePush = async (): Promise<PushState> => {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";
  const reg = await registration();
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    }));
  const json = sub.toJSON();
  const { error } = await supabase.rpc("register_push_subscription", {
    p_endpoint: sub.endpoint,
    p_p256dh: json.keys?.p256dh ?? "",
    p_auth: json.keys?.auth ?? "",
    p_user_agent: navigator.userAgent,
  });
  if (error) throw error;
  return "on";
};

/** Désactive les notifications sur cet appareil. */
export const disablePush = async (): Promise<PushState> => {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await supabase.rpc("unregister_push_subscription", { p_endpoint: sub.endpoint });
    await sub.unsubscribe();
  }
  return "off";
};

/** Demande l'envoi immédiat des notifications en attente (après une publication). */
export const flushPushQueue = () =>
  supabase.functions.invoke("send-push", { body: {} }).catch(() => undefined);
