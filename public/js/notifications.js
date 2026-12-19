import { get, post } from './api.js';

/** Opened from the Home Screen, where iPhone allows notifications. */
export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

export const isSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export function registerWorker() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
}

/** The service worker, or null if it isn't running within a few seconds. */
const worker = () =>
  Promise.race([navigator.serviceWorker.ready, new Promise((resolve) => setTimeout(() => resolve(null), 3000))]);

async function currentSubscription() {
  const registration = await worker();
  return registration ? registration.pushManager.getSubscription() : null;
}

export const isOn = async () => isSupported() && Notification.permission === 'granted' && Boolean(await currentSubscription());

const toBytes = (text) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (character) => character.charCodeAt(0));

/** Must run from a tap: iPhone only asks for permission in response to one. */
export async function turnOn() {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Notifications are off for Almanac. Turn them on in your phone’s settings, then try again.');
  }
  const { key } = await get('push/key');
  const registration = await worker();
  if (!registration) throw new Error('Reminders couldn’t start. Close Almanac, open it again, then try again.');
  let subscription;
  try {
    subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) });
  } catch {
    throw new Error('This browser couldn’t turn on reminders. On iPhone, open Almanac from your Home Screen and try again.');
  }
  await post('push/subscribe', { subscription: subscription.toJSON() });
}

export async function turnOff() {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await post('push/unsubscribe', { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
}

export const sendTest = () => post('push/test');
