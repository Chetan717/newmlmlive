import { useState } from "react";

// Re-mount once on a failed preview. Do not rewrite signed URLs or change
// the image used by the editor. An unavailable preview stays a usable card.
function PreviewAttempt({ src, alt, onUnavailable, ...props }) {
  const [attempt, setAttempt] = useState(0);
  if (!src || attempt === 2) {
    return (
      <span role="img" aria-label={alt ? `${alt} preview unavailable` : "Preview unavailable"}
        className="absolute inset-0 flex items-center justify-center bg-muted px-2 text-center text-xs text-muted-foreground">
        Preview unavailable
      </span>
    );
  }
  return <img {...props} key={attempt} src={src} alt={alt} onError={() => {
    if (attempt === 1) onUnavailable?.();
    setAttempt(attempt + 1);
  }} />;
}

export default function TemplatePreview(props) {
  return <PreviewAttempt key={props.src} {...props} />;
}
