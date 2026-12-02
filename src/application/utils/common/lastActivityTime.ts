let lastActivityTime = Date.now();

export function resetLastActivityTime(): void {
  lastActivityTime = Date.now();
}

export function getLastActivityTime(): number {
  return lastActivityTime;
}
