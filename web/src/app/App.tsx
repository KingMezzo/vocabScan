import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AppBar,
  Box,
  Button,
  Chip,
  CircularProgress,
  CssBaseline,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Snackbar,
  ThemeProvider,
  Toolbar,
  Typography,
  createTheme,
  useMediaQuery,
} from "@mui/material";
import AutoStories from "@mui/icons-material/AutoStories";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import LibraryBooksOutlined from "@mui/icons-material/LibraryBooksOutlined";
import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
import BarChartOutlined from "@mui/icons-material/BarChartOutlined";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import { useLiveQuery } from "dexie-react-hooks";
import { useRegisterSW } from "virtual:pwa-register/react";
import { db } from "../data/db";
import { defaultSettings } from "../domain/models";
import type { Session } from "../domain/learning";
import { AppContext } from "./context";
import { Library, DeckView } from "../features/Library";
import { Learn } from "../features/Learn";
import { Import } from "../features/Import";
import { Insights, Settings } from "../features/Insights";
const tabs = [
  { path: "learn", label: "Lernen", icon: <SchoolOutlined /> },
  { path: "library", label: "Bibliothek", icon: <LibraryBooksOutlined /> },
  { path: "import", label: "KI-Import", icon: <AutoAwesomeOutlined /> },
  { path: "insights", label: "Fortschritt", icon: <BarChartOutlined /> },
  { path: "settings", label: "Einstellungen", icon: <SettingsOutlined /> },
];
const routeNow = () => location.hash.replace(/^#\/?/, "") || "learn";
export default function App() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const [route, setRoute] = useState(routeNow),
    [message, notify] = useState(""),
    [busy, setBusy] = useState(false),
    [online, setOnline] = useState(navigator.onLine),
    [cachedReady, setCachedReady] = useState(false),
    [welcomed, setWelcomed] = useState<boolean>();
  const lock = useRef(false),
    systemDark = useMediaQuery("(prefers-color-scheme: dark)");
  const data = useLiveQuery(() => db.snapshot()),
    settings = useLiveQuery(() => db.settings()) ?? defaultSettings,
    session = useLiveQuery(() =>
      db.setting<Session | undefined>("session", undefined),
    );
  const navigate = useCallback((path: string) => {
    location.hash = "/" + path;
  }, []);
  useEffect(() => {
    const onHash = () => {
      setRoute(routeNow());
      window.scrollTo(0, 0);
    };
    const onNetwork = () => setOnline(navigator.onLine);
    window.addEventListener("hashchange", onHash);
    window.addEventListener("online", onNetwork);
    window.addEventListener("offline", onNetwork);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("online", onNetwork);
      window.removeEventListener("offline", onNetwork);
    };
  }, []);
  useEffect(() => {
    void db.setting("welcomed", false).then(setWelcomed);
  }, []);
  const run = useCallback(
    async <T,>(work: () => Promise<T>, success?: string) => {
      if (lock.current) return;
      lock.current = true;
      setBusy(true);
      try {
        const result = await work();
        if (success) notify(success);
        return result;
      } catch (e) {
        notify(
          (e as Error).message ||
            "Die Aktion konnte nicht abgeschlossen werden.",
        );
        return undefined;
      } finally {
        lock.current = false;
        setBusy(false);
      }
    },
    [],
  );
  useEffect(() => {
    let live = true;
    if ("serviceWorker" in navigator)
      void navigator.serviceWorker.ready.then(() => {
        if (live) setCachedReady(true);
      });
    return () => {
      live = false;
    };
  }, []);
  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError: () =>
      notify(
        "Offline-Dateien konnten noch nicht geladen werden. Öffne die App später mit Internet erneut.",
      ),
  });
  const dark =
    settings.theme === "DARK" || (settings.theme === "SYSTEM" && systemDark);
  const theme = useMemo(
    () =>
      createTheme({
        cssVariables: true,
        palette: {
          mode: dark ? "dark" : "light",
          primary: { main: dark ? "#bbc2ff" : "#414fbd" },
          secondary: { main: dark ? "#acd1bd" : "#466b60" },
          background: {
            default: dark ? "#141620" : "#f7f6f2",
            paper: dark ? "#1c1e2a" : "#fffefb",
          },
          text: {
            primary: dark ? "#e8e8ef" : "#202335",
            secondary: dark ? "#b8b9c7" : "#656777",
          },
        },
        shape: { borderRadius: 18 },
        typography: {
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          h3: { fontWeight: 750, letterSpacing: "-.04em" },
          h4: { fontWeight: 750, letterSpacing: "-.03em" },
          h5: { fontWeight: 700 },
          button: { textTransform: "none", fontWeight: 650 },
        },
        components: {
          MuiButton: {
            defaultProps: { disableElevation: true },
            styleOverrides: {
              root: { borderRadius: 12, padding: "10px 18px" },
            },
          },
          MuiCard: { styleOverrides: { root: { backgroundImage: "none" } } },
          MuiDialog: { styleOverrides: { paper: { backgroundImage: "none" } } },
          MuiTextField: {
            defaultProps: { variant: "outlined", fullWidth: true },
          },
          MuiChip: { styleOverrides: { root: { borderRadius: 8 } } },
        },
      }),
    [dark],
  );
  if (!data)
    return (
      <Box role="status" sx={{ p: 6, textAlign: "center" }}>
        <CircularProgress />
        <p>Deine Bibliothek wird geöffnet …</p>
      </Box>
    );
  const active = route.startsWith("deck/") ? "library" : route.split("/")[0];
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AppContext.Provider
        value={{
          now,
          data,
          settings,
          session,
          route,
          busy,
          navigate,
          run,
          notify,
        }}
      >
        <AppBar
          position="sticky"
          color="transparent"
          elevation={0}
          sx={{
            backdropFilter: "blur(20px)",
            bgcolor: dark ? "#141620ed" : "#f7f6f2ed",
            borderBottom: "1px solid",
            borderColor: "divider",
            pt: "env(safe-area-inset-top)",
          }}
        >
          <Toolbar className="topbar">
            <Box
              component="a"
              href="#/learn"
              className="brand"
              sx={{ color: "text.primary" }}
            >
              <AutoStories sx={{ color: "primary.main", fontSize: 30 }} />
              VocabScan
              <Typography component="span" className="web-label">
                WEB
              </Typography>
            </Box>
            <Chip
              size="small"
              variant="outlined"
              color={offlineReady || cachedReady ? "success" : "default"}
              label={
                !online
                  ? "Offline"
                  : offlineReady || cachedReady
                    ? "Offline bereit"
                    : "Lokal gespeichert"
              }
            />
          </Toolbar>
        </AppBar>
        {busy ? (
          <LinearProgress className="busy-line" aria-label="Wird gespeichert" />
        ) : null}
        <Box className="shell">
          <Box
            component="nav"
            aria-label="Hauptnavigation"
            className="navigation"
          >
            {tabs.map((t) => (
              <Button
                key={t.path}
                className={active === t.path ? "nav-active" : ""}
                startIcon={t.icon}
                disabled={busy}
                onClick={() => navigate(t.path)}
                aria-current={active === t.path ? "page" : undefined}
              >
                {t.label}
              </Button>
            ))}
            <Box className="nav-note">
              <strong>Dein Wissen bleibt bei dir.</strong>
              <p>
                Ohne Konto. Ohne Werbung.
                <br />
                Auch ohne Internet.
              </p>
            </Box>
          </Box>
          <Box component="main" id="main" className="content" key={active}>
            {route.startsWith("deck/") ? (
              <DeckView deckId={decodeURIComponent(route.slice(5))} />
            ) : active === "library" ? (
              <Library />
            ) : active === "import" ? (
              <Import />
            ) : active === "insights" ? (
              <Insights />
            ) : active === "settings" ? (
              <Settings />
            ) : (
              <Learn />
            )}
          </Box>
        </Box>
        {needRefresh ? (
          <Alert
            className="update-banner"
            severity="info"
            action={
              <Button
                disabled={busy || (!!session && !session.endedAt)}
                onClick={() => void updateServiceWorker(true)}
              >
                Aktualisieren
              </Button>
            }
          >
            Eine neue Version ist bereit.
            {session && !session.endedAt
              ? " Beende zuerst deine Lernrunde."
              : ""}
          </Alert>
        ) : null}
        <Snackbar
          open={!!message}
          autoHideDuration={7000}
          onClose={() => notify("")}
          message={message}
          action={
            <Button color="inherit" onClick={() => notify("")}>
              Schließen
            </Button>
          }
        />
        <Dialog open={welcomed === false} fullWidth maxWidth="sm">
          <DialogTitle>
            <AutoStories color="primary" /> Willkommen bei VocabScan
          </DialogTitle>
          <DialogContent>
            <Typography variant="h4" sx={{ my: 2 }}>
              Deine Wörter.
              <br />
              Dein Wissen wächst.
            </Typography>
            <Typography>
              Erstelle Lernkarten aus deinen Materialien, importiere eine
              Android-Sicherung oder lege deine erste Liste an. Dein Lernstand
              bleibt lokal auf diesem Gerät.
            </Typography>
            <Alert severity="info" sx={{ mt: 3 }}>
              Sichere deine Daten regelmäßig als ZIP-Datei. Beim Löschen von
              Browserdaten können auch deine Lernstände verloren gehen.
            </Alert>
          </DialogContent>
          <DialogActions>
            <Button
              variant="contained"
              onClick={() =>
                void run(async () => {
                  await db.meta.put({ key: "welcomed", value: true });
                  setWelcomed(true);
                })
              }
            >
              Los geht’s
            </Button>
          </DialogActions>
        </Dialog>
      </AppContext.Provider>
    </ThemeProvider>
  );
}
