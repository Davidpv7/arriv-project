import type { ErrorEvent } from '@sentry/react-native';

/**
 * What a crash report may contain. Everything not named here is dropped, so a new
 * Sentry version can't start sending something we haven't agreed to. The privacy policy
 * and store/submission.md describe this list: change them together.
 */
const CONTEXT_FIELDS: Record<string, readonly string[]> = {
  device: ['model', 'model_id', 'family', 'manufacturer', 'brand', 'arch', 'simulator'],
  os: ['name', 'version'],
  browser: ['name', 'version'],
  app: ['app_version', 'app_build', 'app_identifier', 'in_foreground'],
  react_native_context: ['react_native_version', 'expo_sdk_version', 'js_engine', 'fabric'],
  ota_updates: ['update_id', 'channel', 'runtime_version', 'is_embedded_launch'],
};

const TAGS = [
  'event.origin',
  'hermes',
  'expo.updates.update_id',
  'expo.updates.channel',
  'expo.updates.emergency_launch',
] as const;

const MAX_MESSAGE = 300;

/**
 * Removes anything personal from an error message: links (Backpack and chat links are
 * signed), emails, sign-in tokens, account IDs, handles, long numbers (passport, phone)
 * and the rejected value Postgres repeats back ("invalid input syntax for …: "value"").
 */
export function scrubText(text: string): string {
  return text
    .replace(/(invalid input (?:syntax|value) for [^:]*: ).*/gis, '$1[value]')
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s"'<>)]+/gi, '[link]')
    .replace(/[^\s@"'<>(]+@[^\s@"'<>)]+\.[^\s@"'<>),]+/g, '[email]')
    .replace(/\beyJ[\w-]+(?:\.[\w-]+)*/g, '[token]')
    .replace(/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi, '[id]')
    .replace(/(^|[\s"'(])@[a-z0-9_.]{2,}/gi, '$1[handle]')
    .replace(/\b(?=\w*\d\w*\d\w*\d)(?=\w*[A-Z])[A-Z0-9]{7,}\b/g, '[code]')
    .replace(/\+?\d(?:[\s-]?\d){5,}/g, '[number]')
    .slice(0, MAX_MESSAGE);
}

function pick(source: object, fields: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(Object.entries(source).filter(([key]) => fields.includes(key)));
}

/** A file in the bundle, without the query a web address might carry. */
function scrubPath(path: string | undefined): string | undefined {
  return path?.split(/[?#]/)[0];
}

/** Builds the report that leaves the device: only the fields listed in this file. */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  const contexts = Object.fromEntries(
    Object.entries(CONTEXT_FIELDS).flatMap(([name, fields]) => {
      const context = event.contexts?.[name];
      return context ? [[name, pick(context, fields)]] : [];
    }),
  );

  return {
    type: undefined,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: event.level,
    release: event.release,
    dist: event.dist,
    environment: event.environment,
    sdk: event.sdk,
    debug_meta: event.debug_meta,
    message: event.message === undefined ? undefined : scrubText(event.message),
    exception: event.exception && {
      values: event.exception.values?.map(({ type, value, mechanism, stacktrace }) => ({
        type,
        value: value === undefined ? undefined : scrubText(value),
        mechanism: mechanism && { type: mechanism.type, handled: mechanism.handled },
        stacktrace: stacktrace && {
          frames: stacktrace.frames?.map(({ vars: _vars, ...frame }) => ({
            ...frame,
            filename: scrubPath(frame.filename),
            abs_path: scrubPath(frame.abs_path),
          })),
        },
      })),
    },
    contexts,
    tags: event.tags && (pick(event.tags, TAGS) as ErrorEvent['tags']),
    // `id` is Sentry's random ID for this installation, never the account. The address
    // stops Sentry using the real one (and the location it implies).
    user: { id: event.user?.id, ip_address: '0.0.0.0' },
  };
}
