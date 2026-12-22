"use client";

import React, { useEffect, useRef } from "react";

interface MapMarker {
  lat: number;
  lng: number;
  label: string;
  type: "kitchen" | "customer" | "rider";
}

interface LeafletMapProps {
  center: [number, number];
  zoom?: number;
  markers?: MapMarker[];
  polyline?: [number, number][];
  draggableCustomerPin?: boolean;
  onPinMove?: (lat: number, lng: number) => void;
  className?: string;
}

export function LeafletMap({
  center,
  zoom = 14,
  markers = [],
  polyline = [],
  draggableCustomerPin = false,
  onPinMove,
  className = "h-72 w-full rounded-xl overflow-hidden border border-border",
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<unknown>(null);

  useEffect(() => {
    let isMounted = true;
    let mapInstance: import("leaflet").Map | null = null;

    async function initMap() {
      const L = (await import("leaflet")).default;
      if (!isMounted || !containerRef.current) return;

      // Load leaflet CSS dynamically once
      if (!document.getElementById("leaflet-css")) {
        const link = document.createElement("link");
        link.id = "leaflet-css";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      // Clean up previous instance if any
      if (mapRef.current) {
        (mapRef.current as import("leaflet").Map).remove();
      }

      mapInstance = L.map(containerRef.current).setView(center, zoom);
      mapRef.current = mapInstance;

      const tileUrl =
        process.env.NEXT_PUBLIC_MAP_TILE_URL ||
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
      L.tileLayer(tileUrl, {
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(mapInstance);

      const iconFor = (type: MapMarker["type"]) => {
        const color =
          type === "kitchen"
            ? "#102D23"
            : type === "rider"
            ? "#D4AF68"
            : "#701F30";
        const text = type === "kitchen" ? "K" : type === "rider" ? "R" : "C";
        return L.divIcon({
          className: "padanisa-map-pin",
          html: `<div style="background:${color};color:#FFF1D8;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;border:2px solid #FFF1D8;box-shadow:0 2px 6px rgba(0,0,0,0.4);">${text}</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        });
      };

      markers.forEach((m) => {
        const marker = L.marker([m.lat, m.lng], {
          icon: iconFor(m.type),
          draggable: draggableCustomerPin && m.type === "customer",
        }).addTo(mapInstance!);
        marker.bindPopup(m.label);
        if (draggableCustomerPin && m.type === "customer" && onPinMove) {
          marker.on("dragend", () => {
            const pos = marker.getLatLng();
            onPinMove(pos.lat, pos.lng);
          });
        }
      });

      if (draggableCustomerPin && onPinMove) {
        mapInstance.on("click", (e) => {
          onPinMove(e.latlng.lat, e.latlng.lng);
        });
      }

      if (polyline.length >= 2) {
        L.polyline(polyline, { color: "#D4AF68", weight: 4, opacity: 0.85 }).addTo(
          mapInstance
        );
      }
    }

    initMap();

    return () => {
      isMounted = false;
      if (mapInstance) {
        mapInstance.remove();
      }
    };
  }, [center[0], center[1], zoom, JSON.stringify(markers), JSON.stringify(polyline), draggableCustomerPin]);

  return <div ref={containerRef} className={className} />;
}
