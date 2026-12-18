import { vi } from 'vitest'

// The browser's zone list has 418 entries, and a form that offers them costs about 600 ms
// per mount in jsdom against about 60 ms with one entry (measured on the Profile form).
// Under CPU load that passes the 1 s wait of `findBy*` and the 5 s test timeout. A test
// that does not read the zone list calls this and restores the spy in `afterEach`.
export function fewTimeZones() {
  return vi.spyOn(Intl, 'supportedValuesOf').mockReturnValue(['Europe/Berlin'])
}
