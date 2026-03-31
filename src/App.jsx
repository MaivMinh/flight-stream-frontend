import { useState } from "react";
import "./App.css";
import ControlPanel from "./components/ControlPanel";
import FlightHistoryDialog from "./components/FlightHistoryDialog";
import MapCanvas from "./components/MapCanvas";
import StatsBar from "./components/StatsBar";
import useTargetStream from "./hooks/useTargetStream";

export default function App() {
  useTargetStream();

  const [filterType, setFilterType] = useState("ALL");
  const [highlightedId, setHighlightedId] = useState(null);
  const [historyTargetId, setHistoryTargetId] = useState(null);

  return (
    <div className="app-shell">
      <div className="background-grid" />
      <StatsBar />

      <main className="content-shell">
        <ControlPanel
          filterType={filterType}
          onFilterChange={setFilterType}
          highlightedId={highlightedId}
          onHighlight={setHighlightedId}
          onOpenHistory={() => {
            if (highlightedId !== null) {
              setHistoryTargetId(highlightedId);
            }
          }}
        />

        <MapCanvas
          filterType={filterType}
          highlightedId={highlightedId}
          onHighlight={setHighlightedId}
        />
      </main>

      <FlightHistoryDialog
        open={historyTargetId !== null}
        targetId={historyTargetId}
        onClose={() => setHistoryTargetId(null)}
      />
    </div>
  );
}
