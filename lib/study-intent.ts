export function isSourceOverviewRequest(question: string) {
  const text = question.trim().toLowerCase();
  const summary =
    /\b(?:summari[sz]e|summary|overview|key ideas|main ideas|key concepts|main concepts|key points|main points|important topics)\b/.test(
      text,
    );
  return (
    summary &&
    (/\b(?:sources?|documents?|notes|materials?|everything)\b/.test(text) ||
      /^(?:please\s+)?(?:summari[sz]e|summary|overview|(?:the\s+)?(?:key|main) (?:ideas|concepts|points))[.!?]*$/.test(
        text,
      ))
  );
}
