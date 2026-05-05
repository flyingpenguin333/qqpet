interface SpeechBubbleProps {
  text: string | null;
}

export function SpeechBubble({ text }: SpeechBubbleProps) {
  if (!text) return null;
  return (
    <div className="speech-bubble">
      <p>{text}</p>
    </div>
  );
}
