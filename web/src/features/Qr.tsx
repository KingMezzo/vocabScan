import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import PhotoCameraOutlined from "@mui/icons-material/PhotoCameraOutlined";
import ImageOutlined from "@mui/icons-material/ImageOutlined";
import ContentPasteOutlined from "@mui/icons-material/ContentPasteOutlined";
import RestartAlt from "@mui/icons-material/RestartAlt";
import { MoreOptions } from "./Visuals";
import type { IScannerControls } from "@zxing/browser";
import { useApp } from "../app/context";
import type { SharedDeck } from "../domain/models";
import { encodeQr, QrCollector } from "../formats/qr";
import { db } from "../data/db";
export function QrDialog({
  open,
  onClose,
  shared,
  onImport,
}: {
  open: boolean;
  onClose: () => void;
  shared?: SharedDeck;
  onImport?: (d: SharedDeck) => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        {shared ? "Liste per QR teilen" : "QR-Liste empfangen"}
      </DialogTitle>
      <DialogContent>
        {open ? <QrContent shared={shared} onImport={onImport} /> : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Schließen</Button>
      </DialogActions>
    </Dialog>
  );
}
function QrContent({
  shared,
  onImport,
}: {
  shared?: SharedDeck;
  onImport?: (d: SharedDeck) => void;
}) {
  const { notify, run } = useApp();
  const [frames, setFrames] = useState<string[]>([]),
    [index, setIndex] = useState(0),
    [svg, setSvg] = useState(""),
    [raw, setRaw] = useState(""),
    [received, setReceived] = useState(0),
    [expected, setExpected] = useState(0),
    [camera, setCamera] = useState(false),
    [restored, setRestored] = useState(false);
  const collector = useRef(new QrCollector()),
    controls = useRef<IScannerControls | undefined>(undefined),
    video = useRef<HTMLVideoElement>(null),
    accepting = useRef(false),
    completed = useRef(false);
  const onImportRef = useRef(onImport);
  useEffect(() => {
    onImportRef.current = onImport;
  }, [onImport]);
  useEffect(() => {
    if (!shared) return;
    let live = true;
    void encodeQr(shared)
      .then((f) => {
        if (live) setFrames(f);
      })
      .catch((e) => notify(e.message));
    return () => {
      live = false;
    };
  }, [shared, notify]);
  useEffect(() => {
    if (!frames[index]) return;
    let live = true;
    void import("@zxing/library").then(({ BrowserQRCodeSvgWriter }) => {
      const el = new BrowserQRCodeSvgWriter().write(frames[index], 360, 360);
      if (live)
        setSvg(
          "data:image/svg+xml;charset=utf-8," +
            encodeURIComponent(new XMLSerializer().serializeToString(el)),
        );
    });
    return () => {
      live = false;
    };
  }, [frames, index]);
  useEffect(() => {
    if (shared) return;
    let live = true;
    void db
      .setting<string[]>("qrFrames", [])
      .then(async (saved) => {
        let restoredDeck: SharedDeck | undefined;
        for (const frame of saved)
          restoredDeck = await collector.current.accept(frame);
        if (live) {
          setReceived(collector.current.received);
          setExpected(collector.current.expected);
          setRestored(true);
          if (restoredDeck) {
            completed.current = true;
            await db.meta.delete("qrFrames");
            onImportRef.current?.(restoredDeck);
          }
        }
      })
      .catch(() => setRestored(true));
    return () => {
      live = false;
    };
  }, [shared]);
  const accept = async (frame: string) => {
    if (accepting.current || completed.current) return;
    accepting.current = true;
    try {
      const deck = await collector.current.accept(frame);
      setReceived(collector.current.received);
      setExpected(collector.current.expected);
      await db.meta.put({ key: "qrFrames", value: collector.current.frames });
      if (deck) {
        completed.current = true;
        controls.current?.stop();
        setCamera(false);
        await db.meta.delete("qrFrames");
        onImport?.(deck);
      }
    } catch (e) {
      notify((e as Error).message);
    } finally {
      accepting.current = false;
    }
  };
  const acceptRef = useRef(accept);
  useEffect(() => {
    acceptRef.current = accept;
  });
  useEffect(() => {
    if (!camera || !video.current) return;
    let live = true;
    void import("@zxing/browser")
      .then(async ({ BrowserQRCodeReader }) => {
        const reader = new BrowserQRCodeReader();
        const c = await reader.decodeFromVideoDevice(
          undefined,
          video.current!,
          (result) => {
            if (result) void acceptRef.current(result.getText());
          },
        );
        if (live) controls.current = c;
        else c.stop();
      })
      .catch(() => {
        notify(
          "Kamera nicht verfügbar. Öffne ein QR-Bild oder füge den Code ein.",
        );
        setCamera(false);
      });
    return () => {
      live = false;
      controls.current?.stop();
    };
  }, [camera, notify]);
  if (shared)
    return (
      <Stack gap={2}>
        {svg ? (
          <img
            src={svg}
            alt={`VocabScan QR-Code ${index + 1} von ${frames.length}`}
            className="qr-image"
          />
        ) : (
          <LinearProgress />
        )}
        <Typography textAlign="center">
          Code {index + 1} von {frames.length}
        </Typography>
        <Stack direction="row" justifyContent="center" gap={2}>
          <Button disabled={index === 0} onClick={() => setIndex(index - 1)}>
            Vorheriger
          </Button>
          <Button
            disabled={index >= frames.length - 1}
            onClick={() => setIndex(index + 1)}
          >
            Nächster
          </Button>
        </Stack>
        <Alert severity="info">
          Empfange alle Codes auf dem anderen Gerät. Lernstände und
          Originalbilder bleiben in deiner ZIP-Sicherung.
        </Alert>
      </Stack>
    );
  return (
    <Stack gap={2}>
      <Typography>
        {expected ? received + " von " + expected : received} Codes empfangen
      </Typography>
      <LinearProgress
        variant="determinate"
        value={expected ? (100 * received) / expected : 0}
      />
      <Button
        startIcon={<PhotoCameraOutlined />}
        variant="contained"
        disabled={!restored}
        onClick={() => setCamera(!camera)}
      >
        {camera ? "Kamera schließen" : "QR-Kamera öffnen"}
      </Button>
      {camera ? (
        <Box
          component="video"
          ref={video}
          autoPlay
          muted
          playsInline
          sx={{ width: "100%", borderRadius: 3 }}
        />
      ) : null}
      <Button
        component="label"
        startIcon={<ImageOutlined />}
        variant="outlined"
      >
        QR-Bild öffnen
        <input
          hidden
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file)
              void run(async () => {
                const { BrowserQRCodeReader } = await import("@zxing/browser");
                const url = URL.createObjectURL(file);
                try {
                  const result =
                    await new BrowserQRCodeReader().decodeFromImageUrl(url);
                  await accept(result.getText());
                } finally {
                  URL.revokeObjectURL(url);
                }
              });
            e.target.value = "";
          }}
        />
      </Button>
      <MoreOptions label="QR-Inhalt einfügen" icon={<ContentPasteOutlined />}>
        <TextField
          label="QR-Inhalt einfügen"
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          multiline
        />
        <Button
          disabled={!raw || !restored}
          onClick={() => void accept(raw.trim())}
        >
          Code übernehmen
        </Button>
      </MoreOptions>
      <Button
        startIcon={<RestartAlt />}
        disabled={!received}
        color="error"
        onClick={() => {
          collector.current = new QrCollector();
          completed.current = false;
          setReceived(0);
          setExpected(0);
          void db.meta.delete("qrFrames");
        }}
      >
        Übertragung neu beginnen
      </Button>
    </Stack>
  );
}
