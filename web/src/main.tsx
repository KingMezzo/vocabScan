import { Component, StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app/App";
import "./app/style.css";
class Boundary extends Component<{ children: ReactNode }, { error?: string }> {
  state: { error?: string } = {};
  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }
  render() {
    return this.state.error ? (
      <main className="recovery">
        <h1>VocabScan konnte nicht geöffnet werden</h1>
        <p>
          Deine gespeicherten Daten werden nicht gelöscht. Schließe andere
          VocabScan-Fenster und öffne die App erneut.
        </p>
        <pre>{this.state.error}</pre>
        <button onClick={() => location.reload()}>Erneut öffnen</button>
      </main>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Boundary>
      <App />
    </Boundary>
  </StrictMode>,
);
