"use client";
import { useEffect } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import type { Item } from "@/lib/types";

function FitToItems({ points }: { points: Array<[number, number]> }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) map.setView(points[0], 13);
    else map.fitBounds(points, { padding: [30, 30], maxZoom: 13 });
  }, [map, points]);
  return null;
}

export default function MapView({ items }: { items: Item[] }) {
  const located = items.filter((i) => i.lat != null && i.lng != null);
  if (located.length === 0) return null;
  const points = located.map((i) => [i.lat as number, i.lng as number] as [number, number]);
  return (
    <div className="map">
      <MapContainer center={[49.2827, -123.1207]} zoom={11} style={{ height: "100%", width: "100%" }}>
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <FitToItems points={points} />
        {located.map((i) => (
          <CircleMarker key={i.id} center={[i.lat as number, i.lng as number]} radius={8}
            pathOptions={{ color: i.is_free ? "#15803d" : "#0f766e", fillOpacity: 0.7 }}>
            <Popup>{i.title}{i.venue ? ` — ${i.venue}` : ""}</Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
