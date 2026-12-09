import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
export function Markdown({ text }: { text: string }) {
  return (
    <Box className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        disallowedElements={["img"]}
        components={{ a: ({ children }) => <span>{children}</span> }}
      >
        {text}
      </ReactMarkdown>
    </Box>
  );
}
export function PageTitle({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <>
      {eyebrow ? <Typography className="eyebrow">{eyebrow}</Typography> : null}
      <Typography variant="h4" component="h1" className="page-title">
        {title}
      </Typography>
      {subtitle ? (
        <Typography color="text.secondary" sx={{ mt: -1, mb: 3 }}>
          {subtitle}
        </Typography>
      ) : null}
    </>
  );
}
export function Confirm({
  open,
  title,
  children,
  onConfirm,
  onClose,
  danger = false,
}: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  onConfirm: () => void;
  onClose: () => void;
  danger?: boolean;
}) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>{children}</DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Abbrechen</Button>
        <Button
          color={danger ? "error" : "primary"}
          variant="contained"
          onClick={onConfirm}
        >
          Bestätigen
        </Button>
      </DialogActions>
    </Dialog>
  );
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
export function speak(
  text: string,
  language: string,
  onError: (s: string) => void,
) {
  if (!("speechSynthesis" in window)) {
    onError("Sprachausgabe ist auf diesem Gerät nicht verfügbar.");
    return;
  }
  const voices = speechSynthesis.getVoices(),
    voice = voices.find(
      (v) => v.localService && v.lang.toLowerCase().startsWith(language),
    );
  if (!voice) {
    onError("Für diese Sprache ist keine lokale Stimme verfügbar.");
    return;
  }
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.onerror = () =>
    onError("Die lokale Sprachausgabe ist gerade nicht verfügbar.");
  speechSynthesis.speak(utterance);
}
