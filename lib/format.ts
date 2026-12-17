// 화면에 보여 줄 숫자 모양을 정하는 도구

// 10000 → "10,000원"
export function formatWon(amount: number): string {
  return `${amount.toLocaleString("ko-KR")}원`;
}
