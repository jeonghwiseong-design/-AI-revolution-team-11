// 아직 만들지 않은 lib/db 함수 표시용. 함수를 만들면 todo() 호출을 지웁니다.
export function todo(name: string, args?: unknown): never {
  throw new Error(`lib/db ${name}: 아직 만들지 않았어요 (담당: 건호) ${args ? JSON.stringify(args) : ""}`);
}
