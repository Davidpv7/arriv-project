import { Linking } from 'react-native';

/** Arriv on the App Store (Australia). Live once the version is released in App Store Connect. */
export const APP_STORE_URL = 'https://apps.apple.com/au/app/id6840443822';

/** Arriv on Google Play. Set once the app passes the closed test and is published. */
export const PLAY_STORE_URL: string | null = null;

export const openStoreLink = (url: string) => {
  void Linking.openURL(url);
};

/** The public site. Its home page links to both stores, so it suits any phone. */
export const WEBSITE_URL = 'https://arrivsocial.com';
