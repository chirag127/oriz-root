/**
 * Wi-Fi QR payload. Format: WIFI:T:<WPA|WEP|nopass>;S:<ssid>;P:<password>;H:<true>;;
 * Special characters \ ; , : " are escaped with a backslash.
 * Source: ZXing "Barcode Contents", https://github.com/zxing/zxing/wiki/Barcode-Contents#wi-fi-network-config-android-ios-11
 */

export type WifiSecurity = 'WPA' | 'WEP' | 'nopass';

export interface WifiDetails {
  readonly ssid: string;
  readonly password: string;
  readonly security: WifiSecurity;
  readonly hidden: boolean;
}

function escapeWifi(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

export function buildWifiPayload(details: WifiDetails): string {
  if (details.ssid.trim() === '') throw new Error('Enter the network name (SSID).');
  if (details.security !== 'nopass' && details.password === '') {
    throw new Error('Enter the Wi-Fi password, or choose "No password".');
  }
  const password = details.security === 'nopass' ? '' : `P:${escapeWifi(details.password)};`;
  const hidden = details.hidden ? 'H:true;' : '';
  return `WIFI:T:${details.security};S:${escapeWifi(details.ssid)};${password}${hidden};`;
}
