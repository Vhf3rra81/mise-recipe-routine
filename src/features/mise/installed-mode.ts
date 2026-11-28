export function installedMode(iosStandalone: boolean, displayModeMatches: boolean): boolean {
  return iosStandalone || displayModeMatches;
}
