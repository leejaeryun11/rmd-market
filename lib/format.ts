// 화면에 보여 줄 숫자 모양을 정하는 도구

// 10000 → "10,000원"
export function formatWon(amount: number): string {
  return `${amount.toLocaleString("ko-KR")}원`;
}

// ISO 날짜 → "2026. 12. 17." (서버와 브라우저가 같게 보이도록 한국 시간으로 고정)
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
}
