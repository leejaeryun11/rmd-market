// 원본 영상 보관 기간 규칙 (PRD 7번: 원본 영상은 업로드하고 30일이 지나면 자동으로 지운다)

export const RETENTION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

// 이 시각보다 먼저 올린 영상은 지운다
export function retentionCutoff(now: Date, days = RETENTION_DAYS): Date {
  return new Date(now.getTime() - days * DAY_MS);
}

// 올린 지 보관 기간이 지났는지 (날짜를 읽을 수 없으면 지우지 않는다)
export function isExpired(createdAt: string, now: Date, days = RETENTION_DAYS): boolean {
  const t = new Date(createdAt).getTime();
  return Number.isFinite(t) && t < retentionCutoff(now, days).getTime();
}
