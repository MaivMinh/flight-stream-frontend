import { memo, useEffect, useMemo, useState } from "react";
import DeckGL from "@deck.gl/react";
import { BitmapLayer, ScatterplotLayer } from "@deck.gl/layers";
import { TileLayer } from "@deck.gl/geo-layers";
import { useRenderableTargets, useTargetById } from "../store/targetStore";
import {
  formatMeters,
  formatRelativeTime,
  formatVelocity,
  formatNumber,
} from "../utils/formatters";

const INITIAL_VIEW_STATE = {
  longitude: 105.8342,
  latitude: 21.0278,
  zoom: 8.5,
  minZoom: 2,
  maxZoom: 18,
  pitch: 0,
  bearing: 0,
};

function getFillColor(target, highlightedId) {
  if (target.id === highlightedId) {
    return [255, 229, 122, 255];
  }

  if (target.type === "ENEMY") {
    return target.status === "FLYING"
      ? [255, 99, 88, 220]
      : [255, 145, 92, 200];
  }

  if (target.type === "ALLY") {
    return target.status === "FLYING"
      ? [70, 230, 182, 210]
      : [88, 177, 255, 200];
  }

  return target.status === "FLYING"
    ? [255, 184, 92, 210]
    : [255, 145, 92, 200];
}

function getRadius(target, highlightedId) {
  if (target.id === highlightedId) {
    return 8;
  }

  return target.type === "ENEMY" ? 4.6 : 4;
}

function MapCanvasComponent({ filterType, highlightedId, onHighlight }) {
  const targets = useRenderableTargets(filterType);
  const highlightedTarget = useTargetById(highlightedId);
  const [hoverInfo, setHoverInfo] = useState(null);
  const [viewState, setViewState] = useState(INITIAL_VIEW_STATE);

  useEffect(() => {
    if (!highlightedTarget) {
      return;
    }

    setViewState((currentView) => ({
      ...currentView,
      longitude: highlightedTarget.lon,
      latitude: highlightedTarget.lat,
      zoom: Math.max(currentView.zoom, 9.5),
      transitionDuration: 500,
    }));
  }, [highlightedTarget]);

  const layers = useMemo(() => {
    const baseMapLayer = new TileLayer({
      id: "base-map",
      data: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      maxZoom: 19,
      minZoom: 0,
      tileSize: 256,
      renderSubLayers: (props) => {
        const {
          bbox: { west, south, east, north },
        } = props.tile;

        return new BitmapLayer(props, {
          data: null,
          image: props.data,
          bounds: [west, south, east, north],
          desaturate: 0.15,
        });
      },
    });

    const targetLayer = new ScatterplotLayer({
      id: "target-layer",
      data: targets,
      pickable: true,
      radiusUnits: "pixels",
      radiusMinPixels: 2,
      radiusMaxPixels: 18,
      filled: true,
      stroked: false,
      getPosition: (target) => [target.lon, target.lat],
      getFillColor: (target) => getFillColor(target, highlightedId),
      getRadius: (target) => getRadius(target, highlightedId),
      updateTriggers: {
        getFillColor: [highlightedId],
        getRadius: [highlightedId],
      },
    });

    const highlightLayer = new ScatterplotLayer({
      id: "highlight-layer",
      data: highlightedTarget ? [highlightedTarget] : [],
      pickable: false,
      filled: false,
      stroked: true,
      radiusUnits: "pixels",
      radiusMinPixels: 14,
      radiusMaxPixels: 20,
      lineWidthUnits: "pixels",
      lineWidthMinPixels: 3,
      getPosition: (target) => [target.lon, target.lat],
      getLineColor: [255, 243, 163, 255],
      getRadius: 14,
    });

    return [baseMapLayer, targetLayer, highlightLayer];
  }, [targets, highlightedId, highlightedTarget]);

  return (
    <div className="map-panel">
      <DeckGL
        controller
        layers={layers}
        style={{ width: "100%", height: "100%" }}
        viewState={viewState}
        onViewStateChange={({ viewState: nextViewState }) => setViewState(nextViewState)}
        onClick={({ object }) => {
          if (object) {
            onHighlight(object.id);
          }
        }}
        onHover={({ object, x, y }) => {
          if (!object) {
            setHoverInfo(null);
            return;
          }

          setHoverInfo({ object, x, y });
        }}
        getCursor={({ isHovering }) => (isHovering ? "pointer" : "grab")}
      />

      <div className="map-overlay map-overlay-top" style={{ left: "auto", right: 16 }}>
        <div className="map-chip-row">
          <span className="map-chip">Visible {formatNumber(targets.length)}</span>
          <span className="map-chip">Filter {filterType}</span>
        </div>
      </div>

      <div className="map-overlay map-overlay-bottom">
        <span className="legend-dot legend-ally" /> Đồng minh
        <span className="legend-dot legend-enemy" /> Địch
        <span className="legend-dot legend-warn" /> Chưa xác định
        <span className="legend-dot legend-highlight" /> HIGHLIGHT
      </div>

      {hoverInfo && (
        <div
          className="map-tooltip"
          style={{
            left: Math.min(hoverInfo.x + 16, window.innerWidth - 220),
            top: Math.max(16, hoverInfo.y + 16),
          }}
        >
          <div className="tooltip-title-row">
            <strong>Target #{hoverInfo.object.id}</strong>
            <span>{hoverInfo.object.type}</span>
          </div>
          <div className="tooltip-grid">
            <span>Status</span>
            <strong>{hoverInfo.object.status}</strong>
            <span>Altitude</span>
            <strong>{formatMeters(hoverInfo.object.alt)}</strong>
            <span>Velocity</span>
            <strong>{formatVelocity(hoverInfo.object.velocity)}</strong>
            <span>Updated</span>
            <strong>{formatRelativeTime(hoverInfo.object.timestamp)}</strong>
          </div>
        </div>
      )}
    </div>
  );
}

const MapCanvas = memo(MapCanvasComponent);

export default MapCanvas;
